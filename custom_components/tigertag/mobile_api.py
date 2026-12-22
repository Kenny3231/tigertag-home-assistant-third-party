"""API mobile TigerHome NFC — accès restreint par jeton d'appareil.

Pourquoi : l'ancienne app Android stockait un *long-lived access token* HA
(= accès administrateur complet à toute la maison) et le recevait en clair
dans un QR code. Désormais :

1. Un administrateur HA génère un QR d'appairage (commande websocket réservée
   aux admins). Le QR contient un code à usage unique valable 10 minutes, jamais
   un jeton durable.
2. L'app échange ce code contre un jeton d'appareil (`ttm1.<id>.<secret>`),
   renvoyé une seule fois et stocké dans le Keystore Android.
3. Home Assistant ne conserve que le SHA-256 du secret ; comparaison en temps
   constant ; chaque appareil est révocable depuis la carte TigerTag.
4. Le jeton ne donne accès qu'à l'API ci-dessous (lecture de l'inventaire,
   scan, mise à jour du poids) — aucune autre entité ni service HA.
5. Anti-bruteforce : échecs comptés par IP (429) + bannissement HA natif
   (`ip_ban_enabled`) via `process_wrong_login`.
"""
from __future__ import annotations

import hashlib
import hmac
import logging
import secrets
import time
from collections import deque
from datetime import UTC, datetime
from http import HTTPStatus
from typing import TYPE_CHECKING, Any

import voluptuous as vol
from aiohttp import web
from homeassistant.components import websocket_api
from homeassistant.components.http import HomeAssistantView
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.json import json_dumps
from homeassistant.helpers.network import NoURLAvailableError, get_url
from homeassistant.helpers.storage import Store

from .account import ACCOUNT_SENSORS
from .const import DOMAIN, EVENT_NFC_SCAN
from .helpers import (
    clean_value,
    lookup_reference,
    normalize_uid,
    resolve_reference,
    rgb_hex,
    safe_http_url,
    spool_tier,
    spool_weight,
    twin_uid_of,
)

if TYPE_CHECKING:
    from .coordinator import TigerTagDataUpdateCoordinator

_LOGGER = logging.getLogger(__name__)

API_VERSION      = 1
TOKEN_PREFIX     = "ttm1"
PAIRING_TTL_S    = 600
MAX_PAIRINGS     = 5
MAX_DEVICES      = 20
FAIL_WINDOW_S    = 900
FAIL_LIMIT       = 10
TOUCH_INTERVAL_S = 600
_STORE_KEY       = f"{DOMAIN}_mobile_devices.json"
_DATA_KEY        = f"{DOMAIN}_mobile"


def _hash(secret: str) -> str:
    return hashlib.sha256(secret.encode()).hexdigest()


def _now_iso() -> str:
    return datetime.now(UTC).isoformat(timespec="seconds")


# ── Gestion des appareils ────────────────────────────────────────────────────

class MobileDeviceManager:
    """Appareils appairés, codes d'appairage en attente et limiteur d'échecs."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self._store = Store(hass, 1, _STORE_KEY, private=True, atomic_writes=True)
        self._devices: dict[str, dict[str, Any]] = {}
        self._pairings: dict[str, dict[str, Any]] = {}   # hash(code) → {name, expires}
        self._failures: dict[str, deque[float]] = {}

    async def async_load(self) -> None:
        data = await self._store.async_load()
        devices = (data or {}).get("devices") if isinstance(data, dict) else None
        self._devices = {
            k: v for k, v in (devices or {}).items()
            if isinstance(v, dict) and isinstance(v.get("hash"), str)
        }

    async def _async_save(self) -> None:
        await self._store.async_save({"devices": self._devices})

    # Appairage ──────────────────────────────────────────────────────────────
    def create_pairing(self, name: str) -> tuple[str, int]:
        now = time.time()
        self._pairings = {h: p for h, p in self._pairings.items() if p["expires"] > now}
        if len(self._pairings) >= MAX_PAIRINGS:
            oldest = min(self._pairings, key=lambda h: self._pairings[h]["expires"])
            self._pairings.pop(oldest)
        code    = secrets.token_urlsafe(24)
        expires = int(now + PAIRING_TTL_S)
        self._pairings[_hash(code)] = {"name": name, "expires": expires}
        return code, expires

    async def async_redeem(self, code: str, device_name: str, platform: str, ip: str) -> tuple[str, str]:
        """Échange un code d'appairage valide contre un jeton d'appareil (usage unique)."""
        pairing = self._pairings.pop(_hash(code), None)
        if not pairing or pairing["expires"] < time.time():
            raise PermissionError("Code d'appairage invalide ou expiré")
        if len(self._devices) >= MAX_DEVICES:
            raise PermissionError("Nombre maximal d'appareils atteint — révoquez-en un")

        device_id = secrets.token_hex(8)
        secret    = secrets.token_urlsafe(32)
        self._devices[device_id] = {
            # Le nom saisi par l'administrateur dans HA prime sur celui envoyé par l'app
            "name":      (pairing["name"] or device_name or "Téléphone")[:48],
            "platform":  (platform or "android")[:16],
            "hash":      _hash(secret),
            "created":   _now_iso(),
            "last_seen": _now_iso(),
            "last_ip":   ip,
        }
        await self._async_save()
        _LOGGER.info("Nouvel appareil TigerHome NFC appairé : %s (%s)", self._devices[device_id]["name"], device_id)
        return device_id, f"{TOKEN_PREFIX}.{device_id}.{secret}"

    # Authentification ───────────────────────────────────────────────────────
    def authenticate(self, header: str | None) -> tuple[str, dict[str, Any]] | None:
        if not header or not header.startswith("Bearer "):
            return None
        parts = header[7:].strip().split(".")
        if len(parts) != 3 or parts[0] != TOKEN_PREFIX:
            return None
        _, device_id, secret = parts
        device = self._devices.get(device_id)
        expected = device["hash"] if device else _hash("invalid")
        ok = hmac.compare_digest(_hash(secret), expected)
        return (device_id, device) if ok and device else None

    async def async_touch(self, device_id: str, ip: str) -> None:
        device = self._devices.get(device_id)
        if not device:
            return
        last = device.get("_touched", 0)
        if time.time() - last < TOUCH_INTERVAL_S:
            return
        device["_touched"]  = time.time()
        device["last_seen"] = _now_iso()
        device["last_ip"]   = ip
        await self._async_save()

    # Limiteur ───────────────────────────────────────────────────────────────
    def is_blocked(self, ip: str) -> bool:
        window = self._failures.get(ip)
        if not window:
            return False
        cutoff = time.time() - FAIL_WINDOW_S
        while window and window[0] < cutoff:
            window.popleft()
        return len(window) >= FAIL_LIMIT

    def record_failure(self, ip: str) -> None:
        if len(self._failures) > 1000:   # borne mémoire : on oublie les IP inactives
            cutoff = time.time() - FAIL_WINDOW_S
            self._failures = {k: v for k, v in self._failures.items() if v and v[-1] >= cutoff}
        self._failures.setdefault(ip, deque(maxlen=FAIL_LIMIT * 2)).append(time.time())

    def clear_failures(self, ip: str) -> None:
        self._failures.pop(ip, None)

    # Administration ─────────────────────────────────────────────────────────
    def list_devices(self) -> list[dict[str, Any]]:
        return [
            {"id": dev_id, "name": d.get("name"), "platform": d.get("platform"),
             "created": d.get("created"), "last_seen": d.get("last_seen")}
            for dev_id, d in sorted(self._devices.items(), key=lambda kv: kv[1].get("created", ""))
        ]

    async def async_revoke(self, device_id: str) -> bool:
        if self._devices.pop(device_id, None) is None:
            return False
        await self._async_save()
        _LOGGER.info("Appareil TigerHome NFC révoqué : %s", device_id)
        return True


# ── Sérialisation ────────────────────────────────────────────────────────────

def _coordinator(hass: HomeAssistant) -> TigerTagDataUpdateCoordinator:
    for entry in hass.config_entries.async_loaded_entries(DOMAIN):
        return entry.runtime_data
    raise HomeAssistantError("Intégration TigerTag non chargée")


def spool_payload(coord: TigerTagDataUpdateCoordinator, spool: dict[str, Any], *, full: bool = True) -> dict[str, Any]:
    """Représentation d'une bobine pour l'app mobile (aucune donnée de compte)."""
    ref = lambda kind, key: resolve_reference(coord, kind, spool.get(key)) or None  # noqa: E731
    racks   = (coord.data or {}).get("racks", {})
    rack    = racks.get(spool.get("rack_id") or "")
    uid     = spool["uid"]
    weight  = spool_weight(spool)
    capacity = spool.get("measure_gr") or spool.get("measure") or spool.get("capacity")

    payload: dict[str, Any] = {
        "uid":        uid,
        "twin_uid":   twin_uid_of(spool),
        "tier":       spool_tier(spool),
        "brand":      ref("brand", "id_brand"),
        "material":   ref("material", "id_material"),
        "series":     clean_value(spool.get("series")),
        "name":       clean_value(spool.get("name") or spool.get("color_name")),
        "color":      rgb_hex(spool) or "#888888",
        "colors":     [c for c in (rgb_hex(spool), rgb_hex(spool, "2"), rgb_hex(spool, "3")) if c],
        "weight":     weight,
        "capacity":   capacity,
        "container_weight": spool.get("container_weight"),
        "low_stock":  weight is not None and 0 <= weight < coord.low_stock_threshold,
        "image":      safe_http_url(spool.get("url_img")),
        "rack": {
            "id": rack["id"], "name": rack["name"],
            "level": spool.get("spool_level"), "position": spool.get("spool_position"),
            "depth": spool.get("spool_depth"),
        } if rack else None,
        "ams": coord.get_location(uid),
    }
    if full:
        payload.update({
            "aspect":      [a for a in (ref("aspect", "id_aspect1"), ref("aspect", "id_aspect2")) if a],
            "diameter":    ref("diameter", "data1"),
            "nozzle_temp": [spool.get("data2"), spool.get("data3")],
            "bed_temp":    [spool.get("data6"), spool.get("data7")],
            "dry":         [spool.get("data4"), spool.get("data5")],
            "td":          spool.get("TD"),
            "message":     clean_value(spool.get("message")),
            "sku":         clean_value(spool.get("sku")),
            "barcode":     clean_value(spool.get("barcode")),
            "links": {k: v for k, v in {
                "tds":  safe_http_url(spool.get("LinkTDS")),
                "msds": safe_http_url(spool.get("LinkMSDS")),
                "tips": safe_http_url(spool.get("LinkTIPS")),
                "video": safe_http_url(spool.get("LinkYoutube")),
            }.items() if v},
            "last_update": spool.get("last_update"),
        })
    return payload


def chip_labels(coord: TigerTagDataUpdateCoordinator, chip: dict[str, Any]) -> dict[str, str | None]:
    """Libellés pour une puce décodée hors-ligne par le téléphone (bobine hors inventaire)."""
    refs = (coord.data or {}).get("references", {})
    def lbl(kind: str, key: str) -> str | None:
        val = chip.get(key)
        return lookup_reference(refs.get(kind), val) or None if val else None
    return {
        "brand":    lbl("brand", "id_brand"),
        "material": lbl("material", "id_material"),
        "aspect1":  lbl("aspect", "id_aspect1"),
        "aspect2":  lbl("aspect", "id_aspect2"),
        "type":     lbl("type", "id_type"),
        "diameter": lbl("diameter", "id_diameter"),
        "unit":     lbl("measure_unit", "id_unit"),
        "version":  lbl("version", "id_tigertag"),
    }


# ── Vues HTTP ────────────────────────────────────────────────────────────────

_PAIR_SCHEMA = vol.Schema({
    vol.Required("code"): vol.All(str, vol.Length(min=16, max=128)),
    vol.Optional("device_name", default=""): vol.All(str, vol.Length(max=64)),
    vol.Optional("platform", default="android"): vol.All(str, vol.Length(max=16)),
}, extra=vol.REMOVE_EXTRA)

_CHIP_INT = vol.All(vol.Coerce(int), vol.Range(min=0, max=0xFFFFFFFF))
_SCAN_SCHEMA = vol.Schema({
    vol.Required("uid"): vol.All(str, vol.Length(min=4, max=64)),
    vol.Optional("open_in_ha", default=True): bool,
    vol.Optional("chip"): vol.Schema({
        vol.Optional(k): _CHIP_INT for k in (
            "id_tigertag", "id_product", "id_brand", "id_material", "id_aspect1",
            "id_aspect2", "id_type", "id_diameter", "id_unit",
        )
    }, extra=vol.REMOVE_EXTRA),
}, extra=vol.REMOVE_EXTRA)

_WEIGHT_SCHEMA = vol.Schema({
    vol.Required("uid"): vol.All(str, vol.Length(min=4, max=64)),
    vol.Required("weight"): vol.All(vol.Coerce(int), vol.Range(min=0, max=99_999)),
}, extra=vol.REMOVE_EXTRA)


def _ip(request: web.Request) -> str:
    return request.remote or "?"


def _json(data: Any, status: int = HTTPStatus.OK) -> web.Response:
    resp = web.json_response(data, status=status, dumps=json_dumps)
    resp.headers["Cache-Control"] = "no-store"
    return resp


class _MobileView(HomeAssistantView):
    """Base : authentification par jeton d'appareil, jamais par session HA."""

    requires_auth = False
    cors_allowed  = False

    def __init__(self, manager: MobileDeviceManager) -> None:
        self.manager = manager

    async def _auth(self, request: web.Request) -> tuple[str, dict[str, Any]] | web.Response:
        ip = _ip(request)
        if self.manager.is_blocked(ip):
            return _json({"error": "too_many_attempts"}, HTTPStatus.TOO_MANY_REQUESTS)
        result = self.manager.authenticate(request.headers.get("Authorization"))
        if result is None:
            self.manager.record_failure(ip)
            await _report_wrong_login(request)
            return _json({"error": "unauthorized"}, HTTPStatus.UNAUTHORIZED)
        self.manager.clear_failures(ip)
        await self.manager.async_touch(result[0], ip)
        return result

    @staticmethod
    async def _body(request: web.Request, schema: vol.Schema) -> dict[str, Any] | web.Response:
        try:
            return schema(await request.json())
        except (ValueError, vol.Invalid) as err:
            return _json({"error": "bad_request", "detail": str(err)[:120]}, HTTPStatus.BAD_REQUEST)


async def _report_wrong_login(request: web.Request) -> None:
    """Délègue au mécanisme de bannissement IP natif de Home Assistant."""
    try:
        from homeassistant.components.http.ban import process_wrong_login
        await process_wrong_login(request)
    except Exception:  # noqa: BLE001 — le limiteur interne reste actif
        _LOGGER.debug("process_wrong_login indisponible", exc_info=True)


class MobilePairView(_MobileView):
    url  = "/api/tigertag/mobile/pair"
    name = "api:tigertag:mobile:pair"

    async def post(self, request: web.Request) -> web.Response:
        ip = _ip(request)
        if self.manager.is_blocked(ip):
            return _json({"error": "too_many_attempts"}, HTTPStatus.TOO_MANY_REQUESTS)
        body = await self._body(request, _PAIR_SCHEMA)
        if isinstance(body, web.Response):
            return body
        try:
            device_id, token = await self.manager.async_redeem(
                body["code"], body["device_name"], body["platform"], ip,
            )
        except PermissionError as err:
            self.manager.record_failure(ip)
            await _report_wrong_login(request)
            return _json({"error": "pairing_refused", "detail": str(err)}, HTTPStatus.FORBIDDEN)
        return _json({
            "api": API_VERSION, "device_id": device_id, "token": token,
            "home": self.manager.hass.config.location_name,
        })


class MobileDeviceView(_MobileView):
    """GET : ping / infos ; DELETE : l'app se désappaire elle-même."""
    url  = "/api/tigertag/mobile/device"
    name = "api:tigertag:mobile:device"

    async def get(self, request: web.Request) -> web.Response:
        auth = await self._auth(request)
        if isinstance(auth, web.Response):
            return auth
        coord = _coordinator(self.manager.hass)
        return _json({
            "api": API_VERSION, "device": auth[1]["name"],
            "home": self.manager.hass.config.location_name,
            "low_stock_threshold": coord.low_stock_threshold,
            "last_sync": coord.last_update_success,
            **_home_urls(self.manager.hass),
        })

    async def delete(self, request: web.Request) -> web.Response:
        auth = await self._auth(request)
        if isinstance(auth, web.Response):
            return auth
        await self.manager.async_revoke(auth[0])
        return _json({"ok": True})


class MobileInventoryView(_MobileView):
    url  = "/api/tigertag/mobile/inventory"
    name = "api:tigertag:mobile:inventory"

    async def get(self, request: web.Request) -> web.Response:
        auth = await self._auth(request)
        if isinstance(auth, web.Response):
            return auth
        coord = _coordinator(self.manager.hass)
        inventory = (coord.data or {}).get("inventory", {})
        seen: set[str] = set()
        spools = []
        for uid, spool in inventory.items():
            if uid in seen:
                continue
            seen.add(uid)
            if spool.get("twin_tag_uid"):
                seen.add(spool["twin_tag_uid"])
            spools.append(spool_payload(coord, spool, full=False))
        spools.sort(key=lambda s: ((s["brand"] or "").lower(), (s["name"] or "").lower()))
        return _json({"spools": spools, "low_stock_threshold": coord.low_stock_threshold})


class MobileSpoolView(_MobileView):
    url  = "/api/tigertag/mobile/spool/{uid}"
    name = "api:tigertag:mobile:spool"

    async def get(self, request: web.Request, uid: str) -> web.Response:
        auth = await self._auth(request)
        if isinstance(auth, web.Response):
            return auth
        try:
            key = normalize_uid(uid)
        except ValueError:
            return _json({"error": "bad_uid"}, HTTPStatus.BAD_REQUEST)
        coord = _coordinator(self.manager.hass)
        spool = (coord.data or {}).get("inventory", {}).get(key)
        if not spool:
            return _json({"error": "not_found"}, HTTPStatus.NOT_FOUND)
        return _json({"spool": spool_payload(coord, spool)})


class MobileScanView(_MobileView):
    url  = "/api/tigertag/mobile/scan"
    name = "api:tigertag:mobile:scan"

    async def post(self, request: web.Request) -> web.Response:
        auth = await self._auth(request)
        if isinstance(auth, web.Response):
            return auth
        body = await self._body(request, _SCAN_SCHEMA)
        if isinstance(body, web.Response):
            return body
        try:
            uid = normalize_uid(body["uid"])
        except ValueError:
            return _json({"error": "bad_uid"}, HTTPStatus.BAD_REQUEST)

        hass  = self.manager.hass
        coord = _coordinator(hass)
        spool = (coord.data or {}).get("inventory", {}).get(uid)

        if body["open_in_ha"]:
            hass.bus.async_fire(EVENT_NFC_SCAN, {"uid": uid, "source": "mobile", "device": auth[1]["name"]})

        result: dict[str, Any] = {"found": spool is not None}
        if spool:
            result["spool"] = spool_payload(coord, spool)
        if body.get("chip"):
            result["chip_labels"] = chip_labels(coord, body["chip"])
        return _json(result)


class MobileWeightView(_MobileView):
    url  = "/api/tigertag/mobile/weight"
    name = "api:tigertag:mobile:weight"

    async def post(self, request: web.Request) -> web.Response:
        auth = await self._auth(request)
        if isinstance(auth, web.Response):
            return auth
        body = await self._body(request, _WEIGHT_SCHEMA)
        if isinstance(body, web.Response):
            return body
        try:
            uid = normalize_uid(body["uid"])
        except ValueError:
            return _json({"error": "bad_uid"}, HTTPStatus.BAD_REQUEST)

        from .services import async_update_weight   # import tardif (évite un cycle)
        coord = _coordinator(self.manager.hass)
        try:
            await async_update_weight(coord, uid, body["weight"])
        except HomeAssistantError as err:
            return _json({"error": "update_failed", "detail": str(err)[:160]}, HTTPStatus.BAD_GATEWAY)
        _LOGGER.info("Poids %s → %d g (appareil %s)", uid, body["weight"], auth[1]["name"])
        spool = (coord.data or {}).get("inventory", {}).get(uid)
        return _json({"ok": True, "spool": spool_payload(coord, spool) if spool else None})


# ── Équivalents restreints de l'API HA (app TigerHome NFC) ───────────────────
# L'app historique lisait /api/states et appelait /api/services avec un token
# administrateur. Ces vues n'exposent QUE les capteurs TigerTag, les slots AMS
# Bambu Lab et les services TigerTag.

MOBILE_SERVICES = frozenset({
    "update_spool_weight", "set_spool_tare", "set_spool_rack", "set_spool_container",
    "set_bambu_ams_filament", "nfc_scan", "refresh",
})

_PROFILES_SCHEMA = vol.Schema({
    vol.Required("uid"): vol.All(str, vol.Length(min=4, max=64)),
    vol.Required("tray_entity_id"): vol.All(str, vol.Length(min=3, max=255)),
}, extra=vol.REMOVE_EXTRA)


def _is_bambu_tray(state: Any) -> bool:
    attrs = state.attributes
    return state.domain == "sensor" and "tray_uuid" in attrs and "tag_uid" in attrs


def _is_exposed(state: Any) -> bool:
    """Capteurs TigerTag (hors données de compte / social) + slots AMS Bambu."""
    suffix = state.entity_id.removeprefix("sensor.tigertag_")
    if suffix in ACCOUNT_SENSORS or suffix == "quetes":
        return False
    return state.entity_id.startswith("sensor.tigertag_") or _is_bambu_tray(state)


def _state_payload(state: Any) -> dict[str, Any]:
    return {
        "entity_id":    state.entity_id,
        "state":        state.state,
        "attributes":   dict(state.attributes),
        "last_changed": state.last_changed.isoformat(),
        "last_updated": state.last_updated.isoformat(),
    }


class MobileStatesView(_MobileView):
    """Équivalent filtré de GET /api/states."""
    url  = "/api/tigertag/mobile/states"
    name = "api:tigertag:mobile:states"

    async def get(self, request: web.Request) -> web.Response:
        auth = await self._auth(request)
        if isinstance(auth, web.Response):
            return auth
        states = [_state_payload(s) for s in self.manager.hass.states.async_all("sensor") if _is_exposed(s)]
        return _json(states)


class MobileStateView(_MobileView):
    """Équivalent filtré de GET /api/states/{entity_id}."""
    url  = "/api/tigertag/mobile/states/{entity_id}"
    name = "api:tigertag:mobile:state"

    async def get(self, request: web.Request, entity_id: str) -> web.Response:
        auth = await self._auth(request)
        if isinstance(auth, web.Response):
            return auth
        state = self.manager.hass.states.get(entity_id)
        if state is None:
            return _json({"error": "not_found"}, HTTPStatus.NOT_FOUND)
        if not _is_exposed(state):
            return _json({"error": "forbidden"}, HTTPStatus.FORBIDDEN)
        return _json(_state_payload(state))


class MobileServiceView(_MobileView):
    """Équivalent restreint de POST /api/services/tigertag/{service}."""
    url  = "/api/tigertag/mobile/services/{service}"
    name = "api:tigertag:mobile:service"

    async def post(self, request: web.Request, service: str) -> web.Response:
        auth = await self._auth(request)
        if isinstance(auth, web.Response):
            return auth
        if service not in MOBILE_SERVICES:
            return _json({"error": "forbidden"}, HTTPStatus.FORBIDDEN)
        try:
            data = await request.json() if request.can_read_body else {}
        except ValueError:
            return _json({"error": "bad_request"}, HTTPStatus.BAD_REQUEST)
        if not isinstance(data, dict):
            return _json({"error": "bad_request"}, HTTPStatus.BAD_REQUEST)
        hass = self.manager.hass
        if service == "set_bambu_ams_filament":
            tray = hass.states.get(str(data.get("tray_entity_id", "")))
            if tray is None or not _is_bambu_tray(tray):
                return _json({"error": "bad_request", "detail": "Slot AMS inconnu"}, HTTPStatus.BAD_REQUEST)
        try:
            await hass.services.async_call(DOMAIN, service, data, blocking=True)
        except (vol.Invalid, ServiceValidationError) as err:
            return _json({"error": "bad_request", "detail": str(err)[:200]}, HTTPStatus.BAD_REQUEST)
        except HomeAssistantError as err:
            return _json({"error": "failed", "detail": str(err)[:200]}, HTTPStatus.BAD_GATEWAY)
        _LOGGER.debug("Service %s appelé par l'appareil %s", service, auth[1]["name"])
        return _json({"ok": True})


class MobileBambuProfilesView(_MobileView):
    """
    Profils filament Bambu compatibles pour une bobine et un slot AMS.
    Remplace la séquence WebSocket de l'app (registre d'entités → device_id →
    fetch_bambu_profiles → attente d'un state_changed) par un seul appel.
    """
    url  = "/api/tigertag/mobile/bambu_profiles"
    name = "api:tigertag:mobile:bambu_profiles"

    async def post(self, request: web.Request) -> web.Response:
        auth = await self._auth(request)
        if isinstance(auth, web.Response):
            return auth
        body = await self._body(request, _PROFILES_SCHEMA)
        if isinstance(body, web.Response):
            return body
        hass = self.manager.hass
        tray = hass.states.get(body["tray_entity_id"])
        if tray is None or not _is_bambu_tray(tray):
            return _json({"error": "bad_request", "detail": "Slot AMS inconnu"}, HTTPStatus.BAD_REQUEST)
        entry = er.async_get(hass).async_get(tray.entity_id)
        device_id = entry.device_id if entry else None
        if not device_id:
            return _json({"error": "not_found", "detail": "Imprimante introuvable"}, HTTPStatus.NOT_FOUND)
        try:
            await hass.services.async_call(
                DOMAIN, "fetch_bambu_profiles", {"device_id": device_id, "uid": body["uid"]}, blocking=True,
            )
        except (vol.Invalid, HomeAssistantError) as err:
            return _json({"error": "failed", "detail": str(err)[:200]}, HTTPStatus.BAD_GATEWAY)
        coord = _coordinator(hass)
        profiles = ((coord.data or {}).get("bambu_profiles", {}).get(device_id) or {}).get("profiles", [])
        return _json({"device_id": device_id, "profiles": profiles})


# ── Websocket (administrateurs HA uniquement) ────────────────────────────────

def _home_urls(hass: HomeAssistant) -> dict[str, str]:
    urls: dict[str, str] = {}
    for key, kwargs in (
        ("local",  {"allow_internal": True,  "allow_external": False, "allow_cloud": False}),
        ("remote", {"allow_internal": False, "allow_external": True,  "prefer_cloud": True}),
    ):
        try:
            urls[key] = get_url(hass, **kwargs).rstrip("/")
        except NoURLAvailableError:
            urls[key] = ""
    return urls


@websocket_api.require_admin
@websocket_api.websocket_command({
    vol.Required("type"): "tigertag/mobile/pair_start",
    vol.Optional("name", default=""): vol.All(str, vol.Length(max=48)),
})
@callback
def ws_pair_start(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    manager: MobileDeviceManager = hass.data[_DATA_KEY]
    code, expires = manager.create_pairing(msg["name"])
    urls = _home_urls(hass)
    connection.send_result(msg["id"], {
        "code": code,
        "expires": expires,
        "local": urls["local"],
        "remote": urls["remote"],
        "home": hass.config.location_name,
    })


@websocket_api.require_admin
@websocket_api.websocket_command({vol.Required("type"): "tigertag/mobile/devices"})
@callback
def ws_devices(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    manager: MobileDeviceManager = hass.data[_DATA_KEY]
    connection.send_result(msg["id"], {"devices": manager.list_devices()})


@websocket_api.require_admin
@websocket_api.websocket_command({
    vol.Required("type"): "tigertag/mobile/revoke",
    vol.Required("device_id"): vol.All(str, vol.Length(min=1, max=32)),
})
@websocket_api.async_response
async def ws_revoke(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict) -> None:
    manager: MobileDeviceManager = hass.data[_DATA_KEY]
    ok = await manager.async_revoke(msg["device_id"])
    connection.send_result(msg["id"], {"revoked": ok, "devices": manager.list_devices()})


async def async_setup_mobile_api(hass: HomeAssistant) -> None:
    """Enregistre (une seule fois) les vues HTTP et commandes websocket mobiles."""
    if _DATA_KEY in hass.data:
        return
    manager = MobileDeviceManager(hass)
    await manager.async_load()
    hass.data[_DATA_KEY] = manager
    for view in (MobilePairView, MobileDeviceView, MobileInventoryView,
                 MobileSpoolView, MobileScanView, MobileWeightView,
                 MobileStatesView, MobileStateView, MobileServiceView, MobileBambuProfilesView):
        hass.http.register_view(view(manager))
    for command in (ws_pair_start, ws_devices, ws_revoke):
        websocket_api.async_register_command(hass, command)

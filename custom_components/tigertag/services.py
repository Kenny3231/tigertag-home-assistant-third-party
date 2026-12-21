"""Services Home Assistant de l'intégration TigerTag.

Enregistrés une seule fois dans `async_setup` (bonne pratique HA) et partagés
avec l'API mobile. Toute erreur remonte en `ServiceValidationError` /
`HomeAssistantError` : la carte Lovelace et l'app affichent l'échec au lieu
de croire à un succès silencieux.
"""
from __future__ import annotations

import json
import logging
import re
from typing import Any

import voluptuous as vol
from homeassistant.core import HomeAssistant, ServiceCall
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers import config_validation as cv

from .api import TigerTagApiClientError
from .bambu import build_ams_payload
from .const import (
    DOMAIN,
    EVENT_NFC_SCAN,
    SERVICE_BAMBU_AMS,
    SERVICE_FETCH_PROFILES,
    SERVICE_NFC_SCAN,
    SERVICE_REFRESH,
    SERVICE_SET_CONTAINER,
    SERVICE_SET_RACK,
    SERVICE_SET_TARE,
    SERVICE_UPDATE_WEIGHT,
)
from .coordinator import TigerTagDataUpdateCoordinator
from .helpers import (
    container_list,
    is_valid_doc_id,
    is_valid_tray_info_idx,
    normalize_uid,
    resolve_reference,
    slot_label,
    slot_locked,
    twin_uid_of,
)

_LOGGER = logging.getLogger(__name__)

_UID = vol.All(cv.string, vol.Length(min=1, max=64))

UPDATE_WEIGHT_SCHEMA = vol.Schema({
    vol.Required("uid"):    _UID,
    vol.Required("weight"): vol.All(vol.Coerce(int), vol.Range(min=0, max=99_999)),
    vol.Optional("container_weight", default=0): vol.All(vol.Coerce(int), vol.Range(min=0, max=9_999)),
})
SET_TARE_SCHEMA = vol.Schema({
    vol.Required("uid"):  _UID,
    vol.Required("tare"): vol.All(vol.Coerce(int), vol.Range(min=0, max=2_000)),
})
SET_CONTAINER_SCHEMA = vol.Schema({
    vol.Required("uid"):          _UID,
    vol.Required("container_id"): vol.All(cv.string, vol.Length(min=1, max=64)),
})
SET_RACK_SCHEMA = vol.Schema({
    vol.Required("uid"):      _UID,
    vol.Optional("rack_id"):  vol.Any(None, vol.All(cv.string, vol.Length(max=128))),
    vol.Optional("level"):    vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=0, max=99))),
    vol.Optional("position"): vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=0, max=999))),
    vol.Optional("depth"):    vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=0, max=3))),
})
BAMBU_AMS_SCHEMA = vol.Schema({
    vol.Required("uid"):            _UID,
    vol.Required("tray_entity_id"): cv.entity_id,
    vol.Optional("tray_info_idx"):  cv.string,
    vol.Optional("profile_name"):   vol.All(cv.string, vol.Length(max=120)),
})
FETCH_PROFILES_SCHEMA = vol.Schema({
    vol.Required("device_id"): vol.All(cv.string, vol.Length(min=1, max=64)),
    vol.Required("uid"):       _UID,
})
NFC_SCAN_SCHEMA = vol.Schema({vol.Required("uid"): _UID})


# ── Accès au coordinator ─────────────────────────────────────────────────────

def get_coordinator(hass: HomeAssistant) -> TigerTagDataUpdateCoordinator:
    for entry in hass.config_entries.async_loaded_entries(DOMAIN):
        return entry.runtime_data
    raise HomeAssistantError("Intégration TigerTag non chargée")


def _uid(value: Any) -> str:
    try:
        return normalize_uid(value)
    except ValueError as err:
        raise ServiceValidationError(str(err)) from err


def _spool(coord: TigerTagDataUpdateCoordinator, uid: str) -> dict[str, Any]:
    spool = (coord.data or {}).get("inventory", {}).get(uid)
    if not spool:
        raise ServiceValidationError(f"Bobine {uid} introuvable dans l'inventaire TigerTag")
    return spool


def _with_twin(coord: TigerTagDataUpdateCoordinator, spool: dict[str, Any]) -> list[dict[str, Any]]:
    """La bobine + son twin (s'il est dans l'inventaire)."""
    twin = (coord.data or {}).get("inventory", {}).get(twin_uid_of(spool) or "")
    return [spool, twin] if twin else [spool]


def _push(coord: TigerTagDataUpdateCoordinator) -> None:
    """Rafraîchit immédiatement les entités après une modification locale."""
    coord.async_set_updated_data({**(coord.data or {}), "locations": dict(coord.storage.locations)})


async def _firestore(coro) -> None:
    try:
        await coro
    except TigerTagApiClientError as err:
        raise HomeAssistantError(f"Écriture TigerTag refusée : {err}") from err
    except ValueError as err:
        raise ServiceValidationError(str(err)) from err


# ── Opérations métier (partagées carte / services / app mobile) ─────────────

async def async_update_weight(coord: TigerTagDataUpdateCoordinator, uid: str, weight: int) -> None:
    spools = _with_twin(coord, _spool(coord, uid))
    await _firestore(coord.client.set_weight([s["_doc_id"] for s in spools], weight))
    for s in spools:
        s["weight_available"] = max(0, int(weight))
    _push(coord)


async def async_set_tare(coord: TigerTagDataUpdateCoordinator, uid: str, tare: int) -> None:
    spools = _with_twin(coord, _spool(coord, uid))
    await _firestore(coord.client.set_container_weight([s["_doc_id"] for s in spools], tare))
    for s in spools:
        s["container_weight"] = max(0, int(tare))
    _push(coord)


async def async_set_container(coord: TigerTagDataUpdateCoordinator, uid: str, container_id: str) -> None:
    data = coord.data or {}
    containers = container_list(data.get("references") or {}, data.get("container_overrides"))
    container = next((c for c in containers if c["id"] == container_id), None)
    if container is None:
        raise ServiceValidationError(f"Support de bobine inconnu : {container_id}")
    spools = _with_twin(coord, _spool(coord, uid))
    await _firestore(coord.client.set_container([s["_doc_id"] for s in spools], container_id, container["weight"]))
    for s in spools:
        s.update({"container_id": container_id, "container_weight": container["weight"]})
    _push(coord)


async def async_set_rack(
    coord: TigerTagDataUpdateCoordinator,
    uid: str,
    rack_id: str | None,
    level: int | None,
    position: int | None,
    depth: int | None = None,
) -> None:
    """
    Place une bobine (et son twin) dans un slot de rack, ou la retire.
    - vérifie que le rack existe, que le slot est dans les limites et non verrouillé ;
    - libère l'occupant du slot (et son twin) dans le même commit Firestore ;
    - efface l'emplacement AMS (rack et imprimante sont exclusifs).
    """
    spool     = _spool(coord, uid)
    inventory = (coord.data or {}).get("inventory", {})
    own       = _with_twin(coord, spool)
    own_uids  = {s["uid"] for s in own}

    assignments: list[tuple[str, str | None, int | None, int | None, int | None]] = []
    depth = depth or 0
    if rack_id:
        if not is_valid_doc_id(rack_id):
            raise ServiceValidationError(f"rack_id invalide : {rack_id!r}")
        rack = (coord.data or {}).get("racks", {}).get(rack_id)
        if not rack:
            raise ServiceValidationError(f"Rack {rack_id} introuvable")
        if level is None or position is None:
            raise ServiceValidationError("level et position sont obligatoires avec un rack_id")
        if rack["level_count"] and level >= rack["level_count"]:
            raise ServiceValidationError(f"Étage {level} hors du rack « {rack['name']} »")
        if rack["position_count"] and position >= rack["position_count"]:
            raise ServiceValidationError(f"Position {position} hors du rack « {rack['name']} »")
        if depth >= rack.get("depth_count", 1):
            raise ServiceValidationError(f"Profondeur {depth} hors du rack « {rack['name']} »")
        if slot_locked(rack, level, position, depth):
            raise ServiceValidationError(
                f"Le slot {slot_label(rack, level, position, depth)} du rack « {rack['name']} » est verrouillé"
            )

        for other in inventory.values():
            if other["uid"] in own_uids:
                continue
            where = (other.get("rack_id"), other.get("spool_level"), other.get("spool_position"), other.get("spool_depth") or 0)
            if where == (rack_id, level, position, depth):
                _LOGGER.info("Slot %s/%s/%s occupé par %s → libéré", rack_id, level, position, other["uid"])
                for ev in _with_twin(coord, other):
                    if ev["uid"] not in own_uids:
                        assignments.append((ev["_doc_id"], None, None, None, None))
                break
    else:
        rack_id = level = position = depth = None

    assignments += [(s["_doc_id"], rack_id, level, position, depth) for s in own]
    await _firestore(coord.client.set_rack_assignments(assignments))

    # Mise à jour mémoire immédiate
    by_doc = {s["_doc_id"]: s for s in inventory.values()}
    for doc_id, r, lvl, pos, dep in assignments:
        if doc_id in by_doc:
            by_doc[doc_id].update({"rack_id": r, "spool_level": lvl, "spool_position": pos, "spool_depth": dep})
    for s in own:
        await coord.async_set_location(s["uid"], None)
    _push(coord)


# ── Handlers de services ─────────────────────────────────────────────────────

async def _handle_update_weight(call: ServiceCall) -> None:
    coord  = get_coordinator(call.hass)
    weight = max(0, int(call.data["weight"]) - int(call.data.get("container_weight") or 0))
    await async_update_weight(coord, _uid(call.data["uid"]), weight)


async def _handle_set_tare(call: ServiceCall) -> None:
    await async_set_tare(get_coordinator(call.hass), _uid(call.data["uid"]), int(call.data["tare"]))


async def _handle_set_container(call: ServiceCall) -> None:
    await async_set_container(get_coordinator(call.hass), _uid(call.data["uid"]), call.data["container_id"])


async def _handle_set_rack(call: ServiceCall) -> None:
    await async_set_rack(
        get_coordinator(call.hass),
        _uid(call.data["uid"]),
        call.data.get("rack_id") or None,
        call.data.get("level"),
        call.data.get("position"),
        call.data.get("depth"),
    )


async def _handle_refresh(call: ServiceCall) -> None:
    await get_coordinator(call.hass).async_request_refresh()


async def _handle_nfc_scan(call: ServiceCall) -> None:
    uid = _uid(call.data["uid"])
    _LOGGER.debug("Scan NFC reçu → %s", uid)
    call.hass.bus.async_fire(EVENT_NFC_SCAN, {"uid": uid, "source": "service"})


def _extract_ams_ids(tray_entity_id: str) -> tuple[int, int]:
    """sensor.p2s_ams_1_emplacement_1 → (0, 0) ; sensor.p2s_ams_2_emplacement_3 → (1, 2)."""
    m = re.search(r"ams_(\d+).*?(?:emplacement|slot|tray)_(\d+)", tray_entity_id, re.IGNORECASE)
    if m:
        return int(m.group(1)) - 1, int(m.group(2)) - 1
    return 0, 0


async def _handle_bambu_ams(call: ServiceCall) -> None:
    """
    1. libère l'ancien occupant du tray ; 2. persiste l'emplacement AMS (bobine + twin) ;
    3. retire du rack dans Firestore (exclusion rack ↔ imprimante) ; 4. persiste le profil ;
    5. envoie la config filament à l'imprimante (best effort, après persistance).
    """
    hass  = call.hass
    coord = get_coordinator(hass)
    uid   = _uid(call.data["uid"])
    spool = _spool(coord, uid)
    tray  = call.data["tray_entity_id"]

    state = hass.states.get(tray)
    if state is None or "tray_uuid" not in state.attributes:
        raise ServiceValidationError(f"{tray} n'est pas un emplacement AMS Bambu Lab")

    override = call.data.get("tray_info_idx")
    if override and not is_valid_tray_info_idx(override):
        raise ServiceValidationError(f"Profil filament invalide : {override!r}")

    own = _with_twin(coord, spool)
    own_uids = {s["uid"] for s in own}

    for other in (coord.data or {}).get("inventory", {}).values():
        if other["uid"] not in own_uids and coord.get_location(other["uid"]) == tray:
            for ev in _with_twin(coord, other):
                await coord.async_set_location(ev["uid"], None)
            break
    for s in own:
        await coord.async_set_location(s["uid"], tray)

    in_rack = [s for s in own if s.get("rack_id")]
    if in_rack:
        try:
            await coord.client.set_racks([s["_doc_id"] for s in in_rack], None)
            for s in in_rack:
                s.update({"rack_id": None, "spool_level": None, "spool_position": None, "spool_depth": None})
        except (TigerTagApiClientError, ValueError) as err:
            _LOGGER.warning("Retrait du rack échoué pour %s (non bloquant) : %s", uid, err)

    ams_id, tray_id = _extract_ams_ids(tray)
    p = build_ams_payload(coordinator=coord, spool_data=spool, ams_id=ams_id, tray_id=tray_id)["print"]
    if override:
        p["tray_info_idx"] = override
    await coord.async_set_spool_profile(uid, p["tray_info_idx"])
    _push(coord)

    try:
        await hass.services.async_call(
            "bambu_lab", "set_filament",
            {k: p[k] for k in ("tray_info_idx", "tray_color", "tray_type", "nozzle_temp_min", "nozzle_temp_max")},
            target={"entity_id": tray},
            blocking=True,
        )
    except Exception as err:  # noqa: BLE001 — l'emplacement reste persisté
        raise HomeAssistantError(
            f"Emplacement enregistré, mais l'envoi à l'imprimante a échoué : {err}"
        ) from err


async def _handle_fetch_profiles(call: ServiceCall) -> None:
    """Récupère, score et publie les profils filament Bambu pour une bobine."""
    hass      = call.hass
    coord     = get_coordinator(hass)
    device_id = call.data["device_id"]
    uid       = _uid(call.data["uid"])
    spool     = _spool(coord, uid)

    material = resolve_reference(coord, "material", spool.get("id_material"))
    brand    = resolve_reference(coord, "brand", spool.get("id_brand"))
    series   = spool.get("series") or ""
    bambu_id = ""
    refs = (coord.data or {}).get("references", {}).get("material") or []
    if isinstance(refs, list):
        entry = next((m for m in refs if str(m.get("id", "")) == str(spool.get("id_material"))), None)
        bambu_id = ((entry or {}).get("metadata") or {}).get("bambuID", "") or ""

    try:
        resp = await hass.services.async_call(
            "bambu_lab", "get_filament_data", {"device_id": device_id},
            return_response=True, blocking=True,
        )
    except Exception as err:  # noqa: BLE001
        raise HomeAssistantError(f"Profils Bambu indisponibles : {err}") from err

    raw = resp if isinstance(resp, (list, dict)) else json.loads(str(resp or "{}"))
    if isinstance(raw, dict):
        profiles = [
            {
                "tray_info_idx":   idx,
                "name":            p.get("name", idx),
                "type":            p.get("filament_type", ""),
                "vendor":          p.get("filament_vendor", ""),
                "nozzle_temp_min": str(p.get("nozzle_temperature_range_low", "")),
                "nozzle_temp_max": str(p.get("nozzle_temperature_range_high", "")),
                "bed_temp":        str(p.get("bed_temperature", "")),
                "drying_temp":     str(p.get("drying_temp", "")),
                "drying_time":     str(p.get("drying_time", "")),
            }
            for idx, p in raw.items() if isinstance(p, dict)
        ]
    else:
        profiles = [p for p in raw if isinstance(p, dict)]
    if not profiles:
        raise HomeAssistantError(f"Aucun profil filament pour l'imprimante {device_id}")

    best: dict[str, dict] = {}
    for p in profiles:
        score = score_profile(p, material, series, brand, bambu_id)
        idx = p.get("tray_info_idx", "")
        if score > -9999 and (idx not in best or score > best[idx]["_score"]):
            best[idx] = {**p, "_score": score}
    ranked = sorted(best.values(), key=lambda x: -x["_score"])

    current = dict(coord.data or {})
    current["bambu_profiles"] = {**current.get("bambu_profiles", {}), device_id: {"uid": uid, "profiles": ranked}}
    coord.async_set_updated_data(current)


def score_profile(profile: dict[str, Any], material: str, series: str, brand: str = "", bambu_id: str = "") -> int:
    """
    Score un profil Bambu Lab par rapport à la bobine TigerTag (-9999 = type incompatible).
    Vendor : même marque (+80) > Generic (+40) > Bambu Lab (+20) > eSun/Polymaker (+15).
    """
    name   = (profile.get("name") or "").lower()
    ptype  = (profile.get("type") or profile.get("filament_type") or "").lower().strip()
    vendor = (profile.get("vendor") or profile.get("filament_vendor") or "").lower()
    mat, ser, br = (material or "").strip().lower(), (series or "").strip().lower(), (brand or "").strip().lower()
    idx    = (profile.get("tray_info_idx") or "").upper()

    mat_base = mat.split()[0] if mat else ""
    if mat_base and ptype and ptype != mat_base:
        return -9999

    score = 100 if mat and ptype == mat else 0
    if bambu_id and idx == bambu_id.strip().upper():
        score += 200
    if vendor:
        if br and (br in vendor or vendor in br):
            score += 80
        elif "generic" in vendor:
            score += 40
        elif "bambu" in vendor:
            score += 20
        elif any(k in vendor for k in ("esun", "polymake")):
            score += 15
        else:
            score -= 10
    if ser:
        bonus = 40 if br and vendor and (br in vendor or vendor in br) else 15
        score += sum(bonus for w in re.split(r"[\s\-_]+", ser) if len(w) > 3 and w in name)
    if idx.endswith("99"):
        score += 5
    return score


def async_register_services(hass: HomeAssistant) -> None:
    """Enregistre les services TigerTag (une seule fois, au niveau du domaine)."""
    for name, handler, schema in (
        (SERVICE_UPDATE_WEIGHT,  _handle_update_weight,  UPDATE_WEIGHT_SCHEMA),
        (SERVICE_SET_RACK,       _handle_set_rack,       SET_RACK_SCHEMA),
        (SERVICE_SET_TARE,       _handle_set_tare,       SET_TARE_SCHEMA),
        (SERVICE_BAMBU_AMS,      _handle_bambu_ams,      BAMBU_AMS_SCHEMA),
        (SERVICE_FETCH_PROFILES, _handle_fetch_profiles, FETCH_PROFILES_SCHEMA),
        (SERVICE_REFRESH,        _handle_refresh,        None),
        (SERVICE_SET_CONTAINER,  _handle_set_container,  SET_CONTAINER_SCHEMA),
        (SERVICE_NFC_SCAN,       _handle_nfc_scan,       NFC_SCAN_SCHEMA),
    ):
        hass.services.async_register(DOMAIN, name, handler, schema=schema)

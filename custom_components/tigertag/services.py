"""Services Home Assistant de l'intégration TigerTag.

Enregistrés une seule fois dans `async_setup` (bonne pratique HA) et partagés
avec l'API mobile. Toute erreur remonte en `ServiceValidationError` /
`HomeAssistantError` : la carte Lovelace et l'app affichent l'échec au lieu
de croire à un succès silencieux.
"""
from __future__ import annotations

import asyncio
import json
import logging
import re
import time
from functools import wraps
from typing import Any

import voluptuous as vol
from homeassistant.const import STATE_UNAVAILABLE
from homeassistant.core import Event, EventStateChangedData, HomeAssistant, ServiceCall, State, callback
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.event import async_track_state_change_event

from .api import TigerTagApiClientError
from .bambu import build_ams_payload
from .const import (
    DOMAIN,
    EVENT_NFC_SCAN,
    SERVICE_BAMBU_AMS,
    SERVICE_FETCH_PROFILES,
    SERVICE_IMPORT_PROFILES,
    SERVICE_NFC_SCAN,
    SERVICE_REFRESH,
    SERVICE_SAVE_UI_SETTINGS,
    SERVICE_SET_CONTAINER,
    SERVICE_SET_PRINTER_SLOT,
    SERVICE_SET_RACK,
    SERVICE_SET_TARE,
    SERVICE_TOGGLE_LOCK,
    SERVICE_UPDATE_WEIGHT,
)
from .coordinator import TigerTagDataUpdateCoordinator
from .helpers import (
    build_printer_slot_writes,
    container_list,
    filament_code,
    is_valid_doc_id,
    is_valid_tray_info_idx,
    loaded_link,
    normalize_uid,
    parse_studio_profile,
    printer_links,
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
TOGGLE_LOCK_SCHEMA = vol.Schema({
    vol.Required("rack_id"):  vol.All(cv.string, vol.Length(min=1, max=128)),
    vol.Required("level"):    vol.All(vol.Coerce(int), vol.Range(min=0, max=99)),
    vol.Required("position"): vol.All(vol.Coerce(int), vol.Range(min=0, max=999)),
    vol.Optional("depth", default=0): vol.All(vol.Coerce(int), vol.Range(min=0, max=3)),
})
BAMBU_AMS_SCHEMA = vol.Schema({
    vol.Required("uid"):            _UID,
    vol.Required("tray_entity_id"): cv.entity_id,
    vol.Optional("tray_info_idx"):  cv.string,
    vol.Optional("profile_name"):   vol.All(cv.string, vol.Length(max=120)),
})
SET_PRINTER_SLOT_SCHEMA = vol.Schema({
    vol.Required("uid"):        _UID,
    vol.Required("brand"):      vol.All(cv.string, vol.Length(min=1, max=32)),
    vol.Required("printer_id"): vol.All(cv.string, vol.Length(min=1, max=128)),
    vol.Required("unit_id"):    vol.All(cv.string, vol.Length(min=1, max=64)),
    vol.Required("slot_index"): vol.All(vol.Coerce(int), vol.Range(min=0, max=31)),
})
FETCH_PROFILES_SCHEMA = vol.Schema({
    vol.Required("device_id"): vol.All(cv.string, vol.Length(min=1, max=64)),
    vol.Required("uid"):       _UID,
})
IMPORT_PROFILES_SCHEMA = vol.Schema({
    vol.Required("profiles"): vol.All(cv.ensure_list, [dict], vol.Length(min=1, max=500)),
})
NFC_SCAN_SCHEMA = vol.Schema({vol.Required("uid"): _UID})
SAVE_UI_SETTINGS_SCHEMA = vol.Schema({
    vol.Optional("rack_layout"): dict,
    vol.Optional("env_sensors"): dict,
    vol.Optional("rack_prefs"):  dict,
    vol.Optional("rack_style"):  vol.In(("gauge", "photo")),
})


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


def _exclusive(action):
    """Suspend l'écoute directe pendant une action à plusieurs écritures : pas d'état intermédiaire."""
    @wraps(action)
    async def run(first: TigerTagDataUpdateCoordinator | ServiceCall, *args, **kwargs):
        coord = get_coordinator(first.hass) if isinstance(first, ServiceCall) else first
        async with coord.write_lock:
            return await action(first, *args, **kwargs)
    return run


def _free_home(coord: TigerTagDataUpdateCoordinator, spool: dict[str, Any], leaving: set[str]) -> tuple | None:
    """
    Place de rack que la bobine a quittée pour l'imprimante, si elle peut y retourner :
    (rack_id, level, position, depth). None si inconnue, prise ou bloquée. `leaving` : bobines qui sortent des racks.
    """
    data = coord.data or {}
    home = loaded_link(spool, data.get("printer_links") or []).get("from_rack") or {}
    rack = (data.get("racks") or {}).get(home.get("rackId"))
    level, position, depth = home.get("level"), home.get("position"), home.get("depth") or 0
    if not rack or not isinstance(level, int) or not isinstance(position, int):
        return None
    if level >= (rack["level_count"] or level + 1) or position >= (rack["position_count"] or position + 1):
        return None   # rack rétréci depuis
    if depth >= rack.get("depth_count", 1) or slot_locked(rack, level, position, depth):
        return None
    place = (home["rackId"], level, position, depth)
    taken = any(
        (s.get("rack_id"), s.get("spool_level"), s.get("spool_position"), s.get("spool_depth") or 0) == place
        for s in data.get("inventory", {}).values() if s["uid"] not in leaving
    )
    return None if taken else place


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


async def _commit_places(
    coord: TigerTagDataUpdateCoordinator,
    own: list[dict[str, Any]],
    assignments: list[tuple],
    target: tuple[dict[str, Any], str, int] | None = None,
    link: dict[str, Any] | None = None,
) -> None:
    """
    Enregistre dans TigerTag, en une seule écriture, les places de rack et les slots
    d'imprimante de la bobine `own`. En cas de refus, lève l'erreur sans rien changer.
    """
    data = coord.data or {}
    printers = data.get("printers") or []
    own_ids  = {str(s.get("_doc_id") or "") for s in own if s.get("_doc_id")}
    own_uids = {str(s.get("uid") or "").upper() for s in own if s.get("uid")}
    writes, pending = build_printer_slot_writes(printers, own_ids, own_uids, target=target, link=link)
    await _firestore(coord.client.set_rack_assignments(assignments, writes))

    # Mise à jour mémoire immédiate
    by_doc = {s["_doc_id"]: s for s in data.get("inventory", {}).values()}
    for doc_id, r, lvl, pos, dep in assignments:
        if doc_id in by_doc:
            by_doc[doc_id].update({"rack_id": r, "spool_level": lvl, "spool_position": pos, "spool_depth": dep})
    for p in printers:
        for unit_id, unit in (p.get("units") or {}).items():
            key = (p["brand"], p["doc_id"], unit_id)
            if key in pending and isinstance(unit, dict):
                unit["slots"] = pending[key]
    data["printer_links"] = [lk for p in printers for lk in printer_links(p["brand"], p)]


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


@_exclusive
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
            raise ServiceValidationError(f"Rangée {level} hors du rack « {rack['name']} »")
        if rack["position_count"] and position >= rack["position_count"]:
            raise ServiceValidationError(f"Colonne {position} hors du rack « {rack['name']} »")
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
    await _commit_places(coord, own, assignments)
    for s in own:
        await coord.async_set_location(s["uid"], None)
    _push(coord)


async def async_toggle_rack_slot_lock(
    coord: TigerTagDataUpdateCoordinator,
    rack_id: str,
    level: int,
    position: int,
    depth: int = 0,
) -> bool:
    """Bloque ou débloque un emplacement de rack dans Firestore. Retourne le nouvel état (True = bloqué)."""
    if not is_valid_doc_id(rack_id):
        raise ServiceValidationError(f"rack_id invalide : {rack_id!r}")
    rack = (coord.data or {}).get("racks", {}).get(rack_id)
    if not rack:
        raise ServiceValidationError(f"Rack {rack_id} introuvable")
    if rack["level_count"] and level >= rack["level_count"]:
        raise ServiceValidationError(f"Rangée {level} hors du rack « {rack['name']} »")
    if rack["position_count"] and position >= rack["position_count"]:
        raise ServiceValidationError(f"Colonne {position} hors du rack « {rack['name']} »")
    depth_count = max(1, rack.get("depth_count", 1))
    if depth >= depth_count:
        raise ServiceValidationError(f"Profondeur {depth} hors du rack « {rack['name']} »")

    locked = [list(x) for x in (rack.get("locked_slots") or [])]
    key3 = [level, position, depth]
    key2 = [level, position]

    if key3 in locked or key2 in locked:
        # Déblocage : si verrouillage ancien (colonne entière), on débloque uniquement ce rang
        if key2 in locked:
            locked = [x for x in locked if x != key2]
            if depth_count > 1:
                for d in range(depth_count):
                    if d != depth and [level, position, d] not in locked:
                        locked.append([level, position, d])
        else:
            locked = [x for x in locked if x != key3]
        now_locked = False
    else:
        inventory = (coord.data or {}).get("inventory", {})
        for sp in inventory.values():
            if (sp.get("rack_id"), sp.get("spool_level"), sp.get("spool_position"), sp.get("spool_depth") or 0) == (rack_id, level, position, depth):
                raise ServiceValidationError(
                    f"Impossible de bloquer {slot_label(rack, level, position, depth)} : une bobine y est rangée"
                )
        locked.append(key3 if depth_count > 1 else key2)
        now_locked = True

    await _firestore(coord.client.set_rack_locked_slots(rack_id, locked))
    rack["locked_slots"] = locked
    _push(coord)
    return now_locked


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


async def _handle_toggle_lock(call: ServiceCall) -> None:
    await async_toggle_rack_slot_lock(
        get_coordinator(call.hass),
        call.data["rack_id"],
        int(call.data["level"]),
        int(call.data["position"]),
        int(call.data.get("depth", 0)),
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


def _tray_is_empty(state: State) -> bool:
    # Sans `state` (ancien firmware), `empty` n'est pas fiable : ha-bambulab décide.
    return state.attributes.get("empty") is True and state.attributes.get("state") is not None


async def _send_filament(hass: HomeAssistant, tray: str, p: dict[str, Any]) -> None:
    await hass.services.async_call(
        "bambu_lab", "set_filament",
        {k: p[k] for k in ("tray_info_idx", "tray_color", "tray_type", "nozzle_temp_min", "nozzle_temp_max")},
        target={"entity_id": tray},
        blocking=True,
    )


def _send_when_loaded(
    coord: TigerTagDataUpdateCoordinator, uid: str, tray: str, p: dict[str, Any],
) -> None:
    """
    ha-bambulab refuse d'écrire dans un slot vide : les réglages partent dès que
    l'imprimante y voit une bobine.
    shortcut: attente en mémoire, perdue au redémarrage de HA ; à persister si cela gêne.
    """
    hass = coord.hass

    async def _send() -> None:
        try:
            await _send_filament(hass, tray, p)
        except Exception as err:  # noqa: BLE001 — l'emplacement reste persisté
            _LOGGER.warning("Réglages de %s non envoyés à %s : %s", uid, tray, err)

    @callback
    def _changed(event: Event[EventStateChangedData]) -> None:
        new = event.data["new_state"]
        if new is None or "empty" not in new.attributes or _tray_is_empty(new):
            return   # indisponible ou toujours vide
        coord.pending_ams.pop(tray)()
        # Bobine réassignée entre-temps, ou puce Bambu lue par l'AMS : ne rien écraser
        if coord.get_location(uid) == tray and not str(new.attributes.get("tag_uid") or "").strip("0"):
            coord.config_entry.async_create_task(hass, _send())

    coord.pending_ams[tray] = async_track_state_change_event(hass, [tray], _changed)


@_exclusive
async def _handle_bambu_ams(call: ServiceCall) -> None:
    """
    1. enregistre dans TigerTag la sortie du rack et le slot d'imprimante (tout ou rien) ;
    2. persiste l'emplacement AMS (bobine + twin) et le profil ; l'ancien occupant retourne à sa place de rack ;
    3. envoie la config filament à l'imprimante (best effort, après persistance).
    """
    hass  = call.hass
    coord = get_coordinator(hass)
    uid   = _uid(call.data["uid"])
    spool = _spool(coord, uid)
    tray  = call.data["tray_entity_id"]

    state = hass.states.get(tray)
    if state is None or ("tray_uuid" not in state.attributes and "external" not in tray.lower()):
        raise ServiceValidationError(f"{tray} n'est pas un emplacement AMS Bambu Lab")
    if state.state == STATE_UNAVAILABLE:
        raise ServiceValidationError(f"Imprimante hors ligne : {tray} ne peut pas recevoir de bobine")

    override = call.data.get("tray_info_idx")
    if override and not is_valid_tray_info_idx(override):
        raise ServiceValidationError(f"Profil filament invalide : {override!r}")

    own = _with_twin(coord, spool)
    own_uids = {s["uid"] for s in own}
    prev_rack = (
        {
            "rackId":   spool["rack_id"],
            "level":    spool.get("spool_level"),
            "position": spool.get("spool_position"),
            "depth":    spool.get("spool_depth") or 0,
        }
        if spool.get("rack_id")
        # Déjà dans une imprimante : sa place d'origine est conservée d'un slot à l'autre
        else loaded_link(spool, (coord.data or {}).get("printer_links") or []).get("from_rack")
    )

    coord.async_settle(own_uids)
    matched = coord.match_tray(tray)
    other = next((
        s for s in (coord.data or {}).get("inventory", {}).values()
        if s["uid"] not in own_uids and coord.get_location(s["uid"]) == tray
    ), None)
    evicted = [s for s in _with_twin(coord, other) if s["uid"] not in own_uids] if other else []
    home = _free_home(coord, other, own_uids) if other and not other.get("rack_id") else None
    await _commit_places(
        coord, own,
        [(s["_doc_id"], None, None, None, None) for s in own if s.get("rack_id")]
        + ([(s["_doc_id"], *home) for s in evicted] if home else []),
        target=matched,
        link={
            "loadedSpoolId":  spool["_doc_id"],
            "loadedTagUid":   spool["uid"].upper(),
            "loadedAt":       int(time.time() * 1000),
            "loadedFromRack": prev_rack,
        } if matched else None,
    )

    for s in evicted:
        await coord.async_set_location(s["uid"], None)
    for s in own:
        await coord.async_set_location(s["uid"], tray)

    ams_id, tray_id = _extract_ams_ids(tray)
    p = build_ams_payload(coordinator=coord, spool_data=spool, ams_id=ams_id, tray_id=tray_id)["print"]
    printer_id = coord.tray_printer(tray)[0]
    if idx := override or coord.storage.get_spool_profile(uid, printer_id):
        p["tray_info_idx"] = filament_code(idx)
    await coord.storage.async_set_spool_profile([s["uid"] for s in own], p["tray_info_idx"], printer_id)
    # Listes à reconstruire : le dernier profil utilisé y figure en tête
    coord.data = {**(coord.data or {}), "bambu_profiles": {
        device: listed for device, listed in ((coord.data or {}).get("bambu_profiles") or {}).items()
        if listed["uid"] not in own_uids
    }}
    _push(coord)

    if cancel := coord.pending_ams.pop(tray, None):
        cancel()
    if _tray_is_empty(state):
        _send_when_loaded(coord, uid, tray, p)
        return
    try:
        async with asyncio.timeout(15):   # imprimante muette : ne pas retenir l'écoute directe
            await _send_filament(hass, tray, p)
    except Exception as err:  # noqa: BLE001 — l'emplacement reste persisté
        raise HomeAssistantError(
            f"Emplacement enregistré, mais l'envoi à l'imprimante a échoué : {err or 'imprimante sans réponse'}"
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
    printer_id, model = coord.bambu_printer(device_id)
    await coord.async_learn_custom_profiles()
    custom = {
        code: {**p, "tray_info_idx": code, "custom": True}
        for code, p in coord.storage.custom_profiles.items()
        if not p["printers"] or model in p["printers"]
    }
    profiles = [
        p for p in profiles
        if (idx := p.get("tray_info_idx", "")) == filament_code(idx) and idx not in coord.storage.custom_profiles
    ] + list(custom.values())
    if not profiles:
        raise HomeAssistantError(f"Aucun profil filament pour l'imprimante {device_id}")

    best: dict[str, dict] = {}
    for p in profiles:
        score = score_profile(p, material, series, brand, bambu_id)
        idx = p.get("tray_info_idx", "")
        if score > -9999 and (idx not in best or score > best[idx]["_score"]):
            best[idx] = {**p, "_score": score}
    saved = coord.storage.get_spool_profile(uid, printer_id)
    if saved in best:
        best[saved]["saved"] = True
    ranked = sorted(best.values(), key=lambda x: (not x.get("saved"), -x["_score"]))

    current = dict(coord.data or {})
    current["bambu_profiles"] = {**current.get("bambu_profiles", {}), device_id: {"uid": uid, "profiles": ranked}}
    coord.async_set_updated_data(current)


async def _handle_import_profiles(call: ServiceCall) -> None:
    """Remplace les profils perso importés par ceux des fichiers Bambu Studio fournis."""
    coord = get_coordinator(call.hass)
    imported: dict[str, dict[str, Any]] = {}
    for raw in call.data["profiles"]:
        if not (parsed := parse_studio_profile(raw)):
            continue
        code, profile = parsed
        if known := imported.get(code):   # un fichier par imprimante ; liste vide = toutes
            both = known["printers"] and profile["printers"]
            known["printers"] = sorted({*known["printers"], *profile["printers"]}) if both else []
        else:
            imported[code] = profile
    if not imported:
        raise ServiceValidationError("Aucun profil personnalisé avec un code propre")
    detected = {c: p for c, p in coord.storage.custom_profiles.items() if not p.get("imported")}
    await coord.storage.async_set_custom_profiles({**detected, **imported})
    coord.async_set_updated_data({**(coord.data or {}), "bambu_profiles": {}})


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


async def _handle_save_ui_settings(call: ServiceCall) -> None:
    """Enregistre les préférences UI de la vue Racks côté HA (partagées entre navigateurs)."""
    coord = get_coordinator(call.hass)
    patch = {k: call.data[k] for k in ("rack_layout", "env_sensors", "rack_prefs", "rack_style") if k in call.data}
    if not patch:
        return
    if len(json.dumps(patch, ensure_ascii=False)) > 65_536:
        raise ServiceValidationError("Préférences UI trop volumineuses (limite 64 Ko)")
    await coord.storage.async_save_ui_settings(patch)
    coord.async_update_listeners()


@_exclusive
async def _handle_set_printer_slot(call: ServiceCall) -> None:
    """Charge une bobine dans un emplacement d'imprimante Tiger Studio (toutes marques)."""
    coord = get_coordinator(call.hass)
    uid = _uid(call.data["uid"])
    spool = _spool(coord, uid)
    brand = call.data["brand"].strip().lower()
    printer_id = call.data["printer_id"].strip()
    unit_id = call.data["unit_id"].strip()
    slot_idx = int(call.data["slot_index"])

    data = coord.data or {}
    printer = next(
        (p for p in data.get("printers") or [] if p.get("brand") == brand and p.get("doc_id") == printer_id),
        None,
    )
    if printer is None:
        raise ServiceValidationError(f"Imprimante Studio introuvable : {brand}/{printer_id}")
    unit = (printer.get("units") or {}).get(unit_id)
    slots = unit.get("slots") if isinstance(unit, dict) and unit.get("present") is not False else None
    if not isinstance(slots, list) or not (0 <= slot_idx < len(slots)):
        raise ServiceValidationError(f"Emplacement invalide : {unit_id}[{slot_idx}]")

    own = _with_twin(coord, spool)
    own_uids = {s["uid"] for s in own}
    prev_rack = (
        {
            "rackId":   spool["rack_id"],
            "level":    spool.get("spool_level"),
            "position": spool.get("spool_position"),
            "depth":    spool.get("spool_depth") or 0,
        }
        if spool.get("rack_id")
        else loaded_link(spool, data.get("printer_links") or []).get("from_rack")
    )
    cur = slots[slot_idx] if isinstance(slots[slot_idx], dict) else {}
    occ_uid = str(cur.get("loadedTagUid") or "").upper()
    occ_id = str(cur.get("loadedSpoolId") or "")
    inventory = data.get("inventory") or {}
    other = next(
        (s for s in inventory.values()
         if s["uid"] not in own_uids and (s["uid"] == occ_uid or (occ_id and s.get("_doc_id") == occ_id))),
        None,
    )
    evicted = [s for s in _with_twin(coord, other) if s["uid"] not in own_uids] if other else []
    home = _free_home(coord, other, own_uids) if other and not other.get("rack_id") else None

    await _commit_places(
        coord, own,
        [(s["_doc_id"], None, None, None, None) for s in own if s.get("rack_id")]
        + ([(s["_doc_id"], *home) for s in evicted] if home else []),
        target=(printer, unit_id, slot_idx),
        link={
            "loadedSpoolId":  spool["_doc_id"],
            "loadedTagUid":   spool["uid"].upper(),
            "loadedAt":       int(time.time() * 1000),
            "loadedFromRack": prev_rack,
        },
    )
    for s in own + evicted:
        if coord.get_location(s["uid"]):
            await coord.async_set_location(s["uid"], None)
    _push(coord)


def async_register_services(hass: HomeAssistant) -> None:
    """Enregistre les services TigerTag (une seule fois, au niveau du domaine)."""
    for name, handler, schema in (
        (SERVICE_UPDATE_WEIGHT,    _handle_update_weight,    UPDATE_WEIGHT_SCHEMA),
        (SERVICE_SET_RACK,         _handle_set_rack,         SET_RACK_SCHEMA),
        (SERVICE_TOGGLE_LOCK,      _handle_toggle_lock,      TOGGLE_LOCK_SCHEMA),
        (SERVICE_SET_TARE,         _handle_set_tare,         SET_TARE_SCHEMA),
        (SERVICE_BAMBU_AMS,        _handle_bambu_ams,        BAMBU_AMS_SCHEMA),
        (SERVICE_SET_PRINTER_SLOT, _handle_set_printer_slot, SET_PRINTER_SLOT_SCHEMA),
        (SERVICE_FETCH_PROFILES,   _handle_fetch_profiles,   FETCH_PROFILES_SCHEMA),
        (SERVICE_IMPORT_PROFILES,  _handle_import_profiles,  IMPORT_PROFILES_SCHEMA),
        (SERVICE_REFRESH,          _handle_refresh,          None),
        (SERVICE_SET_CONTAINER,    _handle_set_container,    SET_CONTAINER_SCHEMA),
        (SERVICE_NFC_SCAN,         _handle_nfc_scan,         NFC_SCAN_SCHEMA),
        (SERVICE_SAVE_UI_SETTINGS, _handle_save_ui_settings, SAVE_UI_SETTINGS_SCHEMA),
    ):
        hass.services.async_register(DOMAIN, name, handler, schema=schema)

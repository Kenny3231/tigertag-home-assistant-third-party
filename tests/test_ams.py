"""Affectation d'une bobine à un slot AMS Bambu Lab."""
from __future__ import annotations

from pathlib import Path
from unittest.mock import patch

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers import device_registry as dr, entity_registry as er
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_mock_service

from custom_components.tigertag.api import TigerTagApiClient, TigerTagApiClientCommunicationError
from custom_components.tigertag.const import DOMAIN
from custom_components.tigertag.helpers import (
    find_firestore_printer_slot,
    parse_ha_bambu_tray,
    printer_links,
    studio_printers_summary,
)

from .conftest import RACK_ID

REAL_ASSIGNMENTS = TigerTagApiClient.set_rack_assignments   # remplacé par mock_api dans les tests
WHITE = "04AABBCCDDEE11"   # chargée dans l'AMS 1 côté Studio (voir conftest)
RED = "1D01FDF60D1080"     # rangée dans un rack
SLOT_1 = "sensor.p2s_ams_1_emplacement_1"
SLOT_2 = "sensor.p2s_ams_1_emplacement_2"
ACTIVE = "sensor.p2s_emplacement_actif"
TRAY = {"tray_uuid": "x", "tag_uid": "0"}


async def _setup(hass: HomeAssistant, entry) -> None:
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()


def test_virtual_tray_is_not_a_slot() -> None:
    printers = [{"brand": "bambulab", "printerName": "P2S", "units": {
        "ams_0": {"kind": "ams", "index": 0, "slots": [{}]}}}]
    assert parse_ha_bambu_tray(ACTIVE) is None
    assert find_firestore_printer_slot(printers, ACTIVE) is None
    assert find_firestore_printer_slot(printers, SLOT_1)[1:] == ("ams_0", 0)


async def test_studio_sync_ignores_active_tray(hass: HomeAssistant, mock_api, config_entry) -> None:
    hass.states.async_set(SLOT_1, "PLA", TRAY)
    hass.states.async_set(ACTIVE, "PLA", TRAY)   # vu en dernier : il écrasait le slot 1
    await _setup(hass, config_entry)
    assert config_entry.runtime_data.get_location(WHITE) == SLOT_1


async def _assign(hass: HomeAssistant, uid: str, slot: str) -> None:
    await hass.services.async_call(
        DOMAIN, "set_bambu_ams_filament", {"uid": uid, "tray_entity_id": slot}, blocking=True)
    await hass.async_block_till_done()


@pytest.mark.parametrize("attrs", [
    {"empty": True},   # ancien firmware sans `state` : `empty` non fiable
    {"empty": False, "state": 11},
])
async def test_loaded_slot_is_sent_at_once(hass: HomeAssistant, mock_api, config_entry, attrs) -> None:
    await _setup(hass, config_entry)
    sent = async_mock_service(hass, "bambu_lab", "set_filament")
    hass.states.async_set(SLOT_2, "?", {**TRAY, **attrs})
    await _assign(hass, WHITE, SLOT_2)
    assert len(sent) == 1 and config_entry.runtime_data.get_location(WHITE) == SLOT_2


EMPTY = {**TRAY, "empty": True, "state": 10}
LOADED = {**TRAY, "empty": False, "state": 11}


async def test_empty_slot_is_sent_once_loaded(hass: HomeAssistant, mock_api, config_entry) -> None:
    await _setup(hass, config_entry)
    sent = async_mock_service(hass, "bambu_lab", "set_filament")
    hass.states.async_set(SLOT_2, "Empty", EMPTY)
    await _assign(hass, WHITE, SLOT_2)
    assert not sent and config_entry.runtime_data.get_location(WHITE) == SLOT_2

    for state, attrs in (("unavailable", {}), ("Empty", EMPTY), ("?", LOADED), ("PLA", LOADED), ("Empty", EMPTY), ("?", LOADED)):
        hass.states.async_set(SLOT_2, state, attrs)
        await hass.async_block_till_done()
        assert len(sent) == (0 if state in ("unavailable", "Empty") and not sent else 1)
    assert SLOT_2 in sent[0].data["entity_id"]


@pytest.mark.parametrize("case", ["bobine partie", "puce Bambu", "déchargement"])
async def test_waiting_send_is_dropped(hass: HomeAssistant, mock_api, config_entry, case) -> None:
    await _setup(hass, config_entry)
    sent = async_mock_service(hass, "bambu_lab", "set_filament")
    hass.states.async_set(SLOT_2, "Empty", EMPTY)
    await _assign(hass, WHITE, SLOT_2)
    if case == "bobine partie":
        await config_entry.runtime_data.async_set_location(WHITE, None)
    elif case == "déchargement":
        assert await hass.config_entries.async_unload(config_entry.entry_id)
    hass.states.async_set(SLOT_2, "PLA", {**LOADED, "tag_uid": "A1B2" if case == "puce Bambu" else "0"})
    await hass.async_block_till_done()
    assert not sent


async def test_rack_place_is_kept_from_slot_to_slot(hass: HomeAssistant, mock_api, config_entry) -> None:
    """La place quittée suit la bobine d'un slot à l'autre et alimente le fantôme de la carte."""
    mock_api["printers"].return_value = [{"brand": "bambulab", "doc_id": "p2s", "printerName": "P2S", "units": {
        "ams_0": {"kind": "ams", "index": 0, "slots": [{"label": "A1"}, {"label": "A2"}]}}}]
    await _setup(hass, config_entry)
    async_mock_service(hass, "bambu_lab", "set_filament")
    entity = f"sensor.tigertag_{RED.lower()}"
    before = hass.states.get(entity).attributes
    home = {"rackId": before["rack_id"], "level": before["rack_level"],
            "position": before["rack_position"], "depth": before["rack_depth"]}
    assert "loaded_from" not in before
    for slot in (SLOT_1, SLOT_2):
        hass.states.async_set(slot, "PLA", LOADED)
        await _assign(hass, RED, slot)
        after = hass.states.get(entity).attributes
        assert after["loaded_from"] == home and "rack_id" not in after
    assert after["loaded_in"].endswith("A2")


@pytest.mark.parametrize("card", ["tigertag-card.js", "tigertag-nfc-card.js"])
def test_cards_do_not_undo_ams_assignment(card: str) -> None:
    """set_spool_rack efface l'AMS : il ne doit pas suivre set_bambu_ams_filament."""
    source = (Path(__file__).parents[1] / "custom_components/tigertag" / card).read_text("utf-8")
    assign = source.split("async _setAms(", 1)[1].split("} else {", 1)[0]
    assert "set_bambu_ams_filament" in assign and '"set_spool_rack"' not in assign


def _registered(hass: HomeAssistant, serial: str, model: str, part: str, tail: str, entity_id: str) -> str:
    """Slot ha-bambulab tel qu'inscrit dans le registre, entité renommée par l'utilisateur."""
    entry = MockConfigEntry(domain="bambu_lab")
    entry.add_to_hass(hass)
    device = dr.async_get(hass).async_get_or_create(
        config_entry_id=entry.entry_id, identifiers={("bambu_lab", serial + part)}, name=f"{model}_{serial}_{part}")
    reg = er.async_get(hass).async_get_or_create(
        "sensor", "bambu_lab", f"{model}_{serial}_{part}_{tail}", config_entry=entry, device_id=device.id,
        suggested_object_id=entity_id, translation_key="tray" if tail.startswith("tray") else "external_spool")
    return reg.entity_id


async def test_printers_are_linked_by_serial(hass: HomeAssistant, mock_api, config_entry) -> None:
    """Deux P2S aux noms différents dans HA et Studio : seul le numéro de série les départage."""
    def printer(serial: str, name: str, **slot) -> dict:
        return {"brand": "bambulab", "doc_id": serial, "serial": serial, "printerName": name, "units": {
            "ams_0": {"kind": "ams", "index": 0, "slots": [{"label": "A1"}, {"label": "A2", **slot}]},
            "ext_0": {"kind": "ext", "slots": [{"label": "Ext."}]}}}
    mock_api["printers"].return_value = [printer("SER1", "Garage P2S"), printer("SER2", "Bureau", loadedSpoolId=WHITE)]
    first  = _registered(hass, "SER1", "P2S", "AMS_1", "tray_2", "p2s_ams_1_emplacement_2")
    second = _registered(hass, "SER2", "P2S", "AMS_1", "tray_2", "mon_slot_prefere")
    ext    = _registered(hass, "SER1", "P2S", "ExternalSpool", "external_spool", "p2s_externalspool_bobine_externe")
    other  = _registered(hass, "SER9", "A1", "ExternalSpool", "external_spool", "a1_externalspool_bobine_externe")
    await _setup(hass, config_entry)

    slots = hass.states.get("sensor.tigertag_statistiques").attributes["printer_slots"]
    assert slots[first]["label"] == "Garage P2S \u00b7 AMS 1 \u00b7 A2"
    assert slots[second]["label"] == "Bureau \u00b7 AMS 1 \u00b7 A2"
    assert slots[ext]["label"] == "Garage P2S \u00b7 Ext."
    assert other not in slots   # imprimante absente de Studio
    assert config_entry.runtime_data.get_location(WHITE) == second


async def test_action_during_refresh_is_not_undone(hass: HomeAssistant, mock_api, config_entry) -> None:
    await _setup(hass, config_entry)
    coord, reads = config_entry.runtime_data, []
    fetch = coord._async_fetch

    async def slow() -> dict:
        data = await fetch()
        reads.append(1)
        if len(reads) == 1:
            coord.push_local_state()   # déplacement fait pendant la lecture
        return data

    coord._async_fetch = slow
    await coord.async_refresh()
    assert len(reads) == 2


@pytest.mark.parametrize("service", ["set_bambu_ams_filament", "set_spool_rack"])
async def test_refused_write_changes_nothing(hass: HomeAssistant, mock_api, config_entry, service) -> None:
    """TigerTag refuse : erreur visible, la bobine reste à sa place et rien ne part à l'imprimante."""
    hass.states.async_set(SLOT_1, "PLA", LOADED)
    hass.states.async_set(SLOT_2, "PLA", LOADED)
    await _setup(hass, config_entry)
    sent = async_mock_service(hass, "bambu_lab", "set_filament")
    coord = config_entry.runtime_data
    uid, data = (RED, {"tray_entity_id": SLOT_1}) if service == "set_bambu_ams_filament" else (WHITE, {"rack_id": None})

    def places() -> str:
        spools = {u: (s.get("rack_id"), s.get("spool_position")) for u, s in coord.data["inventory"].items()}
        return repr((spools, coord.storage.locations, coord.data["printers"]))

    before = places()
    mock_api["set_rack_assignments"].side_effect = TigerTagApiClientCommunicationError("refus")
    with pytest.raises(HomeAssistantError, match="refus"):
        await hass.services.async_call(DOMAIN, service, {"uid": uid, **data}, blocking=True)
    assert places() == before and not sent

    mock_api["set_rack_assignments"].side_effect = None
    await hass.services.async_call(DOMAIN, service, {"uid": uid, **data}, blocking=True)
    rack_writes, slot_writes = mock_api["set_rack_assignments"].call_args.args
    assert rack_writes and slot_writes   # rack et imprimante dans la même écriture
    if service == "set_bambu_ams_filament":
        assert coord.data["inventory"][RED]["rack_id"] is None and coord.get_location(RED) == SLOT_1
        assert coord.get_location(WHITE) is None   # remplacée


async def test_slot_unknown_to_studio_releases_the_old_one(hass: HomeAssistant, mock_api, config_entry) -> None:
    """Vers un AMS absent de Studio : l'ancien slot est libéré, sinon la synchro y ramène la bobine."""
    other = "sensor.p2s_ams_3_emplacement_1"
    hass.states.async_set(SLOT_1, "PLA", LOADED)
    hass.states.async_set(other, "PLA", LOADED)
    await _setup(hass, config_entry)
    async_mock_service(hass, "bambu_lab", "set_filament")
    coord = config_entry.runtime_data
    assert coord.match_tray(other) is None
    await _assign(hass, WHITE, other)
    assert mock_api["set_rack_assignments"].call_args.args[1]
    assert coord.get_location(WHITE) == other


async def test_rack_and_printer_share_one_commit(hass: HomeAssistant, mock_api, config_entry) -> None:
    await _setup(hass, config_entry)
    client = config_entry.runtime_data.client
    client._project_id, client._firebase_uid = "p", "u"
    with patch.object(client, "_commit") as commit:
        await REAL_ASSIGNMENTS(client, [("doc", None, None, None, None)], [("bambulab", "p1s", "0", [{"label": "A1"}])])
    (writes,), _ = commit.call_args
    assert [w["update"]["name"].split("/documents/users/u/")[1] for w in writes] == [
        "inventory/doc", "printers/bambulab/devices/p1s"]
    assert writes[1]["updateMask"] == {"fieldPaths": ["units.0.slots"]} and commit.call_count == 1


@pytest.mark.parametrize(("home", "back"), [
    ({"rackId": RACK_ID, "level": 1, "position": 2, "depth": 0}, (RACK_ID, 1, 2, 0)),
    ({"rackId": RACK_ID, "level": 0, "position": 0, "depth": 0}, (RACK_ID, 0, 0, 0)),   # libérée par la remplaçante
    ({"rackId": RACK_ID, "level": 2, "position": 3, "depth": 0}, None),                 # bloquée
    ({"rackId": RACK_ID, "level": 1, "position": 9, "depth": 0}, None),                 # hors du rack
    ({"rackId": "parti", "level": 0, "position": 1, "depth": 0}, None),
    (None, None),
])
async def test_replaced_spool_goes_back_home(hass: HomeAssistant, mock_api, config_entry, home, back) -> None:
    mock_api["printers"].return_value = [{"brand": "bambulab", "doc_id": "p2s", "printerName": "P2S", "units": {"0": {
        "kind": "ams", "index": 0, "slots": [{"loadedSpoolId": WHITE, "loadedTagUid": WHITE, "loadedFromRack": home}]}}}]
    hass.states.async_set(SLOT_1, "PLA", TRAY)
    await _setup(hass, config_entry)
    async_mock_service(hass, "bambu_lab", "set_filament")
    coord = config_entry.runtime_data
    assert coord.get_location(WHITE) == SLOT_1
    await _assign(hass, RED, SLOT_1)

    sent = {a[0]: a[1:] for a in mock_api["set_rack_assignments"].call_args.args[0]}
    assert sent.get(WHITE) == back and sent[RED] == (None,) * 4
    white = coord.data["inventory"][WHITE]
    assert coord.get_location(WHITE) is None and white.get("rack_id") == (back and RACK_ID)
    assert coord.get_location(RED) == SLOT_1


async def test_replaced_spool_stays_out_when_home_is_taken(hass: HomeAssistant, mock_api, config_entry) -> None:
    mock_api["printers"].return_value = [{"brand": "bambulab", "doc_id": "p2s", "printerName": "P2S", "units": {"0": {
        "kind": "ams", "index": 0, "slots": [{"loadedSpoolId": WHITE, "loadedTagUid": WHITE, "loadedFromRack": {
            "rackId": RACK_ID, "level": 1, "position": 1, "depth": 0}}]}}}]
    hass.states.async_set(SLOT_1, "PLA", TRAY)
    await _setup(hass, config_entry)
    async_mock_service(hass, "bambu_lab", "set_filament")
    inventory = config_entry.runtime_data.data["inventory"]
    inventory["AUTRE"] = {**inventory[WHITE], "uid": "AUTRE", "_doc_id": "AUTRE", "rack_id": RACK_ID,
                          "spool_level": 1, "spool_position": 1, "spool_depth": None}
    await _assign(hass, RED, SLOT_1)
    assert WHITE not in {a[0] for a in mock_api["set_rack_assignments"].call_args.args[0]}


async def test_studio_printers_and_set_printer_slot(hass: HomeAssistant, mock_api, config_entry) -> None:
    """Imprimante hors Bambu Lab déclarée dans Studio : exposée et assignable via set_printer_slot."""
    mock_api["printers"].return_value = [{
        "brand": "creality", "doc_id": "k2plus", "printerName": "Atelier K2",
        "units": {
            "cfs_0": {"kind": "cfs", "index": 0, "label": "CFS 1", "slots": [
                {"label": "C1", "loadedSpoolId": WHITE, "loadedTagUid": WHITE,
                 "loadedFromRack": {"rackId": RACK_ID, "level": 1, "position": 2, "depth": 0}},
                {"label": "C2"},
            ]},
            "ext": {"kind": "ext", "index": 0, "label": "Ext.", "slots": [{"label": "Ext."}]},
        },
    }]
    await _setup(hass, config_entry)
    stats = hass.states.get("sensor.tigertag_statistiques")
    sp = stats.attributes["studio_printers"]
    assert len(sp) == 1 and sp[0]["id"] == "creality/k2plus" and sp[0]["units"][0]["slots"][0]["uid"] == WHITE

    await hass.services.async_call(
        DOMAIN, "set_printer_slot",
        {"uid": RED, "brand": "creality", "printer_id": "k2plus", "unit_id": "cfs_0", "slot_index": 0},
        blocking=True,
    )
    await hass.async_block_till_done()
    sent_racks, sent_printers = mock_api["set_rack_assignments"].call_args.args
    racks_by_doc = {a[0]: a[1:] for a in sent_racks}
    assert racks_by_doc[RED] == (None,) * 4
    assert racks_by_doc[WHITE] == (RACK_ID, 1, 2, 0)
    assert sent_printers[0][:3] == ("creality", "k2plus", "cfs_0")
    assert sent_printers[0][3][0]["loadedTagUid"] == RED
    assert hass.states.get("sensor.tigertag_statistiques").attributes["studio_printers"][0]["units"][0]["slots"][0]["uid"] == RED


async def test_set_printer_slot_frees_replaced_bambu_spool(hass: HomeAssistant, mock_api, config_entry) -> None:
    """La bobine remplacée retourne au rack : elle ne doit plus être dans l'AMS côté HA (exclusion rack / AMS)."""
    mock_api["printers"].return_value = [{
        "brand": "bambulab", "doc_id": "p2s", "printerName": "P2S",
        "units": {"ams_0": {"kind": "ams", "index": 0, "label": "AMS 1", "slots": [
            {"label": "A1", "loadedSpoolId": WHITE, "loadedTagUid": WHITE,
             "loadedFromRack": {"rackId": RACK_ID, "level": 1, "position": 2, "depth": 0}}]}},
    }]
    hass.states.async_set(SLOT_1, "PLA", TRAY)
    await _setup(hass, config_entry)
    coord = config_entry.runtime_data
    assert coord.get_location(WHITE) == SLOT_1
    await hass.services.async_call(
        DOMAIN, "set_printer_slot",
        {"uid": RED, "brand": "bambulab", "printer_id": "p2s", "unit_id": "ams_0", "slot_index": 0}, blocking=True)
    assert coord.data["inventory"][WHITE]["rack_id"] == RACK_ID
    assert coord.get_location(WHITE) is None


def test_unreadable_unit_index() -> None:
    """Un index d'unité illisible ne bloque pas le capteur et ne désigne aucun AMS."""
    printers = [{"brand": "bambulab", "doc_id": "p2s", "printerName": "P2S", "units": {
        "x": {"kind": "ams", "index": "abc", "slots": [{"loadedTagUid": WHITE}]}}}]
    assert studio_printers_summary(printers, {})[0]["units"][0]["index"] == 0
    assert printer_links("bambulab", printers[0])[0]["tag_uid"] == WHITE
    assert find_firestore_printer_slot(printers, SLOT_1) is None


async def test_unreachable_printer_refuses_spool(hass: HomeAssistant, mock_api, config_entry) -> None:
    """Imprimante injoignable : chargement refusé, la bobine reste à sa place."""
    ext = "sensor.a1_externalspool_bobine_externe"
    hass.states.async_set(ext, "unavailable", {"restored": True})
    await _setup(hass, config_entry)
    with pytest.raises(ServiceValidationError, match="hors ligne"):
        await hass.services.async_call(
            DOMAIN, "set_bambu_ams_filament", {"uid": RED, "tray_entity_id": ext}, blocking=True)
    assert config_entry.runtime_data.get_location(RED) is None

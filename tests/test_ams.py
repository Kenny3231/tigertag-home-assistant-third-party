"""Affectation d'une bobine à un slot AMS Bambu Lab."""
from __future__ import annotations

from pathlib import Path

import pytest
from homeassistant.core import HomeAssistant
from pytest_homeassistant_custom_component.common import async_mock_service

from custom_components.tigertag.const import DOMAIN
from custom_components.tigertag.helpers import find_firestore_printer_slot, parse_ha_bambu_tray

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

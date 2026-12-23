"""Affectation d'une bobine à un slot AMS Bambu Lab."""
from __future__ import annotations

from pathlib import Path

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ServiceValidationError
from pytest_homeassistant_custom_component.common import async_mock_service

from custom_components.tigertag.const import DOMAIN
from custom_components.tigertag.helpers import find_firestore_printer_slot, parse_ha_bambu_tray

WHITE = "04AABBCCDDEE11"   # chargée dans l'AMS 1 côté Studio (voir conftest)
SLOT_1 = "sensor.p2s_ams_1_emplacement_1"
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


@pytest.mark.parametrize(("attrs", "refused"), [
    ({"empty": True, "state": 10}, True),
    ({"empty": True}, False),   # ancien firmware : `empty` non fiable
    ({"empty": False, "state": 11}, False),
])
async def test_empty_slot(hass: HomeAssistant, mock_api, config_entry, attrs, refused) -> None:
    await _setup(hass, config_entry)
    sent = async_mock_service(hass, "bambu_lab", "set_filament")
    slot = "sensor.p2s_ams_1_emplacement_2"
    hass.states.async_set(slot, "?", {**TRAY, **attrs})
    call = hass.services.async_call(
        DOMAIN, "set_bambu_ams_filament", {"uid": WHITE, "tray_entity_id": slot}, blocking=True)
    if refused:
        with pytest.raises(ServiceValidationError, match="vide"):
            await call
        assert not sent and config_entry.runtime_data.get_location(WHITE) != slot
        mock_api["set_rack_assignments"].assert_not_called()
    else:
        await call
        assert len(sent) == 1 and config_entry.runtime_data.get_location(WHITE) == slot


@pytest.mark.parametrize("card", ["tigertag-card.js", "tigertag-nfc-card.js"])
def test_cards_do_not_undo_ams_assignment(card: str) -> None:
    """set_spool_rack efface l'AMS : il ne doit pas suivre set_bambu_ams_filament."""
    source = (Path(__file__).parents[1] / "custom_components/tigertag" / card).read_text("utf-8")
    assign = source.split("async _setAms(", 1)[1].split("} else {", 1)[0]
    assert "set_bambu_ams_filament" in assign and '"set_spool_rack"' not in assign

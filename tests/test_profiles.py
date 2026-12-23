"""Profils filament Bambu : perso, par imprimante, codes corrigés."""
from __future__ import annotations

import pytest
from homeassistant.core import HomeAssistant, SupportsResponse
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import device_registry as dr, entity_registry as er
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_mock_service

from custom_components.tigertag.const import DOMAIN
from custom_components.tigertag.helpers import filament_code, printer_model

WHITE = "04AABBCCDDEE11"
CATALOG = {
    code: {"name": name, "filament_type": "PLA", "filament_vendor": "Generic"}
    for code, name in (("GFL99", "Generic PLA"), ("GFL96", "Generic PLA Silk"), ("GFSL99_01", "Generic PLA Silk"))
}
ROSA = {
    "name": "ROSA3D PLA Silk @Bambu Lab P2S 0.4 nozzle", "filament_id": "Pff33687", "filament_type": ["PLA"],
    "filament_vendor": ["ROSA3D"], "compatible_printers": ["Bambu Lab P2S 0.4 nozzle"],
    "nozzle_temperature_range_low": ["190"], "nozzle_temperature_range_high": ["240"],
}
COPY = {"name": "Generic PLA @BBL P2S -test", "inherits": "Generic PLA @BBL P2S"}


def test_codes_and_models() -> None:
    assert filament_code("GFSL99_01") == "GFL96" and filament_code("GFS99") == "GFS99"
    assert printer_model("Bambu Lab X1 Carbon 0.4 nozzle") == printer_model("X1C")
    assert printer_model("Bambu Lab A1 mini 0.4 nozzle") == printer_model("A1MINI") != printer_model("A1")


@pytest.fixture
async def trays(hass: HomeAssistant, mock_api, config_entry) -> dict[str, tuple[str, str]]:
    """Une P2S et une A1, chacune avec un AMS : {modèle: (entité, appareil AMS)}."""
    bambu = MockConfigEntry(domain="bambu_lab")
    bambu.add_to_hass(hass)
    devices, entities, out = dr.async_get(hass), er.async_get(hass), {}
    for model in ("P2S", "A1"):
        printer = devices.async_get_or_create(config_entry_id=bambu.entry_id, identifiers={("bambu_lab", model)}, model=model)
        ams = devices.async_get_or_create(
            config_entry_id=bambu.entry_id, identifiers={("bambu_lab", f"{model}_AMS")}, model="AMS",
            via_device_id=printer.id)
        eid = entities.async_get_or_create(
            "sensor", "bambu_lab", f"{model}_AMS_1_tray_1", device_id=ams.id,
            suggested_object_id=f"{model.lower()}_ams_1_emplacement_1").entity_id
        hass.states.async_set(eid, "PLA", {"tray_uuid": "x", "tag_uid": "0", "empty": False, "state": 11})
        out[model] = (eid, ams.id)
    hass.services.async_register(
        "bambu_lab", "get_filament_data", lambda call: CATALOG, supports_response=SupportsResponse.ONLY)
    config_entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(config_entry.entry_id)
    await hass.async_block_till_done()
    return out


async def _listed(hass: HomeAssistant, entry, device: str) -> list[dict]:
    await hass.services.async_call(DOMAIN, "fetch_bambu_profiles", {"device_id": device, "uid": WHITE}, blocking=True)
    return entry.runtime_data.data["bambu_profiles"][device]["profiles"]


def _codes(profiles: list[dict]) -> set[str]:
    return {p["tray_info_idx"] for p in profiles}


async def test_import_is_offered_on_its_printer_only(hass: HomeAssistant, config_entry, trays) -> None:
    await hass.services.async_call(DOMAIN, "import_bambu_profiles", {"profiles": [COPY, ROSA]}, blocking=True)
    p2s = await _listed(hass, config_entry, trays["P2S"][1])
    assert _codes(p2s) == {"GFL99", "GFL96", "Pff33687"}   # ni copie, ni code de réglage
    rosa = next(p for p in p2s if p.get("custom"))
    assert (rosa["name"], rosa["nozzle_temp_max"]) == ("ROSA3D PLA Silk", "240")
    assert _codes(await _listed(hass, config_entry, trays["A1"][1])) == {"GFL99", "GFL96"}

    # Second fichier du même filament pour l'A1 : proposé sur les deux
    a1 = {**ROSA, "compatible_printers": ["Bambu Lab A1 0.4 nozzle"]}
    await hass.services.async_call(DOMAIN, "import_bambu_profiles", {"profiles": [ROSA, a1]}, blocking=True)
    assert "Pff33687" in _codes(await _listed(hass, config_entry, trays["A1"][1]))
    with pytest.raises(ServiceValidationError):
        await hass.services.async_call(DOMAIN, "import_bambu_profiles", {"profiles": [COPY]}, blocking=True)
    assert "Pff33687" in config_entry.runtime_data.storage.custom_profiles


async def test_profile_seen_in_a_slot_is_learned(hass: HomeAssistant, config_entry, trays) -> None:
    hass.states.async_set(trays["P2S"][0], "PLA", {
        "tray_uuid": "x", "tag_uid": "0", "filament_id": "Pabc1234", "type": "PLA", "name": "PLA"})
    assert "Pabc1234" in _codes(await _listed(hass, config_entry, trays["P2S"][1]))
    hass.states.async_set(trays["P2S"][0], "Empty", {"tray_uuid": "", "filament_id": ""})
    assert "Pabc1234" in _codes(await _listed(hass, config_entry, trays["P2S"][1]))   # retenu
    assert "Pabc1234" not in _codes(await _listed(hass, config_entry, trays["A1"][1]))


async def test_last_profile_is_kept_per_printer(hass: HomeAssistant, config_entry, trays) -> None:
    sent = async_mock_service(hass, "bambu_lab", "set_filament")

    async def assign(model: str, **data) -> str:
        await hass.services.async_call(DOMAIN, "set_bambu_ams_filament", {
            "uid": WHITE, "tray_entity_id": trays[model][0], **data}, blocking=True)
        return sent[-1].data["tray_info_idx"]

    assert await assign("P2S", tray_info_idx="GFSL99_01") == "GFL96"   # jamais le code tronqué
    first = (await _listed(hass, config_entry, trays["P2S"][1]))[0]
    assert (first["tray_info_idx"], first["saved"]) == ("GFL96", True)
    assert not any(p.get("saved") for p in await _listed(hass, config_entry, trays["A1"][1]))
    assert await assign("A1", tray_info_idx="GFL99") == "GFL99"
    assert await assign("P2S") == "GFL96" and await assign("A1") == "GFL99"


async def test_old_saved_codes_are_converted(hass: HomeAssistant, hass_storage, mock_api, config_entry) -> None:
    key = f"{DOMAIN}_spool_profiles.json"
    hass_storage[key] = {"version": 1, "key": key, "data": {WHITE: "GFSL99_01"}}
    config_entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(config_entry.entry_id)
    await hass.async_block_till_done()
    storage = config_entry.runtime_data.storage
    assert storage.get_spool_profile(WHITE) == storage.get_spool_profile(WHITE, "any") == "GFL96"

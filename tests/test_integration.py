"""Tests d'intégration HA : setup, migration, config flow, services, API mobile."""
from __future__ import annotations

from datetime import timedelta
from typing import Any
from unittest.mock import patch

import pytest
from homeassistant.config_entries import SOURCE_USER, ConfigEntryState
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.exceptions import ServiceValidationError
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util
from pytest_homeassistant_custom_component.common import MockConfigEntry, async_fire_time_changed, async_mock_service

from custom_components.tigertag.api import TigerTagApiClientError
from custom_components.tigertag.api import TigerTagApiClientAuthenticationError
from custom_components.tigertag.const import (
    CONF_EMAIL,
    CONF_FIREBASE_UID,
    CONF_PASSWORD,
    CONF_REFRESH_TOKEN,
    DOMAIN,
)

from .conftest import FIREBASE_UID, RACK_ID

RED, RED_TWIN, WHITE = "1D01FDF60D1080", "1DFCFBF60D1080", "04AABBCCDDEE11"


async def _setup(hass: HomeAssistant, entry: MockConfigEntry) -> None:
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()


# ── Setup & entités ──────────────────────────────────────────────────────────

async def test_printers_failure_on_first_load(hass: HomeAssistant, mock_api, config_entry) -> None:
    mock_api["printers"].side_effect = TigerTagApiClientError("boom")
    await _setup(hass, config_entry)
    assert config_entry.state is ConfigEntryState.LOADED


async def test_setup_creates_entities(hass: HomeAssistant, mock_api, config_entry) -> None:
    await _setup(hass, config_entry)
    assert config_entry.state is ConfigEntryState.LOADED

    red = hass.states.get(f"sensor.tigertag_{RED.lower()}")
    assert red is not None
    assert float(red.state) == 0                    # bobine vide ≠ capacité
    assert red.attributes["brand"] == "Rosa3D"
    assert red.attributes["low_stock"] is True
    assert red.attributes["rack_level"] == 0

    white = hass.states.get(f"sensor.tigertag_{WHITE.lower()}")
    assert "link_tds" not in white.attributes      # javascript: filtré
    assert white.attributes["tier"] == "TigerTag+"

    stats = hass.states.get("sensor.tigertag_statistiques")
    assert int(stats.state) == 2                    # twins dédupliqués
    assert stats.attributes["low_stock_threshold"] == 250


async def test_auth_failure_starts_reauth(hass: HomeAssistant, mock_api, config_entry) -> None:
    mock_api["inventory"].side_effect = TigerTagApiClientAuthenticationError("expired")
    config_entry.add_to_hass(hass)
    await hass.config_entries.async_setup(config_entry.entry_id)
    await hass.async_block_till_done()
    assert config_entry.state is ConfigEntryState.SETUP_ERROR
    flows = hass.config_entries.flow.async_progress()
    assert any(f["context"]["source"] == "reauth" for f in flows)


# ── Migration : le mot de passe disparaît ────────────────────────────────────

async def test_migration_v2_removes_password(hass: HomeAssistant, mock_api) -> None:
    entry = MockConfigEntry(
        domain=DOMAIN, version=2, unique_id=FIREBASE_UID,
        data={"email": "u@x.io", "password": "S3cret!", "firebase_uid": FIREBASE_UID,
              "_refresh_token": "old-refresh", "_auth_mode": "password"},
    )
    await _setup(hass, entry)
    assert entry.version == 3
    assert CONF_PASSWORD not in entry.data
    assert "S3cret!" not in str(entry.data)
    assert entry.data[CONF_REFRESH_TOKEN] == "old-refresh"


# ── Config flow ──────────────────────────────────────────────────────────────

async def test_config_flow_password_not_stored(hass: HomeAssistant, mock_api) -> None:
    async def _auth(self, email: str, password: str) -> None:
        self._firebase_uid, self._refresh_token, self._id_token = FIREBASE_UID, "new-refresh", "id"

    with patch("custom_components.tigertag.api.TigerTagApiClient.authenticate", autospec=True, side_effect=_auth):
        result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
        result = await hass.config_entries.flow.async_configure(result["flow_id"], {"auth_mode": "password"})
        assert result["step_id"] == "password"
        result = await hass.config_entries.flow.async_configure(
            result["flow_id"], {CONF_EMAIL: "u@x.io", CONF_PASSWORD: "S3cret!"},
        )
        await hass.async_block_till_done()

    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["data"][CONF_REFRESH_TOKEN] == "new-refresh"
    assert CONF_PASSWORD not in result["data"]
    assert result["data"][CONF_FIREBASE_UID] == FIREBASE_UID


async def test_config_flow_bad_password(hass: HomeAssistant, mock_api) -> None:
    with patch("custom_components.tigertag.api.TigerTagApiClient.authenticate",
               side_effect=TigerTagApiClientAuthenticationError("INVALID_LOGIN_CREDENTIALS")):
        result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": SOURCE_USER})
        result = await hass.config_entries.flow.async_configure(result["flow_id"], {"auth_mode": "password"})
        result = await hass.config_entries.flow.async_configure(
            result["flow_id"], {CONF_EMAIL: "u@x.io", CONF_PASSWORD: "bad"},
        )
    assert result["errors"] == {"base": "invalid_auth"}


async def test_options_flow(hass: HomeAssistant, mock_api, config_entry) -> None:
    await _setup(hass, config_entry)
    result = await hass.config_entries.options.async_init(config_entry.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], {"scan_interval": 15, "low_stock_threshold": 100, "enable_social": True},
    )
    await hass.async_block_till_done()
    assert config_entry.options == {"scan_interval": 15, "low_stock_threshold": 100, "enable_social": True, "enable_3d": True}
    assert hass.states.get("sensor.tigertag_statistiques").attributes["low_stock_threshold"] == 100


async def test_3d_panel_follows_option(hass: HomeAssistant, mock_api, config_entry) -> None:
    """Vue 3D : présente par défaut, retirée par l'option, gardée si un autre compte la demande."""
    panels = lambda: hass.data.get("frontend_panels", {})  # noqa: E731
    await _setup(hass, config_entry)
    assert panels()["tigertag-3d"].config["url"].endswith("/index.html")

    async def option(entry: MockConfigEntry, value: bool) -> None:
        hass.config_entries.async_update_entry(entry, options={"enable_3d": value})
        await hass.config_entries.async_reload(entry.entry_id)
        await hass.async_block_till_done()

    await option(config_entry, False)
    assert "tigertag-3d" not in panels()
    await option(config_entry, True)
    assert "tigertag-3d" in panels()

    other = MockConfigEntry(domain=DOMAIN, version=3, unique_id="autre", data=dict(config_entry.data))
    await _setup(hass, other)
    await option(config_entry, False)
    assert "tigertag-3d" in panels()
    assert await hass.config_entries.async_unload(other.entry_id)
    assert "tigertag-3d" not in panels()


async def test_3d_fixed_url_redirects_to_current_build(
    hass: HomeAssistant, mock_api, config_entry, hass_client_no_auth,
) -> None:
    """Adresse fixe des dashboards : mène à la version en cours, sans être mise en cache."""
    await _setup(hass, config_entry)
    client = await hass_client_no_auth()
    resp = await client.get("/tigertag_3d/index.html?lang=fr", allow_redirects=False)
    assert resp.status == 302
    assert resp.headers["Cache-Control"] == "no-store"
    panel = hass.data["frontend_panels"]["tigertag-3d"].config["url"]
    assert resp.headers["Location"] == f"{panel}?lang=fr"
    page = await client.get("/tigertag_3d/index.html")
    assert page.status == 200 and page.url.path == panel


# ── Services ─────────────────────────────────────────────────────────────────

async def test_weight_service_updates_twin_atomically(hass: HomeAssistant, mock_api, config_entry) -> None:
    await _setup(hass, config_entry)
    await hass.services.async_call(DOMAIN, "update_spool_weight", {"uid": RED.lower(), "weight": 640}, blocking=True)
    doc_ids = mock_api["set_weight"].call_args.args[0]
    assert sorted(doc_ids) == sorted([RED, RED_TWIN])
    assert mock_api["set_weight"].call_args.args[1] == 640
    await hass.async_block_till_done()
    assert float(hass.states.get(f"sensor.tigertag_{RED.lower()}").state) == 640


async def test_services_reject_unknown_or_malicious_uid(hass: HomeAssistant, mock_api, config_entry) -> None:
    await _setup(hass, config_entry)
    for uid in ("../racks/x", "FFFF0000"):
        with pytest.raises(ServiceValidationError):
            await hass.services.async_call(DOMAIN, "update_spool_weight", {"uid": uid, "weight": 1}, blocking=True)
    mock_api["set_weight"].assert_not_called()


async def test_rack_frees_occupant_and_refuses_locked_slot(hass: HomeAssistant, mock_api, config_entry) -> None:
    await _setup(hass, config_entry)
    # WHITE prend le slot A1 occupé par RED (+ twin) → un seul commit
    await hass.services.async_call(DOMAIN, "set_spool_rack",
                                   {"uid": WHITE, "rack_id": RACK_ID, "level": 0, "position": 0}, blocking=True)
    assignments = mock_api["set_rack_assignments"].call_args.args[0]
    assert (RED, None, None, None, None) in assignments and (RED_TWIN, None, None, None, None) in assignments
    assert (WHITE, RACK_ID, 0, 0, 0) in assignments

    with pytest.raises(ServiceValidationError):   # slot C4 verrouillé
        await hass.services.async_call(DOMAIN, "set_spool_rack",
                                       {"uid": WHITE, "rack_id": RACK_ID, "level": 2, "position": 3}, blocking=True)
    with pytest.raises(ServiceValidationError):   # hors du rack
        await hass.services.async_call(DOMAIN, "set_spool_rack",
                                       {"uid": WHITE, "rack_id": RACK_ID, "level": 9, "position": 0}, blocking=True)


# ── API mobile ───────────────────────────────────────────────────────────────

async def _pair(hass: HomeAssistant, hass_ws_client, client) -> tuple[str, dict[str, Any]]:
    ws = await hass_ws_client(hass)
    await ws.send_json({"id": 1, "type": "tigertag/mobile/pair_start", "name": "Pixel"})
    msg = await ws.receive_json()
    assert msg["success"], msg
    code = msg["result"]["code"]
    resp = await client.post("/api/tigertag/mobile/pair", json={"code": code, "device_name": "Pixel"})
    assert resp.status == 200
    body = await resp.json()
    # Le code est à usage unique
    again = await client.post("/api/tigertag/mobile/pair", json={"code": code})
    assert again.status == 403
    return body["token"], body


async def test_mobile_pairing_and_scoped_access(
    hass: HomeAssistant, mock_api, config_entry, hass_ws_client, hass_client_no_auth,
) -> None:
    await _setup(hass, config_entry)
    assert await async_setup_component(hass, "api", {})
    client = await hass_client_no_auth()
    token, body = await _pair(hass, hass_ws_client, client)
    assert token.startswith("ttm1.")
    auth = {"Authorization": f"Bearer {token}"}

    # Sans jeton / mauvais jeton → 401
    assert (await client.get("/api/tigertag/mobile/inventory")).status == 401
    bad = token[:-4] + "AAAA"
    assert (await client.get("/api/tigertag/mobile/inventory", headers={"Authorization": f"Bearer {bad}"})).status == 401

    # Le jeton d'appareil n'ouvre PAS l'API Home Assistant
    assert (await client.get("/api/states", headers=auth)).status == 401

    inv = await (await client.get("/api/tigertag/mobile/inventory", headers=auth)).json()
    assert len(inv["spools"]) == 2

    events = []
    hass.bus.async_listen("tigertag_nfc_scan", events.append)
    scan = await client.post("/api/tigertag/mobile/scan", headers=auth,
                             json={"uid": RED.lower(), "chip": {"id_brand": 19961, "id_material": 38219}})
    data = await scan.json()
    await hass.async_block_till_done()
    assert data["found"] and data["spool"]["weight"] == 0
    assert data["chip_labels"]["brand"] == "Rosa3D"
    assert events and events[0].data["uid"] == RED

    w = await client.post("/api/tigertag/mobile/weight", headers=auth, json={"uid": WHITE, "weight": 512})
    assert w.status == 200
    assert mock_api["set_weight"].call_args.args == ([WHITE], 512)

    bad_uid = await client.post("/api/tigertag/mobile/weight", headers=auth, json={"uid": "../x/y", "weight": 1})
    assert bad_uid.status == 400


async def test_mobile_revocation_and_bruteforce(
    hass: HomeAssistant, mock_api, config_entry, hass_ws_client, hass_client_no_auth,
) -> None:
    await _setup(hass, config_entry)
    client = await hass_client_no_auth()
    token, body = await _pair(hass, hass_ws_client, client)
    auth = {"Authorization": f"Bearer {token}"}
    assert (await client.get("/api/tigertag/mobile/device", headers=auth)).status == 200

    ws = await hass_ws_client(hass)
    await ws.send_json({"id": 2, "type": "tigertag/mobile/revoke", "device_id": body["device_id"]})
    assert (await ws.receive_json())["result"]["revoked"] is True
    assert (await client.get("/api/tigertag/mobile/device", headers=auth)).status == 401

    # Anti-bruteforce : après 10 échecs, 429 même avec un jeton plausible
    for _ in range(10):
        await client.get("/api/tigertag/mobile/device", headers={"Authorization": "Bearer ttm1.x.y"})
    assert (await client.get("/api/tigertag/mobile/device", headers=auth)).status == 429


async def test_pairing_requires_admin(hass: HomeAssistant, mock_api, config_entry, hass_ws_client, hass_read_only_access_token) -> None:
    await _setup(hass, config_entry)
    ws = await hass_ws_client(hass, hass_read_only_access_token)
    await ws.send_json({"id": 1, "type": "tigertag/mobile/pair_start"})
    msg = await ws.receive_json()
    assert not msg["success"]
    assert msg["error"]["code"] == "unauthorized"


async def test_mobile_scoped_states_and_services(
    hass: HomeAssistant, mock_api, config_entry, hass_ws_client, hass_client_no_auth,
) -> None:
    """Équivalents restreints de /api/states et /api/services pour l'app TigerHome."""
    await _setup(hass, config_entry)
    hass.states.async_set("sensor.p2s_ams_1_emplacement_1", "PLA", {"tray_uuid": "x", "tag_uid": "0"})
    hass.states.async_set("light.salon", "on")
    hass.states.async_set("sensor.secret_temperature", "21")
    client = await hass_client_no_auth()
    token, _ = await _pair(hass, hass_ws_client, client)
    auth = {"Authorization": f"Bearer {token}"}

    states = await (await client.get("/api/tigertag/mobile/states", headers=auth)).json()
    ids = {s["entity_id"] for s in states}
    assert "sensor.tigertag_statistiques" in ids and "sensor.p2s_ams_1_emplacement_1" in ids
    assert "light.salon" not in ids and "sensor.secret_temperature" not in ids

    one = await client.get(f"/api/tigertag/mobile/states/sensor.tigertag_{RED.lower()}", headers=auth)
    assert one.status == 200 and (await one.json())["attributes"]["uid"] == RED
    assert (await client.get("/api/tigertag/mobile/states/sensor.secret_temperature", headers=auth)).status == 403
    assert (await client.get("/api/tigertag/mobile/states/light.salon", headers=auth)).status == 403

    ok = await client.post("/api/tigertag/mobile/services/update_spool_weight", headers=auth,
                           json={"uid": WHITE, "weight": 300, "container_weight": 0})
    assert ok.status == 200
    assert mock_api["set_weight"].call_args.args == ([WHITE], 300)

    bad = await client.post("/api/tigertag/mobile/services/update_spool_weight", headers=auth,
                            json={"uid": "../x", "weight": 1})
    assert bad.status == 400
    assert (await client.post("/api/tigertag/mobile/services/fetch_bambu_profiles", headers=auth, json={})).status == 403
    assert (await client.post("/api/tigertag/mobile/services/../../homeassistant/restart", headers=auth, json={})).status in (403, 404)
    wrong_tray = await client.post("/api/tigertag/mobile/services/set_bambu_ams_filament", headers=auth,
                                   json={"uid": WHITE, "tray_entity_id": "light.salon"})
    assert wrong_tray.status == 400
    no_dev = await client.post("/api/tigertag/mobile/bambu_profiles", headers=auth,
                               json={"uid": WHITE, "tray_entity_id": "sensor.p2s_ams_1_emplacement_1"})
    assert no_dev.status == 404   # entité sans appareil dans le registre


async def test_new_sensors(hass: HomeAssistant, mock_api, config_entry) -> None:
    await _setup(hass, config_entry)
    assert hass.states.get("sensor.tigertag_04aabbccddee11").attributes["loaded_in"] == "P1S \u00b7 AMS 1 \u00b7 A2"
    assert hass.states.get("sensor.tigertag_a_racheter").state == "2"
    assert hass.states.get("sensor.tigertag_valeur_stock").state == "42.5"


async def test_rack_depth(hass: HomeAssistant, mock_api, config_entry) -> None:
    await _setup(hass, config_entry)
    place = {"uid": WHITE, "rack_id": RACK_ID, "level": 0, "position": 0, "depth": 1}
    with pytest.raises(ServiceValidationError):   # rack d'un seul rang
        await hass.services.async_call(DOMAIN, "set_spool_rack", place, blocking=True)
    config_entry.runtime_data.data["racks"][RACK_ID]["depth_count"] = 2
    await hass.services.async_call(DOMAIN, "set_spool_rack", place, blocking=True)
    # RED occupe le rang de devant : il n'est pas touch\u00e9
    assert mock_api["set_rack_assignments"].call_args.args[0] == [(WHITE, RACK_ID, 0, 0, 1)]


async def test_set_container_uses_corrected_weight(hass: HomeAssistant, mock_api, config_entry) -> None:
    await _setup(hass, config_entry)
    stats = hass.states.get("sensor.tigertag_statistiques")
    assert stats.attributes["containers"] == [{"id": "bambu_grey", "name": "Bambu Lab Grey", "weight": 251, "favorite": False}]
    await hass.services.async_call(DOMAIN, "set_spool_container",
                                   {"uid": RED, "container_id": "bambu_grey"}, blocking=True)
    docs, container_id, tare = mock_api["set_container"].call_args.args
    assert sorted(docs) == sorted([RED, RED_TWIN]) and (container_id, tare) == ("bambu_grey", 251)
    with pytest.raises(ServiceValidationError):
        await hass.services.async_call(DOMAIN, "set_spool_container",
                                       {"uid": RED, "container_id": "inconnu"}, blocking=True)


async def test_social_disabled_by_default(hass: HomeAssistant, mock_api, config_entry) -> None:
    await _setup(hass, config_entry)
    assert hass.states.get("sensor.tigertag_balances") is not None
    assert hass.states.get("sensor.tigertag_panier") is not None
    assert hass.states.get("sensor.tigertag_amis") is None
    assert hass.states.get("sensor.tigertag_quetes") is None
    assert hass.states.get("sensor.tigertag_trophees") is None


async def test_account_sensors_and_new_request_event(hass: HomeAssistant, mock_api, config_entry) -> None:
    from custom_components.tigertag.mobile_api import _is_exposed

    entry = MockConfigEntry(
        domain=DOMAIN, version=3, unique_id=FIREBASE_UID, title="TigerTag (test)",
        data=dict(config_entry.data), options={"enable_social": True},
    )
    events = []
    hass.bus.async_listen("tigertag_friend_request", events.append)
    await _setup(hass, entry)
    state = lambda key: hass.states.get(f"sensor.tigertag_{key}").state
    assert (state("puces"), state("trophees"), state("amis"), state("tigersquad")) == ("42", "1", "1", "Or")
    assert state("notifications") == "unavailable" and not events
    assert state("balances") == "unavailable"             # balances non lues
    assert not _is_exposed(hass.states.get("sensor.tigertag_amis"))
    assert _is_exposed(hass.states.get("sensor.tigertag_statistiques"))

    coordinator = entry.runtime_data
    old = coordinator.data["account"]
    coordinator._merge_account(old, {"requests": [{"id": "r1", "displayName": "Zoe"}]})
    await hass.async_block_till_done()
    assert events[0].data == {"id": "r1", "name": "Zoe"}


async def test_save_ui_settings_persists_and_exposes_attribute(hass: HomeAssistant, mock_api, config_entry) -> None:
    await _setup(hass, config_entry)
    assert hass.states.get("sensor.tigertag_statistiques").attributes["ui_settings"] == {}

    await hass.services.async_call(DOMAIN, "save_ui_settings", {
        "rack_layout": {"rack_r1": {"x": 12, "y": 24, "color": "#22c55e"}},
        "env_sensors": {"rack_r1": {"temp": "sensor.t1", "hWarn": 45}},
        "rack_prefs":  {"unplacedPos": "left", "showStats": False},
        "rack_style":  "photo",
    }, blocking=True)
    await hass.async_block_till_done()

    ui = hass.states.get("sensor.tigertag_statistiques").attributes["ui_settings"]
    assert ui["rack_layout"]["rack_r1"]["color"] == "#22c55e"
    assert ui["env_sensors"]["rack_r1"]["temp"] == "sensor.t1"
    assert ui["rack_prefs"]["unplacedPos"] == "left"
    assert ui["rack_style"] == "photo"

    # Patch partiel : les autres clés restent intactes
    await hass.services.async_call(DOMAIN, "save_ui_settings", {"rack_style": "gauge"}, blocking=True)
    await hass.async_block_till_done()
    ui2 = hass.states.get("sensor.tigertag_statistiques").attributes["ui_settings"]
    assert ui2["rack_style"] == "gauge"
    assert ui2["rack_layout"]["rack_r1"]["color"] == "#22c55e"

    # Rejet au-delà de 64 Ko
    with pytest.raises(ServiceValidationError):
        await hass.services.async_call(DOMAIN, "save_ui_settings", {"rack_layout": {"big": "x" * 70_000}}, blocking=True)


async def test_slot_mismatch_follows_printer(hass: HomeAssistant, mock_api, config_entry) -> None:
    tray = "sensor.p2s_ams_1_emplacement_1"
    await _setup(hass, config_entry)
    coordinator = config_entry.runtime_data
    await coordinator.storage.async_set_location(WHITE, tray)
    hass.states.async_set(tray, "Generic PETG", {"type": "PETG", "color": "#161616FF"})
    await hass.async_block_till_done()
    entity_id = f"sensor.tigertag_{WHITE.lower()}"
    assert hass.states.get(entity_id).attributes["slot_mismatch"]["material"] == "PETG"
    hass.states.async_set(tray, "Empty", {"empty": True})
    await hass.async_block_till_done()
    assert "slot_mismatch" not in hass.states.get(entity_id).attributes


@pytest.mark.parametrize("applied", [True, False])
async def test_mismatch_after_assignment(hass: HomeAssistant, mock_api, config_entry, applied: bool) -> None:
    """L'imprimante revient à son ancien filament (applied), ou ne prend jamais la bobine : l'alerte sort."""
    tray, entity_id = "sensor.a1_externalspool_bobine_externe", f"sensor.tigertag_{WHITE.lower()}"
    await _setup(hass, config_entry)
    async_mock_service(hass, "bambu_lab", "set_filament")
    spool = hass.states.get(entity_id).attributes
    old = {"type": "PEEK", "color": "#123456FF", "empty": False}
    hass.states.async_set(tray, "x", old)
    await hass.services.async_call(DOMAIN, "set_bambu_ams_filament", {"uid": WHITE, "tray_entity_id": tray}, blocking=True)
    await hass.async_block_till_done()
    assert "slot_mismatch" not in hass.states.get(entity_id).attributes   # l'imprimante n'a pas encore répondu

    if applied:
        hass.states.async_set(tray, "x", {"type": spool["material"], "color": spool["color_hex"], "empty": False})
        await hass.async_block_till_done()
        assert "slot_mismatch" not in hass.states.get(entity_id).attributes
        hass.states.async_set(tray, "x", old)
    else:
        async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=31))
    await hass.async_block_till_done()
    assert hass.states.get(entity_id).attributes["slot_mismatch"]["material"] == "PEEK"


async def test_mismatch_suggests_spools_from_stock(hass: HomeAssistant, mock_api, config_entry) -> None:
    tray = "sensor.p2s_ams_1_emplacement_1"
    await _setup(hass, config_entry)
    coordinator = config_entry.runtime_data
    for uid in (RED, RED_TWIN):   # vides dans le jeu d'essai : remises en stock
        coordinator.data["inventory"][uid]["weight_available"] = 500
    coordinator.data["inventory"][WHITE].update(color_r=0, color_g=0, color_b=255)
    await coordinator.storage.async_set_location(WHITE, tray)
    entity_id = f"sensor.tigertag_{WHITE.lower()}"
    red = hass.states.get(f"sensor.tigertag_{RED.lower()}").attributes
    hass.states.async_set(tray, "x", {"type": "PEEK", "color": "#000000FF"})   # premier état : autre matière
    await hass.async_block_till_done()

    hass.states.async_set(tray, "x", {"type": red["material"], "color": red["color_hex"]})
    await hass.async_block_till_done()
    found = hass.states.get(entity_id).attributes["slot_mismatch"]["suggestions"]
    assert found[0]["uid"] in (RED, RED_TWIN) and found[0]["match"]
    assert len([f for f in found if f["uid"] in (RED, RED_TWIN)]) == 1   # jumelles : une seule

    hass.states.async_set(tray, "x", {"type": "PEEK", "color": "#000000FF"})
    await hass.async_block_till_done()
    assert hass.states.get(entity_id).attributes["slot_mismatch"]["suggestions"] == []

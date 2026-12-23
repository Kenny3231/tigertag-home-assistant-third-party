"""Fixtures communes aux tests de l'intégration TigerTag."""
from __future__ import annotations

import asyncio
from datetime import datetime, timezone

import sys
from collections.abc import Generator
from typing import Any
from unittest.mock import AsyncMock, patch

import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.tigertag.api import parse_inventory_doc, parse_rack_doc
from custom_components.tigertag.const import (
    CONF_AUTH_MODE,
    CONF_EMAIL,
    CONF_FIREBASE_UID,
    CONF_REFRESH_TOKEN,
    DOMAIN,
)

pytest_plugins = "pytest_homeassistant_custom_component"

if sys.platform == "win32":
    # Sous Windows, la boucle asyncio crée sa self-pipe avec socket.socketpair()
    # (pas d'AF_UNIX) : le blocage réseau du harnais HA l'empêcherait. Les tests
    # n'ouvrent aucune connexion externe (client Firebase entièrement mocké).
    import pytest_socket

    pytest_socket.disable_socket = lambda *args, **kwargs: None

FIREBASE_UID = "userUID123"
RACK_ID = "rackA1"


@pytest.fixture(autouse=True)
def auto_enable_custom_integrations(enable_custom_integrations: Any) -> Generator[None]:
    yield


def _doc(doc_id: str, **fields: Any) -> dict[str, Any]:
    def enc(v: Any) -> dict[str, Any]:
        if v is None:
            return {"nullValue": None}
        if isinstance(v, bool):
            return {"booleanValue": v}
        if isinstance(v, int):
            return {"integerValue": str(v)}
        if isinstance(v, float):
            return {"doubleValue": v}
        if isinstance(v, dict):
            return {"mapValue": {"fields": {k: enc(x) for k, x in v.items()}}}
        if isinstance(v, list):
            return {"arrayValue": {"values": [enc(x) for x in v]}}
        return {"stringValue": str(v)}
    return {"name": f"projects/p/databases/(default)/documents/users/{FIREBASE_UID}/inventory/{doc_id}",
            "fields": {k: enc(v) for k, v in fields.items()}}


def make_inventory() -> dict[str, dict[str, Any]]:
    docs = [
        # Bobine vide (0 g) avec twin, rangée en A1
        _doc("1D01FDF60D1080", uid="1D01FDF60D1080", twin_tag_uid="1DFCFBF60D1080",
             id_brand=19961, id_material=38219, weight_available=0, measure_gr=1000,
             container_weight=250, color_r=255, color_g=0, color_b=0, name="Rouge",
             rack={"id": RACK_ID, "level": 0, "position": 0}),
        _doc("1DFCFBF60D1080", uid="1DFCFBF60D1080", twin_tag_uid="1D01FDF60D1080",
             id_brand=19961, id_material=38219, weight_available=0, measure_gr=1000,
             rack={"id": RACK_ID, "level": 0, "position": 0}),
        # Bobine pleine, non rangée, lien dangereux
        _doc("04AABBCCDDEE11", uid="04AABBCCDDEE11", id_brand=19961, id_material=38219,
             weight_available=800, measure_gr=1000, LinkTDS="javascript:alert(1)",
             url_img="https://cdn.tigertag.io/img?id=1"),
        # Bobine supprimée → ignorée
        _doc("DEAD00000000", uid="DEAD00000000", deleted=True, weight_available=10),
    ]
    inv = {}
    for d in docs:
        s = parse_inventory_doc(d)
        if s:
            inv[s["uid"]] = s
    return inv


def make_racks() -> dict[str, dict[str, Any]]:
    doc = {"name": f".../racks/{RACK_ID}", "fields": {
        "name": {"stringValue": "Atelier"}, "level": {"integerValue": "3"},
        "position": {"integerValue": "4"}, "order": {"integerValue": "0"},
        "lockedSlots": {"arrayValue": {"values": [{"stringValue": "2:3"}]}},
    }}
    r = parse_rack_doc(doc)
    return {r["id"]: r}


async def _silent_stream(*_):
    """Écoute ouverte où rien ne change."""
    await asyncio.Event().wait()
    yield []


@pytest.fixture
def mock_api() -> Generator[dict[str, AsyncMock]]:
    """Remplace tous les appels réseau du client Firebase."""
    base = "custom_components.tigertag.api.TigerTagApiClient"
    mocks: dict[str, AsyncMock] = {}

    async def _refresh(self) -> None:
        self._id_token = "id-token"
        self._firebase_uid = FIREBASE_UID
        self._token_expires = 9e12

    with (
        patch(f"{base}.refresh_id_token", autospec=True, side_effect=_refresh) as refresh,
        patch(f"{base}.get_inventory", new=AsyncMock(side_effect=lambda: make_inventory())) as inv,
        patch(f"{base}.get_racks", new=AsyncMock(side_effect=lambda: make_racks())) as racks,
        patch(f"{base}.get_references", new=AsyncMock(return_value={
            "brand": [{"id": 19961, "name": "Rosa3D"}],
            "material": [{"id": 38219, "label": "PLA"}],
            "container": [{"id": "bambu_grey", "brand": "Bambu Lab", "label": "Grey", "container_weight": 249}],
        })) as refs,
        patch(f"{base}.get_printers", new=AsyncMock(return_value=[
            {"brand": "bambulab", "doc_id": "p1s", "printerName": "P1S", "units": {"0": {
                "kind": "ams", "index": 0, "label": "AMS 1",
                "slots": [{"label": "A2", "loadedSpoolId": "04AABBCCDDEE11"}]}}}])) as printers,
        patch("custom_components.tigertag.live.stream", new=_silent_stream),
        patch(f"{base}.get_products", new=AsyncMock(return_value={
            "k1": {"minStockSpools": 2, "label": {"brand": "Rosa3D", "material": "PLA"}}})),
        patch(f"{base}.get_stats", new=AsyncMock(return_value={"valueHt": 42.5, "currency": "EUR"})),
        patch(f"{base}.get_container_overrides", new=AsyncMock(return_value={"bambu_grey": {"containerWeight": 251}})),
        patch(f"{base}.get_daily_quest", new=AsyncMock(return_value={})),
        patch(f"{base}.get_squad", new=AsyncMock(return_value={"tier": "gold", "xp": 1200})),
        patch(f"{base}.set_container", new=AsyncMock()) as set_container,
        patch(f"{base}.get_account", new=AsyncMock(side_effect=lambda **_: {
            "profile": {"tigerTagCount": 42}, "trophies": [{"id": "firstFlame", "earnedAt": "2026-12-01T00:00:00Z"}],
            "cards": {}, "events": {}, "lists": [], "friends": [{"id": "f", "displayName": "Ami"}],
            "requests": [], "notifications": None,
        })) as account,
        patch(f"{base}.get_scales", new=AsyncMock(side_effect=lambda: [
            {"id": "s", "last_heartbeat_at": datetime.now(timezone.utc).isoformat()}])),
        patch(f"{base}.set_printer_unit_slots", new=AsyncMock()),
        patch(f"{base}.set_weight", new=AsyncMock()) as set_weight,
        patch(f"{base}.set_rack_assignments", new=AsyncMock()) as set_racks,
        patch(f"{base}.set_container_weight", new=AsyncMock()) as set_tare,
    ):
        mocks.update(refresh=refresh, printers=printers, inventory=inv, racks=racks, references=refs,
                     set_weight=set_weight, set_rack_assignments=set_racks, set_tare=set_tare, set_container=set_container, account=account)
        yield mocks


@pytest.fixture
def config_entry() -> MockConfigEntry:
    return MockConfigEntry(
        domain=DOMAIN,
        version=3,
        unique_id=FIREBASE_UID,
        title="TigerTag (test)",
        data={
            CONF_FIREBASE_UID: FIREBASE_UID,
            CONF_EMAIL: "user@example.com",
            CONF_REFRESH_TOKEN: "refresh-token",
            CONF_AUTH_MODE: "password",
        },
    )

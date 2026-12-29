"""Tests unitaires : validation, parsing Firestore, poids, type de puce."""
from __future__ import annotations

import hashlib
from datetime import datetime, timezone

import pytest

from custom_components.tigertag.api import TigerTagApiClient, parse_inventory_doc, parse_rack_doc
from custom_components.tigertag.helpers import (
    hex_color,
    slot_mismatch,
    container_list,
    is_valid_doc_id,
    quest_state,
    loaded_link,
    printer_links,
    reorder_list,
    slot_label,
    slot_locked,
    normalize_uid,
    safe_http_url,
    spool_display_name,
    spool_tier,
    spool_weight,
)

from custom_components.tigertag.account import album, cart

from .conftest import RACK_ID, make_inventory, make_racks


@pytest.mark.parametrize("value", ["../racks/x", "a/b", "__name__", "", "x" * 129, "a b", "é"])
def test_doc_id_rejects_path_injection(value: str) -> None:
    assert not is_valid_doc_id(value)


def test_normalize_uid() -> None:
    assert normalize_uid(" 1d:01:fd ") == "1D01FD"
    assert normalize_uid("CLOUD_abc-1") == "CLOUD_ABC-1"
    for bad in ("", "../x", "a/b", None):
        with pytest.raises(ValueError):
            normalize_uid(bad)


def test_empty_spool_weight_is_zero_not_capacity() -> None:
    assert spool_weight({"weight_available": 0, "measure_gr": 1000}) == 0
    assert spool_weight({"measure_gr": 1000}) == 1000
    assert spool_weight({"capacity": 750}) == 750
    assert spool_weight({}) is None


def test_spool_display_name_distinguishes_twins() -> None:
    a = spool_display_name({"name": "Gold"}, "Rosa3D", "1D01FDF60D1080")
    b = spool_display_name({"name": "Gold"}, "Rosa3D", "1DFCFBF60D1080")
    assert a != b and a.endswith("1D01FD") and b.endswith("1DFCFB")
    c = spool_display_name({"name": "White"}, "Bambu", "CLOUD_12345678")
    assert c.endswith("45678")


def test_parse_inventory_supports_twin_uid_alias() -> None:
    doc = {"name": "x/inventory/1D01AA", "fields": {"twin_uid": {"stringValue": "1d01bb"}}}
    assert parse_inventory_doc(doc)["twin_tag_uid"] == "1D01BB"


def test_tier() -> None:
    assert spool_tier({"uid": "CLOUD_x"}) == "TigerData"
    assert spool_tier({"uid": "CLOUD_x", "id_product": 42}) == "TigerData+"
    assert spool_tier({"uid": "04AA", "id_product": 0xFFFFFFFF}) == "TigerTag"
    assert spool_tier({"uid": "04AA", "id_product": 10}) == "TigerTag+"
    assert spool_tier({"uid": "04AA", "id_tigertag": 1816240865}) == "TigerTag Init"


def test_safe_url() -> None:
    assert safe_http_url("javascript:alert(1)") is None
    assert safe_http_url("data:text/html,x") is None
    assert safe_http_url("--") is None
    assert safe_http_url("https://x.io/a") == "https://x.io/a"


def test_inventory_parsing() -> None:
    inv = make_inventory()
    assert "DEAD00000000" not in inv                      # soft delete
    red = inv["1D01FDF60D1080"]
    assert red["_doc_id"] == "1D01FDF60D1080"
    assert (red["rack_id"], red["spool_level"], red["spool_position"]) == (RACK_ID, 0, 0)
    assert red["twin_tag_uid"] == "1DFCFBF60D1080"


def test_legacy_flat_rack_fallback_only_without_rack_object() -> None:
    legacy = {"name": "x/inventory/AB12", "fields": {
        "rack_id": {"stringValue": "r1"}, "level": {"integerValue": "2"}, "position": {"integerValue": "5"}}}
    s = parse_inventory_doc(legacy)
    assert (s["rack_id"], s["spool_level"], s["spool_position"]) == ("r1", 2, 5)

    removed = {"name": "x/inventory/AB12", "fields": {
        "rack": {"nullValue": None}, "rack_id": {"stringValue": "r1"}}}
    assert parse_inventory_doc(removed)["rack_id"] is None


def test_rack_locked_slots() -> None:
    rack = make_racks()[RACK_ID]
    assert rack["locked_slots"] == [[2, 3]]
    assert (rack["level_count"], rack["position_count"]) == (3, 4)


def test_update_write_never_creates_documents() -> None:
    client = TigerTagApiClient(session=None, firebase_uid="userUID123")  # type: ignore[arg-type]
    client._project_id = "p"
    write = client._inventory_write("04AA", {"weight_available": {"integerValue": "5"}})
    assert write["currentDocument"] == {"exists": True}
    assert set(write["updateMask"]["fieldPaths"]) == {"weight_available", "last_update"}
    assert write["updateTransforms"][0]["fieldPath"] == "updated_at"
    with pytest.raises(ValueError):
        client._inventory_write("../../x", {})


def test_deep_rack_locks_and_slot_names() -> None:
    rack = parse_rack_doc({"name": "x/racks/r1", "fields": {
        "depth": {"integerValue": "2"},
        "levelLabels": {"arrayValue": {"values": [{"stringValue": "PLA"}, {"stringValue": "B7"}]}},
        "lockedSlots": {"arrayValue": {"values": [{"stringValue": "0:1:1"}, {"stringValue": "1:0"}]}},
    }})
    assert rack["depth_count"] == 2
    assert slot_locked(rack, 0, 1, 1) and not slot_locked(rack, 0, 1, 0)
    assert slot_locked(rack, 1, 0, 1)   # ancien format : colonne entière
    assert slot_label(rack, 0, 2) == "PLA-3"
    assert slot_label(rack, 1, 2, 1) == "B7-3\u00b72"
    write = TigerTagApiClient._rack_fields("r1", 0, 1, 1)["rack"]["mapValue"]["fields"]
    assert write["depth"] == {"integerValue": "1"}


def test_printer_links_and_reorder() -> None:
    links = printer_links("bambulab", {"printerName": "P1S", "units": {
        "ams_0": {"kind": "ams", "index": 0, "slots": [{"label": "A2", "loadedTagUid": "ab12"}]},
        "off": {"kind": "ams", "present": False, "slots": [{"loadedSpoolId": "ZZ"}]},
    }})
    assert loaded_link({"uid": "AB12", "_doc_id": "AB12"}, links)["label"] == "P1S \u00b7 AMS 1 \u00b7 A2"
    assert loaded_link({"uid": "ZZ", "_doc_id": "ZZ"}, links) == {}
    inv = {"A": {"productKey": "k", "twin_tag_uid": "B"}, "B": {"productKey": "k", "twin_tag_uid": "A"}}
    products = {"k": {"minStockSpools": 3, "onOrder": 1}, "ok": {"minStockSpools": 0}}
    assert [(r["in_stock"], r["missing"]) for r in reorder_list(inv, products)] == [(1, 1)]


def test_favorite_containers_come_first() -> None:
    refs = {"container": [{"id": "a", "brand": "A", "container_weight": 1},
                          {"id": "z", "brand": "Z", "container_weight": 2}]}
    assert [c["id"] for c in container_list(refs, {"z": {"favorite": True}})] == ["z", "a"]


def test_quest_state() -> None:
    now = datetime(2026, 12, 21, 23, 30, tzinfo=timezone.utc)   # 22 déc. à Paris
    daily = {"day": "2026-12-22", "tz": "Europe/Paris", "open": True, "streak": 3,
             "missions": ["favorite", "findBrand:7", "nouvelle"], "done": [True, False]}
    state = quest_state(daily, {"brand": [{"id": 7, "name": "Rosa3D"}]}, now)
    assert (state["done"], state["total"], state["streak"]) == (2, 4, 3)
    assert "Rosa3D" in state["missions"][2]["label"] and state["missions"][3]["label"] == "nouvelle"
    assert quest_state({**daily, "day": "2026-12-20"}, {}, now)["missions"] == []


def test_album_fills_veiled_slots_and_cart_rule() -> None:
    key = hashlib.sha256(b"trophy-slot:secret").hexdigest()[:12]
    catalog = {"families": [{"id": "flame", "name": "Flamme"}], "trophies": [
        {"id": "a", "family": "flame", "name": "A", "sil": "s/a.webp"},
        {"hidden": True, "family": "flame", "o": key}]}
    items = album(catalog, [{"id": "secret"}], {"secret": {"name": {"fr": "Secret"}, "art": "a/s.webp"}}, {})
    assert [(i["name"], i["earned"]) for i in items] == [("A", False), ("Secret", True)]
    assert items[1]["img"] == "https://cdn.tigertag.io/trophies/a/s.webp"
    products = {"x": {"minStockSpools": 2}, "later": {"minStockSpools": 2, "savedForLater": True},
                "ordered": {"minStockSpools": 1, "onOrder": 1}}
    assert [(r["name"], r["qty"]) for r in cart({}, products)] == [("ordered", 0), ("x", 2)]


# ── Couleur de rack et bobine incohérente ────────────────────────────────────

def test_hex_color() -> None:
    assert hex_color("#16A34A") == "#16a34a"
    assert hex_color("#161616FF") == "#161616"
    assert hex_color("red;}") is None
    assert hex_color(None) is None


def test_slot_mismatch() -> None:
    gold = {"color_r": 234, "color_g": 200, "color_b": 102}
    assert slot_mismatch(gold, "PLA", {"type": "PETG", "color": "#161616FF"}) == {"material": "PETG", "color": "#161616"}
    assert slot_mismatch(gold, "PLA+", {"type": "PLA", "color": "#E0C060FF"}) is None
    assert slot_mismatch(gold, "PLA", {"type": "PLA", "color": "#0000FFFF"})
    assert slot_mismatch(gold, "PLA", {"type": "PLA", "color": "#00000000"}) is None   # couleur non réglée
    assert slot_mismatch(gold, "PLA", {"type": "PETG", "color": "#161616", "empty": True}) is None
    assert slot_mismatch(gold, "PLA", {}) is None
    assert slot_mismatch(gold, "PCTG", {"type": "PLA", "color": "#E0C060FF"}, "PLA") is None   # type envoyé par nous
    assert slot_mismatch(gold, "PLA", {"type": "Empty", "color": "#000000FF"}) is None
    assert slot_mismatch({**gold, "color_r2": 0, "color_g2": 0, "color_b2": 255}, "PLA", {"type": "PLA", "color": "#0000FFFF"}) is None

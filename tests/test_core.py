"""Tests unitaires : validation, parsing Firestore, poids, type de puce."""
from __future__ import annotations

import pytest

from custom_components.tigertag.api import TigerTagApiClient, parse_inventory_doc
from custom_components.tigertag.helpers import (
    is_valid_doc_id,
    normalize_uid,
    safe_http_url,
    spool_tier,
    spool_weight,
)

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
    assert spool_weight({}) is None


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

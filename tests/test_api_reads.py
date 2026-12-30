"""Lectures Firestore réelles : seul `_request` est simulé."""
from __future__ import annotations

from custom_components.tigertag.api import (
    TigerTagApiClient,
    TigerTagApiClientCommunicationError,
    TigerTagApiClientPermissionError,
)


def _s(v: str) -> dict:
    return {"stringValue": v}


def _m(**fields) -> dict:
    return {"mapValue": {"fields": fields}}


async def test_reads_paginate_mask_and_isolate_brands() -> None:
    calls: list[tuple[str, list]] = []

    async def fake_request(method, url, json_data=None, *, params=None, **_):
        calls.append((url, params))
        if url.endswith("/inventory"):
            if ("pageToken", "p2") in params:
                return {"documents": [{"name": "x/inventory/BB02", "fields": {}}]}
            return {"documents": [{"name": "x/inventory/AA01", "fields": {}}], "nextPageToken": "p2"}
        if url.endswith("/printers/creality/devices"):
            raise TigerTagApiClientCommunicationError("403")
        if url.endswith("/printers/bambulab/devices"):
            slot = _m(label=_s("A2"), loadedSpoolId=_s("AA01"))
            unit = _m(kind=_s("ams"), index={"integerValue": "0"}, slots={"arrayValue": {"values": [slot]}})
            return {"documents": [{"name": "x/devices/d1", "fields": {
                "printerName": _s("P1S"), "units": _m(ams_0=unit)}}]}
        return None   # 404

    async def token() -> None:
        return None

    client = TigerTagApiClient(session=None, firebase_uid="userUID123")  # type: ignore[arg-type]
    client._project_id = "p"
    client._request, client.ensure_valid_token = fake_request, token

    assert sorted(await client.get_inventory()) == ["AA01", "BB02"]
    assert calls[0][0].endswith("/users/userUID123/inventory") and ("pageSize", 200) in calls[0][1]
    assert [link["label"] for link in await client.get_printer_links()] == ["P1S \u00b7 AMS 1 \u00b7 A2"]
    bambu = next(params for url, params in calls if url.endswith("/printers/bambulab/devices"))
    assert [v for k, v in bambu if k == "mask.fieldPaths"] == ["printerName", "serialNumber", "units"]
    assert await client.get_stats() == {}


async def test_account_reads_mask_private_fields() -> None:
    calls: list[tuple[str, list]] = []

    async def fake_request(method, url, json_data=None, *, params=None, **_):
        calls.append((url, params or []))
        if url.endswith("/trophies"):
            return {"documents": [{"name": "x/trophies/firstFlame", "fields": {}}]}
        if url.endswith("/trophyCards"):
            assert json_data == {"ids": ["firstFlame"]}
            return {"cards": {"firstFlame": {"art": "a/x.webp"}}}
        if url.endswith("/friends"):
            raise TigerTagApiClientCommunicationError("403")
        return None

    async def token() -> None:
        return None

    client = TigerTagApiClient(session=None, firebase_uid="userUID123")  # type: ignore[arg-type]
    client._project_id = "p"
    client._request, client.ensure_valid_token = fake_request, token

    account = await client.get_account()
    assert account["friends"] is None and account["lists"] == []
    assert account["cards"] == {"firstFlame": {"art": "a/x.webp"}}
    profile = next(p for u, p in calls if u.endswith("/users/userUID123"))
    assert {v for _, v in profile} == {"xpPoints", "tigerTagCount", "certifiedPlusCount", "supporter"}


async def test_denied_brand_skipped_and_friend_avatars_enriched() -> None:
    calls: list[str] = []

    async def fake_request(method, url, json_data=None, *, params=None, **_):
        calls.append(url)
        if url.endswith("/printers/creality/devices"):
            raise TigerTagApiClientPermissionError("403")
        if url.endswith("/friends"):
            return {"documents": [{"name": "x/friends/friendUID1", "fields": {"displayName": _s("Old")}}]}
        if url.endswith("/userProfiles/friendUID1"):
            return {"fields": {
                "displayName": _s("Alice"),
                "photoURL": _s("https://firebasestorage.googleapis.com/a.webp"),
                "color": _s("#112233"),
                "tigerSquad": _m(tier=_s("gold")),
            }}
        return None

    async def token() -> None:
        return None

    client = TigerTagApiClient(session=None, firebase_uid="userUID123")  # type: ignore[arg-type]
    client._project_id = "p"
    client._request, client.ensure_valid_token = fake_request, token

    await client.get_printer_links()
    await client.get_printer_links()
    assert sum(u.endswith("/printers/creality/devices") for u in calls) == 1

    account = await client.get_account(include_social=True)
    alice = account["friends"][0]
    assert alice["displayName"] == "Alice"
    assert alice["photoURL"] == "https://firebasestorage.googleapis.com/a.webp"
    assert alice["color"] == "#112233"
    assert alice["squadTier"] == "gold"

    await client.get_account(include_social=True)
    assert sum(u.endswith("/userProfiles/friendUID1") for u in calls) == 1   # une lecture par jour

    core_only = await client.get_account(include_social=False)
    assert set(core_only) == {"lists"}

"""Écoute en direct de TigerTag."""
from __future__ import annotations

import asyncio
import json
from unittest.mock import AsyncMock, patch

import aiohttp
import pytest
from aiohttp import web
from homeassistant.core import HomeAssistant

from custom_components.tigertag import live
from custom_components.tigertag.api import TigerTagApiClientPermissionError

from .conftest import RACK_ID

ROOT = "projects/p/databases/(default)/documents/users/u"
WHITE = "04AABBCCDDEE11"
RED = "1D01FDF60D1080"
SLOT_1 = "sensor.p2s_ams_1_emplacement_1"
END = {"targetChange": {"targetChangeType": "NO_CHANGE", "readTime": "2026-12-23T00:00:00Z"}}


def _spool(uid: str, **fields) -> dict:
    values = {"uid": uid, "weight_available": 500, "measure_gr": 1000, **fields}
    return {"name": f"{ROOT}/inventory/{uid}", "fields": {
        k: {"integerValue": str(v)} if isinstance(v, int) else v if isinstance(v, dict) else {"stringValue": v}
        for k, v in values.items()}}


def _changed(doc: dict) -> dict:
    return {"documentChange": {"document": doc, "targetIds": [2]}}


def _frame(*messages) -> bytes:
    text = json.dumps([[aid, [message]] for aid, message in messages], ensure_ascii=False)
    return f"{len(text.encode('utf-16-le')) // 2}\n{text}".encode()


def test_frames_survive_any_cut() -> None:
    """Emoji (2 unités UTF-16) et coupures au milieu d'un caractère."""
    raw = _frame((1, {"a": "é🎄"})) + _frame((2, "noop"), (3, {"b": 1}))
    for size in (1, 2, 3, 7, len(raw)):
        reader = live.FrameReader()
        frames = [f for i in range(0, len(raw), size) for f in reader.feed(raw[i:i + size])]
        assert frames == [[1, [{"a": "é🎄"}]], [2, ["noop"]], [3, [{"b": 1}]]]


def test_denied_collection_does_not_stop_the_others() -> None:
    reader = live.SnapshotReader(ROOT, 2)
    denied = {"targetChange": {"targetChangeType": "REMOVE", "targetIds": [4], "cause": {"code": 7}}}
    assert reader.feed(denied) is None
    assert reader.feed(_changed(_spool("AA"))) is None
    assert [path for path, _ in reader.feed(END)] == ["inventory/AA"]
    with pytest.raises(TigerTagApiClientPermissionError):
        reader.feed(denied)


async def test_stream_resumes_after_each_response(socket_enabled) -> None:
    """Le serveur clôt la réponse : la suivante reprend après la dernière trame, sans rouvrir."""
    asked: list[dict] = []

    async def opened(request: web.Request) -> web.Response:
        form = await request.post()
        assert "Bearer tok" in form["headers"] and form["count"] == "2"
        parents = [json.loads(form[f"req{i}___data__"])["addTarget"]["query"]["parent"] for i in (0, 1)]
        assert parents == [ROOT, f"{ROOT}/printers/bambulab"]
        return web.Response(body=_open_frame(), headers={"X-HTTP-Session-Id": "G1"})

    async def poll(request: web.Request) -> web.Response:
        asked.append(dict(request.query))
        if len(asked) == 1:
            return web.Response(body=_frame((1, _changed(_spool("AA"))), (2, END)))
        if len(asked) == 2:
            gone = {"documentDelete": {"document": f"{ROOT}/inventory/AA", "removedTargetIds": [2]}}
            return web.Response(body=_frame((3, gone), (4, END), (5, "close")))
        raise AssertionError("session non close")

    app = web.Application()
    app.router.add_post("/", opened)
    app.router.add_get("/", poll)
    runner = web.AppRunner(app)
    await runner.setup()
    site = web.TCPSite(runner, "127.0.0.1", 0)
    await site.start()
    port = site._server.sockets[0].getsockname()[1]
    try:
        async with aiohttp.ClientSession() as session:
            client = AsyncMock(id_token="tok")
            client.listen_context = lambda: (session, "projects/p/databases/(default)", ROOT)
            with patch.object(live, "FIRESTORE_LISTEN_URL", f"http://127.0.0.1:{port}/"):
                got = [c async for c in live.stream(client, ["inventory", "printers/bambulab/devices"])]
    finally:
        await runner.cleanup()
    assert [[(path, doc is None) for path, doc in batch] for batch in got] == [
        [("inventory/AA", False)], [("inventory/AA", True)]]
    assert [(q["AID"], q["SID"], q["gsessionid"]) for q in asked] == [("0", "SID1", "G1"), ("2", "SID1", "G1")]


def _open_frame() -> bytes:
    text = '[[0,["c","SID1","",8,14,30000]]]'
    return f"{len(text)}\n{text}".encode()


@pytest.fixture
def feed(mock_api):
    """Écoute pilotée par le test : un lot de changements, ou une exception (coupure)."""
    queue: asyncio.Queue = asyncio.Queue()

    async def stream(*_):
        while True:
            item = await queue.get()
            if isinstance(item, Exception):
                raise item
            yield item

    with patch("custom_components.tigertag.live.stream", new=stream):
        yield queue


async def _start(hass: HomeAssistant, entry) -> None:
    hass.states.async_set(SLOT_1, "PLA", {"tray_uuid": "x", "tag_uid": "0"})
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()


async def _wait(hass: HomeAssistant, check) -> None:
    async with asyncio.timeout(3):
        while not check():
            await asyncio.sleep(0.01)
    await hass.async_block_till_done()


async def test_only_changed_documents_are_applied(hass: HomeAssistant, mock_api, feed, config_entry) -> None:
    await _start(hass, config_entry)
    coord, reads = config_entry.runtime_data, mock_api["inventory"].call_count
    def sensor(uid):
        return hass.states.get(f"sensor.tigertag_{uid.lower()}")
    red_before = sensor(RED).last_updated
    next_poll = coord._unsub_refresh

    rack = {"mapValue": {"fields": {"id": {"stringValue": RACK_ID}, "level": {"integerValue": "1"},
                                    "position": {"integerValue": "2"}}}}
    feed.put_nowait([(f"inventory/{WHITE}", _spool(WHITE, weight_available=321, rack=rack)),
                     ("inventory/BB", _spool("BB"))])
    await _wait(hass, lambda: coord.live)
    assert sensor(WHITE).state == "321.0" and sensor(WHITE).attributes["rack_position"] == 2
    assert sensor("BB") is not None                       # nouvelle bobine
    assert sensor(RED).last_updated == red_before         # les autres ne bougent pas
    assert mock_api["inventory"].call_count == reads      # aucune relecture
    assert coord._unsub_refresh is next_poll              # lecture périodique non repoussée

    feed.put_nowait([("inventory/BB", None)])
    await _wait(hass, lambda: "BB" not in coord.data["inventory"])


async def test_printer_change_moves_the_spool(hass: HomeAssistant, mock_api, feed, config_entry) -> None:
    await _start(hass, config_entry)
    coord = config_entry.runtime_data

    def printer(spool: str | None) -> list:
        slot = {"mapValue": {"fields": {"label": {"stringValue": "A1"},
                                        "loadedSpoolId": {"stringValue": spool} if spool else {"nullValue": None}}}}
        unit = {"mapValue": {"fields": {"kind": {"stringValue": "ams"}, "index": {"integerValue": "0"},
                                        "slots": {"arrayValue": {"values": [slot]}}}}}
        return [("printers/bambulab/devices/p1s", {"name": f"{ROOT}/printers/bambulab/devices/p1s", "fields": {
            "printerName": {"stringValue": "Garage"}, "accessCode": {"stringValue": "secret"},
            "units": {"mapValue": {"fields": {"0": unit}}}}})]

    feed.put_nowait(printer(None))
    await _wait(hass, lambda: coord.live)
    assert coord.get_location(WHITE) is None
    feed.put_nowait(printer(WHITE))
    await _wait(hass, lambda: coord.get_location(WHITE) == SLOT_1)
    attrs = hass.states.get(f"sensor.tigertag_{WHITE.lower()}").attributes
    assert attrs["loaded_in"] == "Garage \u00b7 AMS 1 \u00b7 A1" and attrs["ams_location"] == SLOT_1
    assert "secret" not in str(coord.data)


async def test_cut_falls_back_then_resumes(hass: HomeAssistant, mock_api, feed, config_entry) -> None:
    with patch("custom_components.tigertag.coordinator.LISTEN_RETRY_MIN", 0.05):
        await _start(hass, config_entry)
        coord = config_entry.runtime_data
        feed.put_nowait([("inventory/BB", _spool("BB"))])
        await _wait(hass, lambda: coord.live)
        feed.put_nowait(aiohttp.ClientConnectionError("coupure"))
        await _wait(hass, lambda: not coord.live)
        await coord.async_refresh()
        assert coord.last_update_success and hass.states.get("sensor.tigertag_statistiques").attributes["live"] is False
        feed.put_nowait([("inventory/CC", _spool("CC"))])
        await _wait(hass, lambda: coord.live and "CC" in coord.data["inventory"])


async def test_live_waits_for_a_running_action(hass: HomeAssistant, mock_api, feed, config_entry) -> None:
    await _start(hass, config_entry)
    coord = config_entry.runtime_data
    async with coord.write_lock:
        feed.put_nowait([("inventory/BB", _spool("BB"))])
        await asyncio.sleep(0.05)
        assert "BB" not in coord.data["inventory"]
    await _wait(hass, lambda: "BB" in coord.data["inventory"])

"""Écoute en direct de TigerTag."""
from __future__ import annotations

import asyncio
import json
from unittest.mock import AsyncMock, MagicMock, patch

import aiohttp
import pytest
from aiohttp import web
from homeassistant.const import EVENT_HOMEASSISTANT_FINAL_WRITE
from homeassistant.core import HomeAssistant
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.tigertag import live
from custom_components.tigertag.api import TigerTagApiClientCommunicationError, TigerTagApiClientPermissionError

from .conftest import FIREBASE_UID, RACK_ID

ROOT = "projects/p/databases/(default)/documents/users/u"
WHITE = "04AABBCCDDEE11"
RED = "1D01FDF60D1080"
SLOT_1 = "sensor.p2s_ams_1_emplacement_1"
END = {"targetChange": {"targetChangeType": "NO_CHANGE", "readTime": "2026-12-23T00:00:00Z", "resumeToken": "T1"}}


def _current(*targets: int) -> dict:
    return {"targetChange": {"targetChangeType": "CURRENT", "targetIds": list(targets)}}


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
    reader = live.SnapshotReader(ROOT, live.Cursor(["inventory", "lists"]))
    def denied(target):
        return {"targetChange": {"targetChangeType": "REMOVE", "targetIds": [target], "cause": {"code": 7}}}
    assert reader.feed(_changed(_spool("AA"))) is None
    assert reader.feed(_current(2)) is None
    assert reader.feed(END) is None                       # « lists » n'a pas encore répondu
    snapshot = reader.feed(denied(4))
    assert [path for path, _ in snapshot.changes] == ["inventory/AA"] and snapshot.full == ["inventory"]
    with pytest.raises(TigerTagApiClientPermissionError):
        reader.feed(denied(2))


def test_documents_and_collections_are_targeted() -> None:
    base = ROOT.partition("/users/")[0]
    assert live._target(ROOT, "")["documents"]["documents"] == [ROOT]
    assert live._target(ROOT, "stats/current")["documents"]["documents"] == [f"{ROOT}/stats/current"]
    assert live._target(ROOT, "/userProfiles/u")["documents"]["documents"] == [f"{base}/userProfiles/u"]
    query = live._target(ROOT, "printers/bambulab/devices")["query"]
    assert query["parent"] == f"{ROOT}/printers/bambulab"
    reader = live.SnapshotReader(ROOT, live.Cursor())
    assert [reader._path(p) for p in (ROOT, f"{ROOT}/stats/current", f"{base}/userProfiles/u")] == [
        "", "stats/current", "/userProfiles/u"]


def test_missed_delete_forces_one_full_read() -> None:
    cursor = live.Cursor(["inventory"], "T", {"inventory/AA", "inventory/BB"})
    reader = live.SnapshotReader(ROOT, cursor)
    reader.feed({"filter": {"targetId": 2, "count": 2}})
    reader.feed({"documentDelete": {"document": f"{ROOT}/inventory/AA"}})
    reader.feed({"filter": {"targetId": 2, "count": 1}})
    with pytest.raises(live._Resync):
        reader.feed({"filter": {"targetId": 2}})          # 0 n'est pas transmis
    # Une session complète ne redemande pas une lecture complète : pas de boucle
    live.SnapshotReader(ROOT, live.Cursor(["inventory"])).feed({"filter": {"targetId": 2, "count": 9}})


def test_lost_resume_point_is_forgotten() -> None:
    cursor = live.Cursor(["inventory"], "T")
    with pytest.raises(TigerTagApiClientCommunicationError):
        live.SnapshotReader(ROOT, cursor).feed(
            {"targetChange": {"targetChangeType": "REMOVE", "targetIds": [2], "cause": {"code": 3}}})
    assert cursor.token == ""


async def test_stream_resumes_after_each_response(socket_enabled) -> None:
    """Le serveur clôt la réponse : la suivante reprend après la dernière trame, sans rouvrir."""
    asked: list[dict] = []
    tokens: list[list] = []

    async def opened(request: web.Request) -> web.Response:
        form = await request.post()
        tokens.append([json.loads(form[f"req{i}___data__"])["addTarget"].get("resumeToken") for i in (0, 1)])
        assert "Bearer tok" in form["headers"] and form["count"] == "2"
        parents = [json.loads(form[f"req{i}___data__"])["addTarget"]["query"]["parent"] for i in (0, 1)]
        assert parents == [ROOT, f"{ROOT}/printers/bambulab"]
        return web.Response(body=_open_frame(), headers={"X-HTTP-Session-Id": "G1"})

    async def poll(request: web.Request) -> web.Response:
        asked.append(dict(request.query))
        if len(asked) == 1:
            return web.Response(body=_frame((1, _changed(_spool("AA"))), (2, _current(2, 4)), (3, END)))
        if len(asked) == 2:
            gone = {"documentDelete": {"document": f"{ROOT}/inventory/AA", "removedTargetIds": [2]}}
            return web.Response(body=_frame((4, gone), (5, END), (6, "close")))
        # Session suivante : rien n'a changé
        return web.Response(body=_frame((1, END), (2, _current(2, 4)), (3, END), (4, "close")))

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
            client = AsyncMock(id_token="tok", token_seconds_left=3600)
            client.listen_context = lambda: (session, "projects/p/databases/(default)", ROOT)
            with patch.object(live, "FIRESTORE_LISTEN_URL", f"http://127.0.0.1:{port}/"):
                cursor, targets = live.Cursor(), ["inventory", "printers/bambulab/devices"]
                got = [c async for c in live.stream(client, targets, cursor)]
                again = [c async for c in live.stream(client, targets, cursor)]
    finally:
        await runner.cleanup()
    assert [[(path, doc is None) for path, doc in batch.changes] for batch in got] == [
        [("inventory/AA", False)], [("inventory/AA", True)]]
    assert [(q["AID"], q["SID"], q["gsessionid"]) for q in asked[:2]] == [("0", "SID1", "G1"), ("3", "SID1", "G1")]
    assert [batch.full for batch in got] == [targets, []]
    assert again == [live.Snapshot([], [])]               # le direct est rétabli, sans rien relire
    assert tokens == [[None, None], ["T1", "T1"]]


def _open_frame() -> bytes:
    text = '[[0,["c","SID1","",8,14,30000]]]'
    return f"{len(text)}\n{text}".encode()


@pytest.fixture
def feed(mock_api):
    """Écoute pilotée par le test : un lot de changements, ou une exception (coupure)."""
    queue: asyncio.Queue = asyncio.Queue()

    async def stream(_client, targets, cursor):
        queue.resumed_from = cursor.token
        cursor.targets = targets
        while True:
            item = await queue.get()
            if isinstance(item, Exception):
                raise item
            cursor.token = "T1"
            yield item if isinstance(item, live.Snapshot) else live.Snapshot(item)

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


async def test_nothing_is_read_again_while_live(hass: HomeAssistant, mock_api, feed, config_entry) -> None:
    await _start(hass, config_entry)
    coord = config_entry.runtime_data
    names = ("inventory", "racks", "printers", "account")
    def reads():
        return [mock_api[n].call_count for n in names]
    before = reads()
    feed.put_nowait([("inventory/BB", _spool("BB"))])
    await _wait(hass, lambda: coord.live)
    await coord.async_refresh()
    assert coord.last_update_success and "BB" in coord.data["inventory"] and reads() == before

    await hass.services.async_call("tigertag", "refresh", {}, blocking=True)   # bouton : relecture voulue
    await coord.async_refresh()
    assert mock_api["inventory"].call_count > before[0]


async def test_full_state_replaces_what_was_known(hass: HomeAssistant, mock_api, feed, config_entry) -> None:
    """Bobine supprimée pendant une coupure : elle disparaît à la reprise complète."""
    await _start(hass, config_entry)
    coord = config_entry.runtime_data
    assert WHITE in coord.data["inventory"]
    feed.put_nowait(live.Snapshot([(f"inventory/{RED}", _spool(RED))], ["inventory"]))
    await _wait(hass, lambda: coord.live)
    assert set(coord.data["inventory"]) == {RED}
    assert RACK_ID in coord.data["racks"] and coord.data["printers"]     # non retransmis : gardés


async def test_account_data_arrives_live(hass: HomeAssistant, mock_api, feed, config_entry) -> None:
    entry = MockConfigEntry(domain="tigertag", version=3, unique_id=FIREBASE_UID,
                            data=dict(config_entry.data), options={"enable_social": True})
    events = []
    hass.bus.async_listen("tigertag_friend_request", events.append)
    await _start(hass, entry)
    coord = entry.runtime_data
    assert {"", "quests/daily", f"/userProfiles/{FIREBASE_UID}", "friendRequests"} <= set(coord._live_targets())
    assert not any("scales" in t for t in coord._live_targets())

    def doc(path: str, **fields) -> tuple:
        return path, {"name": f"{ROOT}/{path}", "fields": {
            k: {"integerValue": str(v)} if isinstance(v, int) else v if isinstance(v, dict) else {"stringValue": v}
            for k, v in fields.items()}}

    enrich = "custom_components.tigertag.api.TigerTagApiClient.enrich_account"
    with patch(enrich, new=AsyncMock()) as enriched:
        feed.put_nowait([
            doc("", tigerTagCount=43, privateKey="secret"),
            doc("friendRequests/r1", displayName="Zoe"),
            doc("products/k2", favorite={"booleanValue": True}),
            doc("stats/current", valueHt=99, dirty="x"),
            doc(f"/userProfiles/{FIREBASE_UID}", tigerSquad={"mapValue": {"fields": {"tier": {"stringValue": "silver"}}}}),
            ("friends/f", None),
        ])
        await _wait(hass, lambda: coord.live)
    assert enriched.await_count == 1
    def state(key):
        return hass.states.get(f"sensor.tigertag_{key}").state
    assert (state("puces"), state("demandes_ami"), state("favoris"), state("amis"), state("tigersquad")) == (
        "43", "1", "1", "0", "Argent")
    assert set(coord.data["products"]) == {"k1", "k2"} and coord.data["stats"] == {"valueHt": 99}
    assert [e.data["name"] for e in events] == ["Zoe"] and "secret" not in str(coord.data)


def _reads(mock_api) -> list[int]:
    return [mock_api[n].call_count for n in ("inventory", "racks", "printers", "account")]


async def test_restart_reads_nothing_again(hass: HomeAssistant, mock_api, feed, config_entry) -> None:
    await _start(hass, config_entry)
    feed.put_nowait([("inventory/BB", _spool("BB"))])
    await _wait(hass, lambda: config_entry.runtime_data.live)
    before = _reads(mock_api)
    for _ in range(10):
        assert await hass.config_entries.async_reload(config_entry.entry_id)
        await hass.async_block_till_done()
    coord = config_entry.runtime_data
    assert _reads(mock_api) == before and feed.resumed_from == "T1"
    assert hass.states.get("sensor.tigertag_bb").state == "500.0" and RACK_ID in coord.data["racks"]
    assert hass.states.get("sensor.tigertag_panier").state == "1"

    # Le direct ne revient pas : la lecture périodique reprend
    await coord.async_refresh()
    assert _reads(mock_api)[0] == before[0] + 1


async def test_shutdown_saves_the_latest_state(hass: HomeAssistant, mock_api, feed, config_entry, hass_storage) -> None:
    await _start(hass, config_entry)
    coord = config_entry.runtime_data
    feed.put_nowait([("inventory/BB", _spool("BB"))])
    await _wait(hass, lambda: coord.live)
    feed.put_nowait([("inventory/CC", _spool("CC"))])
    await _wait(hass, lambda: "CC" in coord.data["inventory"])
    assert "tigertag_snapshot.json" not in hass_storage     # pas d'écriture à chaque changement
    hass.bus.async_fire(EVENT_HOMEASSISTANT_FINAL_WRITE)
    await hass.async_block_till_done()
    saved = hass_storage["tigertag_snapshot.json"]["data"]
    assert {"BB", "CC"} <= set(saved["data"]["inventory"]) and saved["token"] == "T1"
    assert "id-token" not in str(saved) and "refresh-token" not in str(saved)


@pytest.mark.parametrize("change", [
    {"uid": "autre"}, {"version": "0"}, {"token": ""}, {"targets": ["inventory"]}, {"data": {}}, {"known": None},
])
async def test_unusable_copy_is_read_again(
    hass: HomeAssistant, mock_api, feed, config_entry, hass_storage, change,
) -> None:
    await _start(hass, config_entry)
    feed.put_nowait([("inventory/BB", _spool("BB"))])
    await _wait(hass, lambda: config_entry.runtime_data.live)
    assert await hass.config_entries.async_unload(config_entry.entry_id)
    hass_storage["tigertag_snapshot.json"]["data"].update(change)
    before = _reads(mock_api)
    assert await hass.config_entries.async_setup(config_entry.entry_id)
    await hass.async_block_till_done()
    assert _reads(mock_api)[0] == before[0] + 1 and feed.resumed_from == ""
    assert "BB" not in config_entry.runtime_data.data["inventory"]


async def test_session_ends_before_the_token() -> None:
    """Jeton presque expiré : la session se ferme sans rien demander, la suivante en prendra un neuf."""
    response = AsyncMock(status=200, headers={})
    response.read.return_value = _open_frame()
    session = MagicMock()
    session.post.return_value.__aenter__.return_value = response
    client = AsyncMock(id_token="tok", token_seconds_left=live._TOKEN_MARGIN_S)
    client.listen_context = lambda: (session, "db", ROOT)
    assert [s async for s in live.stream(client, ["inventory"], live.Cursor())] == []
    session.get.assert_not_called()

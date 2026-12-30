"""
Écoute en direct de Firestore : le serveur envoie les documents modifiés, comme à Tiger Studio.

Même canal que le SDK web officiel (WebChannel) : une session ouverte par POST, puis des
réponses HTTP longues où arrivent des trames `<longueur>\\n<JSON>`. Les documents y ont le
format de l'API REST, donc les mêmes fonctions de lecture servent.
"""
from __future__ import annotations

import asyncio
import codecs
import json
from collections.abc import AsyncIterator, Callable
from dataclasses import dataclass, field
from typing import TYPE_CHECKING, Any, NamedTuple

import aiohttp

from .api import TigerTagApiClientCommunicationError, TigerTagApiClientPermissionError
from .const import FIRESTORE_LISTEN_URL

if TYPE_CHECKING:
    from .api import TigerTagApiClient

_TOKEN_MARGIN_S = 90   # la session se ferme avant l'expiration de l'idToken (1 h)
_SILENCE_S = 90        # le serveur envoie un « noop » environ toutes les 30 s

# (chemin relatif à l'utilisateur, document REST ou None s'il a disparu)
Change = tuple[str, dict[str, Any] | None]


class FrameReader:
    """Découpe le flux en trames ; la longueur est en unités UTF-16, comme en JavaScript."""

    def __init__(self) -> None:
        self._utf8 = codecs.getincrementaldecoder("utf-8")()
        self._buffer = b""

    def feed(self, chunk: bytes) -> list[list[Any]]:
        self._buffer += self._utf8.decode(chunk).encode("utf-16-le")
        frames: list[list[Any]] = []
        while (end := self._buffer.find(b"\n\x00")) >= 0:
            size = int(self._buffer[:end].decode("utf-16-le")) * 2
            start = end + 2
            if len(self._buffer) < start + size:
                break
            frames += json.loads(self._buffer[start:start + size].decode("utf-16-le"))
            self._buffer = self._buffer[start + size:]
        return frames


class Snapshot(NamedTuple):
    """Changements cohérents ; les chemins de `full` arrivent en entier et remplacent ce qui était connu."""

    changes: list[Change]
    full: list[str] = []

    def collection(
        self, path: str, old: dict[str, Any] | None, parse: Callable[[dict[str, Any]], Any],
    ) -> dict[str, Any] | None:
        """Collection `{id: élément}` à jour, ou None si rien n'y a changé."""
        found = [(p.rpartition("/")[2], doc) for p, doc in self.changes if p.rpartition("/")[0] == path]
        if not found and path not in self.full:
            return None
        items = {} if path in self.full else dict(old or {})
        for doc_id, doc in found:
            if doc:
                items[doc_id] = parse(doc)
            else:
                items.pop(doc_id, None)
        return items

    def document(self, path: str, parse: Callable[[dict[str, Any]], Any]) -> Any:
        """Document à jour ({} s'il n'existe pas), ou None si rien n'a changé."""
        if path not in self.full and path not in dict(self.changes):
            return None
        return parse(dict(self.changes).get(path) or {})


@dataclass
class Cursor:
    """Point de reprise : d'une session à l'autre, seuls les changements sont retransmis."""

    targets: list[str] = field(default_factory=list)
    token: str = ""
    docs: set[str] = field(default_factory=set)   # documents existants, pour repérer une suppression manquée


class _Resync(Exception):
    """La reprise n'est plus fiable : tout relire une fois."""


class SnapshotReader:
    """Regroupe les changements jusqu'à la borne qui rend l'ensemble cohérent."""

    def __init__(self, root: str, cursor: Cursor) -> None:
        self._root = root
        self._cursor = cursor
        self._active = {2 * (i + 1): path for i, path in enumerate(cursor.targets)}
        self._waiting = set(self._active)   # éléments pas encore à jour
        self._resumed = bool(cursor.token)
        self._full = not self._resumed
        self._held = False                  # borne reçue avant que tout soit à jour
        self._token = cursor.token
        self._pending: dict[str, dict[str, Any] | None] = {}

    def feed(self, message: dict[str, Any]) -> Snapshot | None:
        """Changements à appliquer, ou None si l'ensemble est encore incomplet."""
        if change := message.get("documentChange"):
            doc = change["document"]
            self._pending[self._path(doc["name"])] = None if change.get("removedTargetIds") else doc
        elif gone := message.get("documentDelete") or message.get("documentRemove"):
            self._pending[self._path(gone["document"])] = None
        elif found := message.get("filter"):
            self._check_count(self._active.get(found.get("targetId")), found.get("count", 0))
        elif target := message.get("targetChange"):
            return self._target_change(target)
        return None

    def commit(self, snapshot: Snapshot) -> None:
        """À appeler une fois les changements appliqués : la reprise partira d'ici."""
        if snapshot.full:
            self._cursor.docs = set()
        for path, doc in snapshot.changes:
            (self._cursor.docs.add if doc else self._cursor.docs.discard)(path)
        self._cursor.token = self._token

    def _target_change(self, target: dict[str, Any]) -> Snapshot | None:
        kind, ids = target.get("targetChangeType"), target.get("targetIds") or []
        if kind == "REMOVE":
            self._removed(ids, target.get("cause") or {})
        elif kind == "RESET" and self._resumed:
            raise _Resync
        elif kind == "CURRENT":
            self._waiting.difference_update(ids or self._active)
        if target.get("readTime") and not ids:
            self._held = True
            self._token = target.get("resumeToken") or self._token
        if not self._held or self._waiting:
            return None
        snapshot = Snapshot(list(self._pending.items()), list(self._active.values()) if self._full else [])
        self._pending, self._held, self._full = {}, False, False
        return snapshot

    def _path(self, name: str) -> str:
        """Chemin relatif à l'utilisateur ; « / » en tête pour un document hors de son dossier."""
        if name == self._root:
            return ""
        if name.startswith(self._root + "/"):
            return name[len(self._root) + 1:]
        return name.removeprefix(self._root.partition("/users/")[0])

    def _check_count(self, path: str | None, count: int) -> None:
        """Le serveur annonce combien de documents existent : un écart trahit une suppression manquée."""
        # Seule une session reprise relit tout : une session complète ne peut pas boucler
        if path is None or not self._resumed:
            return
        gone = {p for p, doc in self._pending.items() if not doc}
        known = (self._cursor.docs | set(self._pending)) - gone
        if sum(path in (p, p.rpartition("/")[0]) for p in known) != count:
            raise _Resync

    def _removed(self, ids: list[int], cause: dict[str, Any]) -> None:
        if cause.get("code") != 7:   # 7 = accès refusé : seul cet élément est perdu
            self._cursor.token = ""
            raise TigerTagApiClientCommunicationError(f"Écoute interrompue (code {cause.get('code')})")
        lost = {self._active.pop(i, "") for i in ids}
        self._waiting.difference_update(ids)
        if not self._active or lost & {"inventory", "racks"}:
            raise TigerTagApiClientPermissionError("Écoute refusée par TigerTag")


def _target(root: str, path: str) -> dict[str, Any]:
    """Cible d'écoute : un document (nombre pair de segments) ou une collection."""
    name = root.partition("/users/")[0] + path if path.startswith("/") else f"{root}/{path}".rstrip("/")
    if len([part for part in path.split("/") if part]) % 2 == 0:
        return {"documents": {"documents": [name]}}
    parent, _, collection = name.rpartition("/")
    return {"query": {"parent": parent, "structuredQuery": {"from": [{"collectionId": collection}]}}}


async def stream(client: TigerTagApiClient, targets: list[str], cursor: Cursor) -> AsyncIterator[Snapshot]:
    """
    Émet l'état complet des collections et documents demandés, puis chaque lot de changements.
    Avec un point de reprise, le premier lot ne contient que ce qui a changé depuis.
    Se termine quand la session doit être rouverte.
    """
    if cursor.targets != targets:
        cursor.targets, cursor.token = targets, ""
    await client.ensure_valid_token()
    session, database, root = client.listen_context()
    params = {"VER": "8", "database": database, "t": "1"}
    body = {
        "headers": f"Authorization:Bearer {client.id_token}\r\nContent-Type:text/plain\r\n",
        "count": str(len(targets)), "ofs": "0",
    }
    for i, path in enumerate(targets):
        target = {"targetId": 2 * (i + 1), **_target(root, path)}
        if cursor.token:
            target["resumeToken"] = cursor.token
        body[f"req{i}___data__"] = json.dumps({"database": database, "addTarget": target})

    reader, first = SnapshotReader(root, cursor), True
    timeout = aiohttp.ClientTimeout(total=None, sock_connect=20, sock_read=_SILENCE_S)
    deadline = asyncio.get_running_loop().time() + client.token_seconds_left - _TOKEN_MARGIN_S
    async with session.post(
        FIRESTORE_LISTEN_URL, data=body, timeout=timeout,
        params={**params, "RID": "1", "CVER": "22", "X-HTTP-Session-Id": "gsessionid"},
    ) as resp:
        if resp.status == 400:
            cursor.token = ""   # point de reprise peut-être refusé
        _check(resp)
        opened = FrameReader().feed(await resp.read())
        params["gsessionid"] = resp.headers.get("X-HTTP-Session-Id", "")
    if not opened or opened[0][1][0] != "c":
        raise TigerTagApiClientCommunicationError("Session d'écoute non ouverte")
    params |= {"SID": opened[0][1][1], "RID": "rpc", "CI": "0", "TYPE": "xmlhttp"}

    last = 0
    while asyncio.get_running_loop().time() < deadline:
        # Le serveur clôt régulièrement la réponse : on reprend après la dernière trame reçue
        async with session.get(
            FIRESTORE_LISTEN_URL, params={**params, "AID": str(last)}, timeout=timeout,
        ) as resp:
            _check(resp)
            frames = FrameReader()
            async for chunk in resp.content.iter_any():
                for last, payload in frames.feed(chunk):
                    for message in payload:
                        if message in ("close", "stop"):
                            return
                        if not isinstance(message, dict):
                            continue
                        try:
                            snapshot = reader.feed(message)
                        except _Resync:
                            cursor.token = ""
                            return
                        if snapshot is None:
                            continue
                        if first or snapshot.changes:
                            first = False
                            yield snapshot
                        reader.commit(snapshot)
                if asyncio.get_running_loop().time() >= deadline:
                    return


def _check(resp: aiohttp.ClientResponse) -> None:
    if resp.status != 200:
        raise TigerTagApiClientCommunicationError(f"Écoute TigerTag : HTTP {resp.status}")

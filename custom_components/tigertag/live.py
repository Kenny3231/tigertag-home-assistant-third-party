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
from collections.abc import AsyncIterator
from typing import TYPE_CHECKING, Any

import aiohttp

from .api import TigerTagApiClientCommunicationError, TigerTagApiClientPermissionError
from .const import FIRESTORE_LISTEN_URL

if TYPE_CHECKING:
    from .api import TigerTagApiClient

_SESSION_S = 50 * 60   # l'idToken expire après 1 h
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


class SnapshotReader:
    """Regroupe les changements jusqu'à la borne qui rend l'ensemble cohérent."""

    def __init__(self, root: str, targets: int) -> None:
        self._root = root
        self._targets = targets
        self._pending: dict[str, dict[str, Any] | None] = {}

    def feed(self, message: dict[str, Any]) -> list[Change] | None:
        """Changements à appliquer, ou None si l'ensemble est encore incomplet."""
        if change := message.get("documentChange"):
            doc = change["document"]
            self._pending[self._path(doc["name"])] = None if change.get("removedTargetIds") else doc
        elif gone := message.get("documentDelete") or message.get("documentRemove"):
            self._pending[self._path(gone["document"])] = None
        elif target := message.get("targetChange"):
            if target.get("targetChangeType") == "REMOVE":
                self._removed(target.get("cause") or {})
            elif target.get("readTime") and not target.get("targetIds"):
                changes, self._pending = list(self._pending.items()), {}
                return changes
        return None

    def _path(self, name: str) -> str:
        return name.removeprefix(self._root + "/")

    def _removed(self, cause: dict[str, Any]) -> None:
        if cause.get("code") != 7:   # 7 = accès refusé : seule cette collection est perdue
            raise TigerTagApiClientCommunicationError(f"Écoute interrompue (code {cause.get('code')})")
        self._targets -= 1
        if not self._targets:
            raise TigerTagApiClientPermissionError("Écoute refusée par TigerTag")


async def stream(client: TigerTagApiClient, collections: list[str]) -> AsyncIterator[list[Change]]:
    """
    Émet l'état complet des collections, puis chaque lot de documents modifiés.
    Se termine quand la session doit être rouverte.
    """
    await client.ensure_valid_token()
    session, database, root = client.listen_context()
    params = {"VER": "8", "database": database, "t": "1"}
    body = {
        "headers": f"Authorization:Bearer {client.id_token}\r\nContent-Type:text/plain\r\n",
        "count": str(len(collections)), "ofs": "0",
    }
    for i, path in enumerate(collections):
        parent, _, name = f"{root}/{path}".rpartition("/")
        body[f"req{i}___data__"] = json.dumps({"database": database, "addTarget": {
            "targetId": 2 * (i + 1),
            "query": {"parent": parent, "structuredQuery": {"from": [{"collectionId": name}]}},
        }})

    snapshot = SnapshotReader(root, len(collections))
    timeout = aiohttp.ClientTimeout(total=None, sock_connect=20, sock_read=_SILENCE_S)
    deadline = asyncio.get_running_loop().time() + _SESSION_S
    async with session.post(
        FIRESTORE_LISTEN_URL, data=body, timeout=timeout,
        params={**params, "RID": "1", "CVER": "22", "X-HTTP-Session-Id": "gsessionid"},
    ) as resp:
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
                        if isinstance(message, dict) and (changes := snapshot.feed(message)):
                            yield changes
                if asyncio.get_running_loop().time() >= deadline:
                    return


def _check(resp: aiohttp.ClientResponse) -> None:
    if resp.status != 200:
        raise TigerTagApiClientCommunicationError(f"Écoute TigerTag : HTTP {resp.status}")

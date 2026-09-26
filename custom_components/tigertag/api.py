"""Client Firebase REST asynchrone pour TigerTag.

Contrat de référence : github.com/TigerTag-Project/TigerTag_Firebase_Integration
- lectures de liste bornées (pageSize ≤ 200 inventaire, ≤ 50 racks) ;
- écritures atomiques (bobine + twin dans un même commit) ;
- `currentDocument.exists = true` : une écriture ne peut jamais créer de document ;
- `last_update` en ms Unix + `updated_at` horodaté par le serveur.
"""
from __future__ import annotations

import asyncio
import json
import logging
import socket
import time
from typing import Any

import aiohttp


from .const import (
    FIREBASE_AUTH_URL,
    FIREBASE_CONFIG_URL,
    FIREBASE_REFRESH_URL,
    FIRESTORE_BASE_URL,
    INVENTORY_PAGE_SIZE,
    RACKS_PAGE_SIZE,
    REFERENCES_BASE_URL,
)
from .helpers import is_valid_doc_id

_LOGGER = logging.getLogger(__name__)

_RETRY_STATUSES = (429, 500, 502, 503, 504)
_MAX_ATTEMPTS   = 3
_TIMEOUT_S      = 20

# Codes d'erreur Firebase Auth qui signifient « identifiants refusés »
# (renvoyés en HTTP 400 par identitytoolkit / securetoken).
_AUTH_ERROR_CODES = (
    "INVALID_PASSWORD", "EMAIL_NOT_FOUND", "INVALID_LOGIN_CREDENTIALS",
    "INVALID_EMAIL", "USER_DISABLED", "TOKEN_EXPIRED", "INVALID_REFRESH_TOKEN",
    "INVALID_GRANT_TYPE", "MISSING_REFRESH_TOKEN", "USER_NOT_FOUND",
    "TOO_MANY_ATTEMPTS_TRY_LATER",
)


# ── Exceptions ──────────────────────────────────────────────────────────────

class TigerTagApiClientError(Exception):
    """Exception de base pour les erreurs du client TigerTag."""


class TigerTagApiClientCommunicationError(TigerTagApiClientError):
    """Erreur réseau, timeout ou réponse serveur inattendue."""


class TigerTagApiClientAuthenticationError(TigerTagApiClientError):
    """Authentification Firebase refusée (identifiants / token invalides)."""


# ── Helpers Firestore ────────────────────────────────────────────────────────

def _fs_val(field: dict) -> Any:
    """Extrait la valeur typée d'un champ Firestore."""
    for ftype in ("stringValue", "integerValue", "doubleValue", "booleanValue"):
        if ftype in field:
            val = field[ftype]
            if ftype == "integerValue":
                try:
                    return int(val)
                except (TypeError, ValueError):
                    return val
            if ftype == "doubleValue":
                try:
                    return float(val)
                except (TypeError, ValueError):
                    return val
            return val

    if "nullValue" in field:
        return None
    if "mapValue" in field:
        return {k: _fs_val(v) for k, v in field["mapValue"].get("fields", {}).items()}
    if "arrayValue" in field:
        return [_fs_val(v) for v in field["arrayValue"].get("values", [])]
    if "timestampValue" in field:
        return field["timestampValue"]  # ISO string
    return None


def _parse_doc(doc: dict) -> dict[str, Any]:
    """Convertit un document Firestore REST en dict Python natif."""
    return {k: _fs_val(v) for k, v in doc.get("fields", {}).items()}


def _to_fs_int(value: int) -> dict:
    """Encode un entier au format Firestore REST (integerValue = string)."""
    return {"integerValue": str(int(value))}


def _fs_nullable_int(val: int | None) -> dict:
    return {"nullValue": None} if val is None else _to_fs_int(val)


def _now_ms() -> int:
    return int(time.time() * 1000)


def parse_inventory_doc(doc: dict) -> dict[str, Any] | None:
    """
    Normalise un document inventaire Firestore.

    - `_doc_id` : id Firestore réel (utilisé pour toutes les écritures) ;
    - `uid`     : UID majuscule (clé d'index) ;
    - rack      : objet imbriqué `rack.*` prioritaire, repli sur les anciens
                  champs plats `rack_id`/`level`/`position` uniquement si
                  l'objet `rack` est absent (recommandation officielle).
    Retourne None pour une bobine supprimée (soft delete).
    """
    fields = _parse_doc(doc)
    if fields.get("deleted") is True:
        return None

    doc_id = doc.get("name", "").rsplit("/", 1)[-1]
    if not is_valid_doc_id(doc_id):
        _LOGGER.warning("Document inventaire ignoré (id inattendu) : %r", doc_id)
        return None

    uid = str(fields.get("uid") or doc_id).upper()
    fields["uid"]     = uid
    fields["_doc_id"] = doc_id

    twin_raw = str(fields.get("twin_tag_uid") or "").upper()
    fields["twin_tag_uid"] = twin_raw if twin_raw and twin_raw != uid else None

    rack_obj = fields.get("rack")
    if isinstance(rack_obj, dict) and rack_obj.get("id"):
        rack_id, level, position = rack_obj.get("id"), rack_obj.get("level"), rack_obj.get("position")
    elif "rack" not in fields and fields.get("rack_id"):
        rack_id, level, position = fields.get("rack_id"), fields.get("level"), fields.get("position")
    else:
        rack_id = level = position = None

    fields["rack_id"]        = rack_id
    fields["spool_level"]    = _int_or_none(level) if rack_id else None
    fields["spool_position"] = _int_or_none(position) if rack_id else None
    return fields


def parse_rack_doc(doc: dict) -> dict[str, Any]:
    """Normalise un document rack (capacité + slots verrouillés)."""
    rack_id = doc.get("name", "").rsplit("/", 1)[-1]
    fields  = _parse_doc(doc)
    locked  = []
    for entry in fields.get("lockedSlots") or []:
        try:
            lvl, pos = str(entry).split(":", 1)
            locked.append([int(lvl), int(pos)])
        except (TypeError, ValueError):
            continue
    return {
        "id":             rack_id,
        "name":           str(fields.get("name") or rack_id),
        "subtitle":       fields.get("subtitle") or None,
        # Capacité du rack (≠ position d'une bobine)
        "level_count":    _int_or_none(fields.get("level")) or 0,
        "position_count": _int_or_none(fields.get("position")) or 0,
        "order":          _int_or_none(fields.get("order")) or 0,
        "locked_slots":   locked,
        "last_update":    fields.get("lastUpdate"),
        "created_at":     fields.get("createdAt"),
    }


def _int_or_none(val: Any) -> int | None:
    try:
        return int(val)
    except (TypeError, ValueError):
        return None


# ── Client ───────────────────────────────────────────────────────────────────

class TigerTagApiClient:
    """
    Client Firebase REST pour TigerTag.

    Le mot de passe n'est accepté que pour obtenir un refresh token (config flow
    / réauthentification). En fonctionnement normal, seul le refresh token est
    utilisé : il n'est jamais nécessaire de conserver le mot de passe.
    """

    def __init__(
        self,
        session: aiohttp.ClientSession,
        refresh_token: str = "",
        firebase_uid: str = "",
        id_token: str = "",
    ) -> None:
        self._session       = session
        self._refresh_token = refresh_token
        self._firebase_uid  = firebase_uid
        self._id_token      = id_token
        self._token_expires = 0.0
        self._project_id    = ""
        self._api_key       = ""
        self._token_lock    = asyncio.Lock()

    # ── Propriétés publiques ────────────────────────────────────────────────

    @property
    def firebase_uid(self) -> str:
        return self._firebase_uid

    @property
    def refresh_token(self) -> str:
        return self._refresh_token

    @property
    def id_token(self) -> str:
        return self._id_token

    def restore_tokens(self, refresh_token: str, id_token: str = "") -> None:
        """Restaure des tokens persistés (l'idToken sera renouvelé si expiré)."""
        if refresh_token:
            self._refresh_token = refresh_token
            self._id_token      = id_token
            self._token_expires = 0.0   # inconnu → refresh au premier appel

    # ── HTTP ────────────────────────────────────────────────────────────────

    async def _request(
        self,
        method: str,
        url: str,
        json_data: dict | None = None,
        *,
        auth: bool = True,
        params: dict[str, Any] | None = None,
        auth_endpoint: bool = False,
    ) -> Any:
        """
        Exécute une requête HTTP vers Firebase avec retry sur 429/5xx.

        Raises:
            TigerTagApiClientAuthenticationError : identifiants / token refusés
            TigerTagApiClientCommunicationError  : réseau, timeout, HTTP inattendu
        """
        headers = {"Content-Type": "application/json"}
        if auth and self._id_token:
            headers["Authorization"] = f"Bearer {self._id_token}"

        for attempt in range(1, _MAX_ATTEMPTS + 1):
            try:
                async with asyncio.timeout(_TIMEOUT_S):
                    async with self._session.request(
                        method, url, json=json_data, headers=headers, params=params,
                    ) as resp:
                        status = resp.status
                        body   = await resp.text()
            except asyncio.TimeoutError as exc:
                if attempt < _MAX_ATTEMPTS:
                    await asyncio.sleep(attempt * 2)
                    continue
                raise TigerTagApiClientCommunicationError("Timeout Firebase") from exc
            except (aiohttp.ClientError, socket.gaierror) as exc:
                if attempt < _MAX_ATTEMPTS:
                    await asyncio.sleep(attempt * 2)
                    continue
                raise TigerTagApiClientCommunicationError(f"Erreur réseau : {exc}") from exc

            if status in _RETRY_STATUSES and attempt < _MAX_ATTEMPTS:
                _LOGGER.debug("HTTP %s sur %s — nouvel essai %d", status, _redact_url(url), attempt)
                await asyncio.sleep(min(2 ** attempt, 10))
                continue

            if status in (401, 403):
                raise TigerTagApiClientAuthenticationError(
                    f"Accès Firebase refusé (HTTP {status})"
                )
            if status == 400 and auth_endpoint and any(c in body for c in _AUTH_ERROR_CODES):
                raise TigerTagApiClientAuthenticationError(_firebase_error_code(body))
            if status == 404:
                return None
            if status >= 400:
                raise TigerTagApiClientCommunicationError(
                    f"HTTP {status} sur {_redact_url(url)} : {_firebase_error_code(body)}"
                )
            if not body:
                return {}
            try:
                return json.loads(body)
            except ValueError:
                return body

        raise TigerTagApiClientCommunicationError("Nombre d'essais dépassé")  # pragma: no cover

    # ── Firebase config ─────────────────────────────────────────────────────

    async def _ensure_config(self) -> None:
        """Récupère la config Firebase publique (projectId, apiKey) si absente."""
        if self._project_id and self._api_key:
            return
        data = await self._request("GET", FIREBASE_CONFIG_URL, auth=False)
        if not isinstance(data, dict) or not data.get("projectId") or not data.get("apiKey"):
            raise TigerTagApiClientCommunicationError(
                "Impossible de charger la config Firebase publique TigerTag"
            )
        self._project_id = data["projectId"]
        self._api_key    = data["apiKey"]

    # ── Authentification ────────────────────────────────────────────────────

    async def authenticate(self, email: str, password: str) -> None:
        """
        Échange email/mot de passe contre un refresh token.
        Le mot de passe n'est ni stocké ni journalisé.
        """
        await self._ensure_config()
        data = await self._request(
            "POST",
            FIREBASE_AUTH_URL,
            {"email": email, "password": password, "returnSecureToken": True},
            auth=False,
            params={"key": self._api_key},
            auth_endpoint=True,
        )
        if not isinstance(data, dict) or "idToken" not in data:
            raise TigerTagApiClientAuthenticationError("Réponse d'authentification invalide")

        self._id_token      = data["idToken"]
        self._refresh_token = data["refreshToken"]
        self._firebase_uid  = data["localId"]
        self._token_expires = time.time() + int(data.get("expiresIn", 3600))
        _LOGGER.info("Authentifié Firebase (uid=%s)", self._firebase_uid)

    async def refresh_id_token(self) -> None:
        """Renouvelle l'idToken via le refreshToken (valide 1 h)."""
        if not self._refresh_token:
            raise TigerTagApiClientAuthenticationError("Aucun refresh token disponible")
        await self._ensure_config()
        data = await self._request(
            "POST",
            FIREBASE_REFRESH_URL,
            {"grant_type": "refresh_token", "refresh_token": self._refresh_token},
            auth=False,
            params={"key": self._api_key},
            auth_endpoint=True,
        )
        if not isinstance(data, dict) or "id_token" not in data:
            raise TigerTagApiClientAuthenticationError("Refresh token invalide — reconnexion requise")

        self._id_token      = data["id_token"]
        self._refresh_token = data.get("refresh_token") or self._refresh_token
        self._token_expires = time.time() + int(data.get("expires_in", 3600))
        uid = data.get("user_id")
        if uid:
            if self._firebase_uid and uid != self._firebase_uid:
                raise TigerTagApiClientAuthenticationError(
                    "Le token appartient à un autre compte TigerTag"
                )
            self._firebase_uid = uid
        _LOGGER.debug("Token Firebase rafraîchi (uid=%s)", self._firebase_uid)

    async def ensure_valid_token(self) -> None:
        """Garantit un idToken valide (marge de 5 min) avant tout appel Firestore."""
        async with self._token_lock:
            if self._id_token and time.time() < self._token_expires - 300:
                return
            await self.refresh_id_token()

    # ── Firestore helpers ───────────────────────────────────────────────────

    def _db_root(self) -> str:
        return f"projects/{self._project_id}/databases/(default)/documents"

    def _user_path(self, *parts: str) -> str:
        for part in parts:
            if not is_valid_doc_id(part):
                raise ValueError(f"Identifiant Firestore invalide : {part!r}")
        if not is_valid_doc_id(self._firebase_uid):
            raise TigerTagApiClientAuthenticationError("UID Firebase inconnu")
        return "/".join(("users", self._firebase_uid, *parts))

    async def _list_documents(self, collection: str, page_size: int) -> list[dict]:
        """Liste paginée et bornée d'une sous-collection utilisateur."""
        await self.ensure_valid_token()
        url  = f"{FIRESTORE_BASE_URL}/{self._db_root()}/{self._user_path(collection)}"
        docs: list[dict] = []
        page_token: str | None = None
        for _ in range(100):   # garde-fou : 100 pages × 200 = 20 000 documents
            params: dict[str, Any] = {"pageSize": page_size}
            if page_token:
                params["pageToken"] = page_token
            data = await self._request("GET", url, params=params)
            if not isinstance(data, dict):
                break
            docs.extend(data.get("documents", []))
            page_token = data.get("nextPageToken")
            if not page_token:
                break
        return docs

    def _update_write(self, doc_path: str, fields: dict[str, Any]) -> dict[str, Any]:
        """Écriture partielle d'un document existant (jamais de création)."""
        return {
            "update": {"name": f"{self._db_root()}/{doc_path}", "fields": fields},
            "updateMask": {"fieldPaths": list(fields)},
            "currentDocument": {"exists": True},
            "updateTransforms": [
                {"fieldPath": "updated_at", "setToServerValue": "REQUEST_TIME"},
            ],
        }

    async def _commit(self, writes: list[dict[str, Any]]) -> None:
        """Applique plusieurs écritures de façon atomique."""
        if not writes:
            return
        await self.ensure_valid_token()
        url = f"{FIRESTORE_BASE_URL}/{self._db_root()}:commit"
        await self._request("POST", url, {"writes": writes})

    def _inventory_write(self, doc_id: str, fields: dict[str, Any]) -> dict[str, Any]:
        fields = {**fields, "last_update": _to_fs_int(_now_ms())}
        return self._update_write(self._user_path("inventory", doc_id), fields)

    # ── Inventaire ──────────────────────────────────────────────────────────

    async def get_inventory(self) -> dict[str, dict[str, Any]]:
        """
        Inventaire actif, indexé par UID majuscule.
        Les bobines supprimées (soft delete) sont exclues.
        """
        inventory: dict[str, dict[str, Any]] = {}
        for doc in await self._list_documents("inventory", INVENTORY_PAGE_SIZE):
            spool = parse_inventory_doc(doc)
            if spool:
                inventory[spool["uid"]] = spool
        _LOGGER.debug("%d bobine(s) active(s) chargée(s)", len(inventory))
        return inventory

    async def get_racks(self) -> dict[str, dict[str, Any]]:
        """Racks de stockage : {rack_id: {...}}."""
        racks = {
            rack["id"]: rack
            for rack in (parse_rack_doc(d) for d in await self._list_documents("racks", RACKS_PAGE_SIZE))
            if is_valid_doc_id(rack["id"])
        }
        _LOGGER.debug("%d rack(s) chargé(s)", len(racks))
        return racks

    # ── Écritures ───────────────────────────────────────────────────────────

    @staticmethod
    def _rack_fields(rack_id: str | None, level: int | None, position: int | None) -> dict[str, Any]:
        """Objet imbriqué `rack` + `rack_id` plat (compatibilité anciennes apps)."""
        if rack_id is None:
            return {"rack": {"nullValue": None}, "rack_id": {"nullValue": None}}
        if not is_valid_doc_id(rack_id):
            raise ValueError(f"rack_id invalide : {rack_id!r}")
        return {
            "rack": {"mapValue": {"fields": {
                "id":       {"stringValue": rack_id},
                "level":    _fs_nullable_int(level),
                "position": _fs_nullable_int(position),
            }}},
            "rack_id": {"stringValue": rack_id},
        }

    async def set_rack_assignments(
        self,
        assignments: list[tuple[str, str | None, int | None, int | None]],
    ) -> None:
        """
        Applique plusieurs affectations (doc_id, rack_id|None, level, position)
        dans un seul commit : libération de l'occupant + placement + twins
        réussissent ou échouent ensemble.
        """
        await self._commit([
            self._inventory_write(doc_id, self._rack_fields(rack_id, level, position))
            for doc_id, rack_id, level, position in assignments
        ])

    async def set_racks(
        self,
        doc_ids: list[str],
        rack_id: str | None,
        level: int | None = None,
        position: int | None = None,
    ) -> None:
        """Place (ou retire) une ou plusieurs bobines au même endroit, atomiquement."""
        await self.set_rack_assignments([(d, rack_id, level, position) for d in doc_ids])

    async def set_weight(self, doc_ids: list[str], weight: int) -> None:
        """Poids net disponible (g) — bobine + twin dans le même commit."""
        fields = {"weight_available": _to_fs_int(max(0, int(weight)))}
        await self._commit([self._inventory_write(d, fields) for d in doc_ids])

    async def set_container_weight(self, doc_ids: list[str], tare_g: int) -> None:
        """Tare (poids du support vide, g) — bobine + twin dans le même commit."""
        fields = {"container_weight": _to_fs_int(max(0, int(tare_g)))}
        await self._commit([self._inventory_write(d, fields) for d in doc_ids])

    # ── Références ──────────────────────────────────────────────────────────

    async def get_references(self) -> dict[str, Any]:
        """
        Tables de référence (marques, matières…) depuis api.tigertag.io.
        Mises en cache 24 h par TigerTagStorage.
        """
        endpoints = {
            "version":      f"{REFERENCES_BASE_URL}/version/get/all",
            "material":     f"{REFERENCES_BASE_URL}/material/filament/get/all",
            "aspect":       f"{REFERENCES_BASE_URL}/aspect/get/all",
            "type":         f"{REFERENCES_BASE_URL}/type/get/all",
            "diameter":     f"{REFERENCES_BASE_URL}/diameter/filament/get/all",
            "brand":        f"{REFERENCES_BASE_URL}/brand/get/all",
            "measure_unit": f"{REFERENCES_BASE_URL}/measure_unit/get/all",
        }
        references: dict[str, Any] = {}
        for key, url in endpoints.items():
            try:
                references[key] = await self._request("GET", url, auth=False)
            except TigerTagApiClientError as err:
                _LOGGER.warning("Référence '%s' non récupérée : %s", key, err)
                references[key] = None
        return references


def _firebase_error_code(body: str) -> str:
    """Extrait le code d'erreur Firebase d'une réponse (sans renvoyer le corps complet)."""
    try:
        err = json.loads(body).get("error", {})
        if isinstance(err, dict):
            return str(err.get("message") or err.get("status") or "erreur")[:120]
        return str(err)[:120]
    except (ValueError, AttributeError):
        return "réponse invalide"


def _redact_url(url: str) -> str:
    """URL sans query string (la clé API et les tokens n'apparaissent pas dans les logs)."""
    return url.split("?", 1)[0]

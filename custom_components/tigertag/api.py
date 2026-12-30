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
import re
import socket
import time
from collections.abc import Iterable
from functools import partial
from typing import Any

import aiohttp


from .const import (
    FIREBASE_AUTH_URL,
    FIREBASE_CONFIG_URL,
    FIREBASE_REFRESH_URL,
    FIRESTORE_BASE_URL,
    CONTAINERS_URL,
    INVENTORY_PAGE_SIZE,
    PRINTER_BRANDS,
    RACKS_PAGE_SIZE,
    TROPHY_CARDS_URL,
    TROPHY_CATALOG_URL,
    REFERENCES_BASE_URL,
)
from .helpers import hex_color, is_valid_doc_id, printer_links

_LOGGER = logging.getLogger(__name__)

_RETRY_STATUSES = (429, 500, 502, 503, 504)
_MAX_ATTEMPTS   = 3
_TIMEOUT_S      = 20
PRINTER_FIELDS  = ("printerName", "serialNumber", "units")

# Champs gardés, en lecture comme en direct : écarte e-mail, nom réel, clés d'accès et secrets
PRODUCT_FIELDS = ("label", "minStockSpools", "onOrder", "orderQty", "savedForLater", "liked", "favorite", "buyUrl")
STATS_FIELDS   = ("valueHt", "currency", "materialsPriced", "materialsUnpriced")
PROFILE_FIELDS = ("xpPoints", "tigerTagCount", "certifiedPlusCount", "supporter")
SQUAD_FIELDS   = ("tigerSquad", "displayName", "photoURL", "color", "colorStyle")
# partie du compte → (sous-collection, champs)
ACCOUNT_LISTS: dict[str, tuple[str, tuple[str, ...]]] = {
    "lists":         ("lists", ("name", "emoji", "itemKeys", "itemQty")),
    "trophies":      ("trophies", ("earnedAt",)),
    "friends":       ("friends", ("displayName", "color", "addedAt")),
    "requests":      ("friendRequests", ("displayName", "requestedAt")),
    "notifications": ("notifications", ("type", "fromName", "createdAt", "read")),
}
_PUBLIC_PROFILE_S = 86400   # photo et pseudo d'un ami : relus une fois par jour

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


class TigerTagApiClientPermissionError(TigerTagApiClientError):
    """Accès refusé par les Security Rules Firestore (HTTP 403)."""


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


def parse_doc(doc: dict) -> dict[str, Any]:
    """Convertit un document Firestore REST en dict Python natif."""
    return {k: _fs_val(v) for k, v in doc.get("fields", {}).items()}


def parse_fields(doc: dict, fields: tuple[str, ...]) -> dict[str, Any]:
    """Document Firestore réduit aux champs utiles."""
    return {k: v for k, v in parse_doc(doc).items() if k in fields}


def parse_item(doc: dict, fields: tuple[str, ...]) -> dict[str, Any]:
    return {**parse_fields(doc, fields), "id": doc.get("name", "").rsplit("/", 1)[-1]}


def parse_squad_doc(doc: dict) -> dict[str, Any]:
    """Niveau TigerSquad + avatar/pseudo d'un profil public."""
    parsed = parse_doc(doc)
    return {**(parsed.get("tigerSquad") or {}),
            **{k: parsed[k] for k in SQUAD_FIELDS[1:] if parsed.get(k) is not None}}


def _to_fs_int(value: int) -> dict:
    """Encode un entier au format Firestore REST (integerValue = string)."""
    return {"integerValue": str(int(value))}


def _to_fs_val(val: Any) -> dict[str, Any]:
    """Encode récursivement une valeur Python en champ Firestore REST."""
    if val is None:
        return {"nullValue": None}
    if isinstance(val, bool):
        return {"booleanValue": val}
    if isinstance(val, int):
        return {"integerValue": str(val)}
    if isinstance(val, float):
        return {"doubleValue": val}
    if isinstance(val, str):
        return {"stringValue": val}
    if isinstance(val, (list, tuple)):
        return {"arrayValue": {"values": [_to_fs_val(v) for v in val]}}
    if isinstance(val, dict):
        return {"mapValue": {"fields": {str(k): _to_fs_val(v) for k, v in val.items()}}}
    return {"stringValue": str(val)}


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
    fields = parse_doc(doc)
    if fields.get("deleted") is True:
        return None

    doc_id = doc.get("name", "").rsplit("/", 1)[-1]
    if not is_valid_doc_id(doc_id):
        _LOGGER.warning("Document inventaire ignoré (id inattendu) : %r", doc_id)
        return None

    uid = str(fields.get("uid") or doc_id).upper()
    fields["uid"]     = uid
    fields["_doc_id"] = doc_id

    twin_raw = str(fields.get("twin_tag_uid") or fields.get("twin_uid") or "").upper()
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
    # Profondeur : 0 (rang de devant) quand le champ est absent.
    depth = rack_obj.get("depth") if isinstance(rack_obj, dict) else None
    fields["spool_depth"]    = (_int_or_none(depth) or 0) if rack_id else None
    return fields


def parse_rack_doc(doc: dict) -> dict[str, Any]:
    """Normalise un document rack (capacité + slots verrouillés)."""
    rack_id = doc.get("name", "").rsplit("/", 1)[-1]
    fields  = parse_doc(doc)
    # "étage:position" (colonne entière, ancien format) ou "étage:position:profondeur".
    locked  = []
    for entry in fields.get("lockedSlots") or []:
        try:
            key = [int(part) for part in str(entry).split(":")]
        except ValueError:
            continue
        if len(key) in (2, 3):
            locked.append(key)
    return {
        "id":             rack_id,
        "name":           str(fields.get("name") or rack_id),
        # Couleur choisie dans Studio ; validée car injectée dans le CSS de la carte
        "color":          hex_color(fields.get("color")),
        "subtitle":       fields.get("subtitle") or None,
        # Capacité du rack (≠ position d'une bobine)
        "level_count":    _int_or_none(fields.get("level")) or 0,
        "position_count": _int_or_none(fields.get("position")) or 0,
        "order":          _int_or_none(fields.get("order")) or 0,
        "locked_slots":   locked,
        "depth_count":    max(1, _int_or_none(fields.get("depth")) or 1),
        # Noms affichés des rangées / colonnes (purement visuels)
        "level_labels":    fields.get("levelLabels") or [],
        "position_labels": fields.get("positionLabels") or [],
        "last_update":    fields.get("lastUpdate"),
        "created_at":     fields.get("createdAt"),
    }


def parse_printer_doc(brand: str, doc: dict) -> dict[str, Any] | None:
    """Imprimante Studio, sans ses secrets (codes, mots de passe). None si l'id est inattendu."""
    doc_id = doc.get("name", "").rsplit("/", 1)[-1]
    if not is_valid_doc_id(doc_id):
        return None
    fields = doc.get("fields", {})
    parsed = {k: _fs_val(fields[k]) for k in PRINTER_FIELDS if k in fields}
    return {
        "brand":       brand,
        "doc_id":      doc_id,
        "printerName": parsed.get("printerName") or brand,
        "serial":      str(parsed.get("serialNumber") or ""),
        "units":       parsed.get("units") or {},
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
        self._failed_brands: set[str] = set()
        self._denied_brands: set[str] = set()
        self._trophy_cards: dict[str, Any] = {}
        self._trophy_events: dict[str, Any] = {}
        self._public_profiles: dict[str, tuple[float, dict[str, Any]]] = {}   # uid → (lu à, profil)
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

    @property
    def token_seconds_left(self) -> float:
        return self._token_expires - time.time()

    @property
    def known(self) -> dict[str, Any]:
        """Ce qu'il est inutile de redemander à TigerTag après un redémarrage."""
        return {"denied": sorted(self._denied_brands), "profiles": self._public_profiles,
                "cards": self._trophy_cards, "events": self._trophy_events}

    def restore_known(self, known: dict[str, Any]) -> None:
        self._denied_brands   = set(known["denied"])
        self._public_profiles = {uid: (at, doc) for uid, (at, doc) in known["profiles"].items()}
        self._trophy_cards, self._trophy_events = dict(known["cards"]), dict(known["events"])

    @property
    def printer_brands(self) -> list[str]:
        """Marques d'imprimantes que TigerTag autorise à lire."""
        return [b for b in PRINTER_BRANDS if b not in self._denied_brands]

    def listen_context(self) -> tuple[aiohttp.ClientSession, str, str]:
        """Session HTTP, base Firestore et racine des documents de l'utilisateur (voir live.py)."""
        root = self._db_root()
        return self._session, root.removesuffix("/documents"), f"{root}/{self._user_path()}"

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
        _retried_auth: bool = False,
    ) -> Any:
        """
        Exécute une requête HTTP vers Firebase avec retry sur 429/5xx et
        rafraîchissement automatique du jeton sur HTTP 401.

        Raises:
            TigerTagApiClientAuthenticationError : identifiants / token refusés
            TigerTagApiClientPermissionError     : accès refusé (HTTP 403)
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

            if status == 401:
                if auth and not _retried_auth and self._refresh_token:
                    _LOGGER.debug("HTTP 401 sur %s — rafraîchissement du token et nouvel essai", _redact_url(url))
                    async with self._token_lock:
                        await self.refresh_id_token()
                    return await self._request(
                        method, url, json_data, auth=auth, params=params,
                        auth_endpoint=auth_endpoint, _retried_auth=True,
                    )
                raise TigerTagApiClientAuthenticationError(
                    "Accès Firebase refusé (HTTP 401)"
                )
            if status == 403:
                if auth_endpoint:
                    raise TigerTagApiClientAuthenticationError("Accès Firebase refusé (HTTP 403)")
                raise TigerTagApiClientPermissionError(
                    f"Accès Firestore refusé (HTTP 403) sur {_redact_url(url)}"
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

    async def _list_documents(self, collection: str, page_size: int, mask: tuple[str, ...] = ()) -> list[dict]:
        """Liste paginée et bornée d'une sous-collection utilisateur."""
        await self.ensure_valid_token()
        url  = f"{FIRESTORE_BASE_URL}/{self._db_root()}/{self._user_path(*collection.split('/'))}"
        docs: list[dict] = []
        page_token: str | None = None
        for _ in range(100):   # garde-fou : 100 pages × 200 = 20 000 documents
            params: list[tuple[str, Any]] = [("pageSize", page_size)]
            params += [("mask.fieldPaths", field) for field in mask]
            if page_token:
                params.append(("pageToken", page_token))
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

    async def get_printers(self) -> list[dict[str, Any]]:
        """
        Imprimantes déclarées dans Studio (`printers/{marque}/devices`).
        Le masque évite de rapatrier les secrets des imprimantes (codes, mots de passe).
        Les requêtes sont parallélisées et une marque refusée (403) n'est plus ré-interrogée.
        """
        async def _fetch_brand(brand: str) -> list[dict[str, Any]]:
            try:
                docs = await self._list_documents(
                    f"printers/{brand}/devices", RACKS_PAGE_SIZE, PRINTER_FIELDS,
                )
            except TigerTagApiClientPermissionError as err:
                self._denied_brands.add(brand)
                if brand not in self._failed_brands:
                    self._failed_brands.add(brand)
                    _LOGGER.warning("Imprimantes %s refusées (ignorées) : %s", brand, err)
                return []
            except TigerTagApiClientError as err:   # une marque refusée ne masque pas les autres
                if brand not in self._failed_brands:
                    self._failed_brands.add(brand)
                    _LOGGER.warning("Imprimantes %s illisibles : %s", brand, err)
                return []
            return [p for doc in docs if (p := parse_printer_doc(brand, doc))]

        results = await asyncio.gather(*(_fetch_brand(b) for b in self.printer_brands))
        return [p for batch in results for p in batch]

    async def get_printer_links(self) -> list[dict[str, Any]]:
        """Bobines chargées dans les imprimantes, déclarées dans Studio."""
        printers = await self.get_printers()
        return [link for p in printers for link in printer_links(p["brand"], p)]

    async def get_products(self) -> dict[str, dict[str, Any]]:
        """Fiches produit (stock minimum, commandes en cours), indexées par productKey."""
        docs = await self._list_documents(
            "products", INVENTORY_PAGE_SIZE, PRODUCT_FIELDS,
        )
        return {d.get("name", "").rsplit("/", 1)[-1]: parse_doc(d) for d in docs}

    async def get_container_overrides(self) -> dict[str, dict[str, Any]]:
        """Réglages Studio par support : {container_id: {containerWeight?, favorite?}}."""
        docs = await self._list_documents("containerOverrides", INVENTORY_PAGE_SIZE)
        return {d.get("name", "").rsplit("/", 1)[-1]: parse_doc(d) for d in docs}

    async def get_daily_quest(self) -> dict[str, Any]:
        """Quêtes du jour (écrites par le serveur, jamais par HA)."""
        await self.ensure_valid_token()
        url  = f"{FIRESTORE_BASE_URL}/{self._db_root()}/{self._user_path('quests', 'daily')}"
        data = await self._request("GET", url)
        return parse_doc(data) if isinstance(data, dict) else {}

    async def get_squad(self) -> dict[str, Any]:
        """Niveau TigerSquad + avatar/pseudo du profil public ({} si absent)."""
        await self.ensure_valid_token()
        self._user_path()   # valide l'UID
        url = f"{FIRESTORE_BASE_URL}/{self._db_root()}/userProfiles/{self._firebase_uid}"
        data = await self._request("GET", url, params=[("mask.fieldPaths", f) for f in SQUAD_FIELDS])
        return parse_squad_doc(data) if isinstance(data, dict) else {}

    async def set_container(self, doc_ids: list[str], container_id: str, tare_g: int) -> None:
        """Support de la bobine et sa tare — bobine + twin dans le même commit."""
        fields = {"container_id": {"stringValue": container_id},
                  "container_weight": _to_fs_int(max(0, int(tare_g)))}
        await self._commit([self._inventory_write(d, fields) for d in doc_ids])

    async def get_stats(self) -> dict[str, Any]:
        """Statistiques calculées par le serveur TigerTag (valeur du stock HT)."""
        await self.ensure_valid_token()
        url  = f"{FIRESTORE_BASE_URL}/{self._db_root()}/{self._user_path('stats', 'current')}"
        data = await self._request("GET", url, params=[("mask.fieldPaths", f) for f in STATS_FIELDS])
        return parse_doc(data) if isinstance(data, dict) else {}

    # ── Compte (lecture seule) ──────────────────────────────────────────────

    async def _get_doc(self, path: str, mask: tuple[str, ...] = ()) -> dict[str, Any]:
        await self.ensure_valid_token()
        data = await self._request(
            "GET", f"{FIRESTORE_BASE_URL}/{self._db_root()}/{path}",
            params=[("mask.fieldPaths", f) for f in mask],
        )
        return parse_doc(data) if isinstance(data, dict) else {}

    async def _get_items(self, collection: str, mask: tuple[str, ...]) -> list[dict[str, Any]]:
        docs = await self._list_documents(collection, RACKS_PAGE_SIZE, mask)
        return [parse_item(d, mask) for d in docs]

    async def _get_public_profiles(self, uids: list[str]) -> dict[str, dict[str, Any]]:
        """Avatars et badges TigerSquad publics (`userProfiles/{uid}`), bornés à 50 profils, relus chaque jour."""
        valid = [u for u in dict.fromkeys(uids) if is_valid_doc_id(u)][:50]
        now = time.time()

        async def _one(uid: str) -> None:
            known = self._public_profiles.get(uid)
            if known and now - known[0] < _PUBLIC_PROFILE_S:
                return
            try:
                doc = await self._get_doc(f"userProfiles/{uid}", SQUAD_FIELDS)
            except TigerTagApiClientError:
                doc = known[1] if known else {}
            self._public_profiles[uid] = (now, doc)

        await asyncio.gather(*(_one(u) for u in valid))
        return {uid: self._public_profiles[uid][1] for uid in valid if self._public_profiles[uid][1]}

    async def get_account(self, *, include_social: bool = True) -> dict[str, Any]:
        """
        Profil, trophées, listes, amis, notifications. Une partie illisible
        vaut None sans masquer les autres. Les masques écartent e-mail, nom réel,
        clés d'accès et secrets.
        """
        async def profile() -> dict:
            self._user_path()   # valide l'UID
            return await self._get_doc(f"users/{self._firebase_uid}", PROFILE_FIELDS)

        parts: dict[str, Any] = {
            part: partial(self._get_items, *source)
            for part, source in ACCOUNT_LISTS.items() if include_social or part == "lists"
        }
        if include_social:
            parts["profile"] = profile

        async def _safe(name: str, fetch) -> tuple[str, Any]:
            try:
                return name, await fetch()
            except TigerTagApiClientError as err:
                _LOGGER.debug("Compte : %s illisible : %s", name, err)
                return name, None

        account = dict(await asyncio.gather(*(_safe(n, f) for n, f in parts.items())))
        if include_social:
            await self.enrich_account(account)
        return account

    async def enrich_account(self, account: dict[str, Any]) -> None:
        """Complète les trophées et les amis ; ne lit que ce qui n'est pas déjà connu."""
        social_uids = [
            item["id"]
            for key in ("friends", "requests")
            for item in (account.get(key) or [])
            if item.get("id")
        ]
        (cards, events), profiles = await asyncio.gather(
            self._trophy_details(account.get("trophies") or []),
            self._get_public_profiles(social_uids),
        )
        account["cards"], account["events"] = cards, events
        for key in ("friends", "requests"):
            for item in account.get(key) or []:
                pub = profiles.get(item.get("id") or "")
                if not pub:
                    continue
                if pub.get("displayName"):
                    item["displayName"] = pub["displayName"]
                if pub.get("photoURL"):
                    item["photoURL"] = pub["photoURL"]
                if pub.get("color"):
                    item["color"] = pub["color"]
                if pub.get("colorStyle"):
                    item["colorStyle"] = pub["colorStyle"]
                if isinstance(pub.get("tigerSquad"), dict):
                    item["squadTier"] = pub["tigerSquad"].get("tier")

    async def _trophy_details(self, earned: list[dict]) -> tuple[dict, dict]:
        """Art et textes des trophées gagnés (fonction `trophyCards`, mis en cache)."""
        ids = [t["id"] for t in earned]
        missing = [i for i in ids if not i.startswith("ev.") and i not in self._trophy_cards]
        missing_events = [
            tid[3:] for tid in ids
            if tid.startswith("ev.") and is_valid_doc_id(tid[3:]) and tid[3:] not in self._trophy_events
        ]
        cards_url = (
            f"https://us-central1-{self._project_id}.cloudfunctions.net/trophyCards"
            if self._project_id and self._project_id != "p" else TROPHY_CARDS_URL
        )
        try:
            if missing or missing_events:
                await self.ensure_valid_token()
            for start in range(0, len(missing), 50):
                data = await self._request("POST", cards_url, {"ids": missing[start:start + 50]})
                if isinstance(data, dict):
                    self._trophy_cards.update(data.get("cards") or {})
            for eid in missing_events:
                self._trophy_events[eid] = await self._get_doc(f"trophyEvents/{eid}", ("name", "desc", "art"))
        except TigerTagApiClientError as err:
            _LOGGER.warning("Illustrations des trophées indisponibles : %s", err)
        return self._trophy_cards, self._trophy_events

    # ── Écritures ───────────────────────────────────────────────────────────

    @staticmethod
    def _rack_fields(
        rack_id: str | None, level: int | None, position: int | None, depth: int | None = 0,
    ) -> dict[str, Any]:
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
                **({"depth": _to_fs_int(depth)} if depth else {}),
            }}},
            "rack_id": {"stringValue": rack_id},
        }

    async def set_rack_assignments(
        self,
        assignments: list[tuple],
        unit_writes: Iterable[tuple[str, str, str, list[dict[str, Any]]]] = (),
    ) -> None:
        """
        Applique plusieurs affectations (doc_id, rack_id|None, level, position[, depth])
        et les slots d'imprimante `(brand, doc_id, unit_id, slots)` concernés dans un
        seul commit : une bobine n'est jamais enregistrée au rack et dans l'imprimante.
        """
        await self._commit([
            *(self._inventory_write(doc_id, self._rack_fields(*place)) for doc_id, *place in assignments),
            *(self._unit_slots_write(*unit) for unit in unit_writes),
        ])

    async def set_racks(
        self,
        doc_ids: list[str],
        rack_id: str | None,
        level: int | None = None,
        position: int | None = None,
        depth: int | None = 0,
    ) -> None:
        """Place (ou retire) une ou plusieurs bobines au même endroit, atomiquement."""
        await self.set_rack_assignments([(d, rack_id, level, position, depth) for d in doc_ids])

    async def set_rack_locked_slots(self, rack_id: str, locked_slots: list[list[int]]) -> None:
        """Met à jour `lockedSlots` sur un rack existant (format 'étage:position[:profondeur]')."""
        values = [{"stringValue": ":".join(str(x) for x in entry)} for entry in locked_slots]
        fields = {
            "lockedSlots": {"arrayValue": {"values": values}},
            "lastUpdate":  _to_fs_int(_now_ms()),
        }
        await self._commit([self._update_write(self._user_path("racks", rack_id), fields)])

    def _unit_slots_write(
        self, brand: str, doc_id: str, unit_id: str, slots: list[dict[str, Any]],
    ) -> dict[str, Any]:
        """
        Écriture de `units.{unitId}.slots` sur une imprimante existante, sans toucher
        aux autres champs ni aux secrets de l'imprimante.
        """
        doc_path = self._user_path("printers", brand, "devices", doc_id)
        safe_unit = unit_id if re.fullmatch(r"[A-Za-z0-9_]+", unit_id) else f"`{unit_id}`"
        return {
            "update": {
                "name": f"{self._db_root()}/{doc_path}",
                "fields": {
                    "units": {"mapValue": {"fields": {
                        unit_id: {"mapValue": {"fields": {
                            "slots": _to_fs_val(slots),
                        }}},
                    }}},
                },
            },
            "updateMask": {"fieldPaths": [f"units.{safe_unit}.slots"]},
            "currentDocument": {"exists": True},
        }

    async def set_weight(self, doc_ids: list[str], weight: int) -> None:
        """Poids net disponible (g) — bobine + twin dans le même commit."""
        fields = {"weight_available": _to_fs_int(max(0, int(weight)))}
        await self._commit([self._inventory_write(d, fields) for d in doc_ids])

    async def set_container_weight(self, doc_ids: list[str], tare_g: int) -> None:
        """Tare (poids du support vide, g) — bobine + twin dans le même commit."""
        fields = {"container_weight": _to_fs_int(max(0, int(tare_g)))}
        await self._commit([self._inventory_write(d, fields) for d in doc_ids])

    # ── Références ──────────────────────────────────────────────────────────

    async def get_references(self, *, include_social: bool = True) -> dict[str, Any]:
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
            "container":    CONTAINERS_URL,
        }
        if include_social:
            endpoints["trophies"] = TROPHY_CATALOG_URL

        async def _one(key: str, url: str) -> tuple[str, Any]:
            try:
                return key, await self._request("GET", url, auth=False)
            except TigerTagApiClientError as err:
                _LOGGER.warning("Référence '%s' non récupérée : %s", key, err)
                return key, None

        return dict(await asyncio.gather(*(_one(k, u) for k, u in endpoints.items())))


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

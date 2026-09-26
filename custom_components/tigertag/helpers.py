"""
Fonctions utilitaires partagées par toute l'intégration TigerTag.

Centralisées ici pour éviter la duplication entre number.py, sensor.py,
bambu.py, mobile_api.py et __init__.py.
"""
from __future__ import annotations

import re
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from .coordinator import TigerTagDataUpdateCoordinator


# ── Validation des identifiants ──────────────────────────────────────────────
# Les identifiants sont injectés dans des chemins d'URL Firestore
# (users/{uid}/inventory/{id}) : on refuse tout ce qui n'est pas un id de
# document Firestore « simple » (pas de '/', '.', '..', espaces, __x__).

_DOC_ID_RE    = re.compile(r"^[A-Za-z0-9_\-]{1,128}$")
_TRAY_IDX_RE  = re.compile(r"^[A-Za-z0-9_\-]{1,32}$")

# Identifiants protocole (RFID-Guide §2.1 / §2.2)
ID_TIGERTAG_INIT = 1816240865   # 0x6C41A2E1
ID_TIGERTAG      = 1542820452   # 0x5BF59264
ID_TIGERTAG_PLUS = 3155151767   # 0xBC0FCB97
ID_PRODUCT_MAKER = 0xFFFFFFFF


def is_valid_doc_id(value: Any) -> bool:
    """True si la valeur peut servir d'id de document Firestore sans risque."""
    if not isinstance(value, str) or not _DOC_ID_RE.match(value):
        return False
    return not (value.startswith("__") and value.endswith("__"))


def normalize_uid(value: Any) -> str:
    """
    Normalise un UID de bobine saisi (service, carte, mobile) en clé d'index.

    Les UID de puce sont en hexadécimal ; les bobines TigerData utilisent un
    identifiant cloud (CLOUD_xxx). L'index de l'inventaire est en majuscules.

    Raises:
        ValueError si l'UID est vide ou contient des caractères interdits.
    """
    uid = str(value or "").strip().replace(":", "").replace(" ", "")
    if not uid:
        raise ValueError("UID vide")
    if not is_valid_doc_id(uid):
        raise ValueError(f"UID invalide : {value!r}")
    return uid.upper()


def is_valid_tray_info_idx(value: Any) -> bool:
    """Code profil filament Bambu (ex : GFL96) — injecté dans une commande MQTT."""
    return isinstance(value, str) and bool(_TRAY_IDX_RE.match(value))


# ── Références ───────────────────────────────────────────────────────────────

def resolve_reference(
    coordinator: "TigerTagDataUpdateCoordinator",
    ref_type: str,
    item_id: Any,
) -> str:
    """
    Traduit un ID numérique en libellé lisible via les tables de référence TigerTag.

    L'API TigerTag utilise tantôt 'label', tantôt 'name' selon l'endpoint —
    on cherche les deux pour couvrir tous les cas.

    Exemples :
        resolve_reference(coordinator, "brand",    42)  → "Bambu Lab"
        resolve_reference(coordinator, "material",  3)  → "PETG"
    """
    if not item_id:
        return ""
    refs = (coordinator.data or {}).get("references", {}).get(ref_type)
    return lookup_reference(refs, item_id)


def lookup_reference(refs: Any, item_id: Any) -> str:
    """Résout un id dans une table de référence brute (liste ou dict)."""
    if not item_id:
        return ""
    target = str(item_id)
    if not refs:
        return target

    if isinstance(refs, list):
        for item in refs:
            if isinstance(item, dict) and str(item.get("id", "")) == target:
                return item.get("label") or item.get("name") or target
    elif isinstance(refs, dict):
        val = refs.get(target)
        if isinstance(val, dict):
            return val.get("label") or val.get("name") or target
        if isinstance(val, str):
            return val
    return target


# ── Bobines ──────────────────────────────────────────────────────────────────

def resolve_spool(
    coordinator: "TigerTagDataUpdateCoordinator",
    uid: str,
) -> dict[str, Any] | None:
    """
    Retourne les données d'une bobine par son UID (index O(1), clé majuscule).
    Retourne None si introuvable.
    """
    inventory = (coordinator.data or {}).get("inventory") or {}
    return inventory.get(str(uid).upper())


def twin_uid_of(spool: dict[str, Any] | None) -> str | None:
    """UID du twin tag (majuscules) ou None."""
    if not spool:
        return None
    twin = spool.get("twin_tag_uid")
    return str(twin).upper() if twin else None


def spool_weight(spool: dict[str, Any]) -> float | None:
    """
    Poids net disponible (g).

    `weight_available` est la source de vérité, y compris quand il vaut 0
    (bobine vide). On ne retombe sur la capacité que si le champ est absent.
    """
    for key in ("weight_available", "weight", "measure_gr", "measure"):
        raw = spool.get(key)
        if raw is None or raw == "":
            continue
        try:
            return float(raw)
        except (TypeError, ValueError):
            continue
    return None


def spool_tier(spool: dict[str, Any]) -> str:
    """
    Classe la bobine selon la terminologie officielle TigerTag :
    TigerTag, TigerTag+, TigerTag Init, TigerData (sans puce), TigerData+.
    """
    uid        = str(spool.get("uid") or "")
    id_product = _as_int(spool.get("id_product"))
    has_product = id_product not in (None, 0, ID_PRODUCT_MAKER)

    if uid.upper().startswith(("CLOUD_", "TIGERDATA_")):
        return "TigerData+" if has_product else "TigerData"

    id_tt = _as_int(spool.get("id_tigertag"))
    if id_tt == ID_TIGERTAG_INIT:
        return "TigerTag Init"
    if has_product or id_tt == ID_TIGERTAG_PLUS or _has_value(spool.get("url_img")):
        return "TigerTag+"
    return "TigerTag"


def clean_value(val: Any) -> Any:
    """
    Normalise les valeurs "vides" renvoyées par l'API TigerTag.
    L'API utilise "--" comme valeur sentinelle pour les champs non renseignés.
    Retourne None si la valeur est vide, None, ou "--".
    """
    if val is None:
        return None
    if isinstance(val, str) and (val.strip() == "" or val.strip() == "--"):
        return None
    return val


def safe_http_url(val: Any) -> str | None:
    """Ne laisse passer que les URL http(s) — anti javascript:/data: dans les liens."""
    val = clean_value(val)
    if not isinstance(val, str):
        return None
    low = val.strip().lower()
    if low.startswith("https://") or low.startswith("http://"):
        return val.strip()
    return None


def spool_display_name(spool_data: dict[str, Any], brand: str, uid: str) -> str:
    """
    Construit le nom d'affichage d'une bobine pour l'interface HA.
    Format : [Marque] [Série] [Nom/Couleur] [5 derniers chars UID]
    """
    series    = spool_data.get("series", "")
    color     = spool_data.get("color_name") or spool_data.get("name") or ""
    uid_tail  = uid[-5:] if len(uid) >= 5 else uid

    parts = [str(p).strip() for p in (brand, series, color, uid_tail) if p]
    return " ".join(parts) or f"Spool {uid}"


def rgb_hex(spool_data: dict[str, Any], suffix: str = "") -> str | None:
    """Couleur #rrggbb depuis color_r{suffix}/g/b ; None si 2e/3e couleur vide."""
    try:
        r = int(spool_data.get(f"color_r{suffix}") or 0)
        g = int(spool_data.get(f"color_g{suffix}") or 0)
        b = int(spool_data.get(f"color_b{suffix}") or 0)
    except (TypeError, ValueError):
        return None
    if suffix and r == g == b == 0:
        return None
    return f"#{_clamp(r):02x}{_clamp(g):02x}{_clamp(b):02x}"


def spool_color_hex(spool_data: dict[str, Any]) -> str:
    """Couleur principale #rrggbb."""
    return rgb_hex(spool_data) or "#000000"


def spool_color_bambu(spool_data: dict[str, Any]) -> str:
    """
    Convertit les composantes RGB en format Bambu Lab : RRGGBBFF
    (FF = opacité 100%, toujours fixe pour Bambu Lab).
    """
    return spool_color_hex(spool_data)[1:].upper() + "FF"


def _clamp(v: int) -> int:
    return max(0, min(255, v))


def _as_int(val: Any) -> int | None:
    try:
        return int(val)
    except (TypeError, ValueError):
        return None


def _has_value(val: Any) -> bool:
    return clean_value(val) is not None

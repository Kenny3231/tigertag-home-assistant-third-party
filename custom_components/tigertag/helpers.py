"""
Fonctions utilitaires partagées par toute l'intégration TigerTag.

Centralisées ici pour éviter la duplication entre number.py, sensor.py,
bambu.py, mobile_api.py et __init__.py.
"""
from __future__ import annotations

from datetime import datetime
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from .quest_labels import MISSION_LABELS

import math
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


# ha-bambulab liste aussi des codes de réglage (« setting_id ») : l'imprimante attend le code
# de filament, et tronque à 8 caractères.
_SETTING_TO_FILAMENT = {
    "GFSB98": "GFB98", "GFSB99": "GFB99", "GFSC99": "GFC99", "GFSG99": "GFG99",
    "GFSL98": "GFL98", "GFSL99": "GFL99", "GFSL99_01": "GFL96", "GFSN98": "GFN99",
    "GFSN99": "GFN98", "GFSR99": "GFU99", "GFSS99": "GFS99",
}
_CUSTOM_IDX_RE = re.compile(r"^P[0-9A-Za-z]{1,7}$")


def filament_code(idx: str) -> str:
    """Code de filament attendu par l'imprimante."""
    return _SETTING_TO_FILAMENT.get(idx, idx)


def is_custom_profile(idx: Any) -> bool:
    """Code d'un filament personnalisé de Bambu Studio (ex : Pff33687)."""
    return isinstance(idx, str) and bool(_CUSTOM_IDX_RE.match(idx))


def printer_model(name: Any) -> str:
    """« Bambu Lab P2S 0.4 nozzle » (Bambu Studio) ou « P2S » (ha-bambulab) → « P2S »."""
    # shortcut: diamètre de buse ignoré, à prendre en compte si des profils diffèrent par buse
    name = re.sub(r"^Bambu Lab | [\d.]+ nozzle$", "", str(name or ""))
    model = re.sub(r"[^A-Z0-9]", "", name.upper())
    return "X1CARBON" if model == "X1C" else model


def parse_studio_profile(raw: dict[str, Any]) -> tuple[str, dict[str, Any]] | None:
    """Filament personnalisé d'un fichier Bambu Studio. None sans code propre (copie d'un profil standard)."""
    code = raw.get("filament_id")
    if not is_custom_profile(code):
        return None

    def first(key: str) -> str:
        value = raw.get(key)
        value = value[0] if isinstance(value, list) and value else value
        return str(value)[:80] if isinstance(value, (str, int, float)) else ""

    printers = raw.get("compatible_printers")
    return code, {
        "name":            first("name").split(" @")[0].strip() or code,
        "type":            first("filament_type"),
        "vendor":          first("filament_vendor"),
        "nozzle_temp_min": first("nozzle_temperature_range_low"),
        "nozzle_temp_max": first("nozzle_temperature_range_high"),
        "bed_temp":        first("hot_plate_temp"),
        "printers":        sorted({printer_model(p) for p in printers}) if isinstance(printers, list) else [],
        "imported":        True,
    }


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
    for key in ("weight_available", "weight", "measure_gr", "measure", "capacity"):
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
    Format : [Marque] [Série] [Nom/Couleur] [tag court distinctif]
    Les puces RFID partagent souvent les mêmes derniers octets (ex. 0D1080) :
    on prend donc le début de l'UID pour les puces hex, et la fin pour les IDs cloud.
    """
    series = spool_data.get("series", "")
    color  = spool_data.get("color_name") or spool_data.get("name") or ""
    if uid.upper().startswith(("CLOUD_", "TIGERDATA_")):
        uid_short = uid[-5:] if len(uid) >= 5 else uid
    else:
        uid_short = uid[:6] if len(uid) >= 6 else uid

    parts = [str(p).strip() for p in (brand, series, color, uid_short) if p]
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


def hex_color(value: Any) -> str | None:
    """#rrggbb (alpha ignoré) ou None."""
    match = re.fullmatch(r"#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?", str(value or ""))
    return match.group(0)[:7].lower() if match else None


# Écart RVB toléré : la couleur réglée dans l'imprimante est souvent approchée
_COLOR_TOLERANCE = 120


def _material_base(material: Any) -> str:
    """PLA+, PLA Silk, PLA-CF → PLA ; PA6-CF → PA."""
    return re.split(r"[\s\-+_/]+", str(material or "").upper().strip(), maxsplit=1)[0].rstrip("0123456789")


def slot_mismatch(spool: dict, material: Any, tray_attrs: dict, sent_type: str = "") -> dict[str, str] | None:
    """
    Ce que l'emplacement Bambu déclare, s'il contredit la bobine TigerTag
    (matière ou couleur), sinon None. Emplacement vide ou non renseigné : None.
    `sent_type` : le type que l'intégration envoie pour cette bobine (PCTG → PLA),
    qui n'est donc pas une incohérence.
    """
    seen_type  = str(tray_attrs.get("type") or "")
    seen_raw   = str(tray_attrs.get("color") or "")
    if tray_attrs.get("empty") or seen_type.lower() == "empty" or not _material_base(seen_type):
        return None
    wrong = bool(_material_base(material)) and _material_base(seen_type) not in (
        _material_base(material), _material_base(sent_type))
    seen = hex_color(seen_raw)
    if seen and not (len(seen_raw) == 9 and seen_raw.endswith("00")):  # alpha nul = non réglée
        colors = [rgb_hex(spool, s) for s in ("", "2", "3") if spool.get(f"color_r{s}") is not None]
        colors += [hex_color(c if str(c).startswith("#") else f"#{c}") for c in spool.get("online_color_list") or []]
        rgb = lambda h: [int(h[i:i + 2], 16) for i in (1, 3, 5)]  # noqa: E731
        near = [math.dist(rgb(c), rgb(seen)) <= _COLOR_TOLERANCE for c in colors if c]
        wrong = wrong or (bool(near) and not any(near))
    return {"material": seen_type, "color": seen or ""} if wrong else None


def suggest_spools(coordinator: "TigerTagDataUpdateCoordinator", uid: str, seen: dict[str, str], limit: int = 5) -> list[dict]:
    """
    Bobines en stock de la matière que voit l'imprimante : la bonne couleur
    d'abord, puis les autres. Aucune de cette matière : liste vide.
    """
    data = coordinator.data or {}
    inventory = data.get("inventory") or {}
    links = data.get("printer_links") or []
    base = _material_base(seen.get("material"))
    target = hex_color(seen.get("color"))
    rgb = lambda h: [int(h[i:i + 2], 16) for i in (1, 3, 5)]  # noqa: E731
    done = {uid, (inventory.get(uid) or {}).get("twin_tag_uid")}
    found = []
    for other, spool in inventory.items():
        if other in done or spool.get("deleted"):
            continue
        done.add(spool.get("twin_tag_uid"))
        weight = spool_weight(spool)
        material = resolve_reference(coordinator, "material", spool.get("id_material"))
        if (weight is not None and weight <= 0) or _material_base(material) != base:
            continue
        if coordinator.get_location(other) or loaded_link(spool, links):
            continue
        color = rgb_hex(spool) or "#888888"
        distance = math.dist(rgb(color), rgb(target)) if target else 0
        found.append((distance, -(weight or 0), {
            "uid": other,
            "name": clean_value(spool.get("color_name") or spool.get("name") or spool.get("message")) or other,
            "brand": resolve_reference(coordinator, "brand", spool.get("id_brand")),
            "material": material, "color": color, "weight": weight,
            "match": bool(target) and distance <= _COLOR_TOLERANCE,
        }))
    return [item for *_, item in sorted(found, key=lambda f: f[:2])[:limit]]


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


# ── Racks, imprimantes et stock (règles de Tiger Studio Manager) ─────────────

_UNIT_WORD = {"ams": "AMS", "amsHt": "AMS HT", "ams3h": "AMS 3H", "ams3p": "AMS 3P",
              "cfs": "CFS", "ace": "ACE", "ext": "Ext."}


def slot_label(rack: dict, level: int, position: int, depth: int = 0) -> str:
    """Nom affiché d'un emplacement : "A-1", "PLA-3", "B-3·2" (2e en profondeur)."""
    def named(labels: list, i: int) -> str:
        return str(labels[i] or "").strip() if 0 <= i < len(labels) else ""

    a = named(rack.get("level_labels") or [], level) or chr(65 + level)
    b = named(rack.get("position_labels") or [], position) or str(position + 1)
    return f"{a}-{b}" + (f"·{depth + 1}" if depth else "")


def slot_locked(rack: dict, level: int, position: int, depth: int = 0) -> bool:
    locked = rack.get("locked_slots") or []
    return [level, position] in locked or [level, position, depth] in locked


def unit_index(unit: dict, default: int = 0) -> int:
    """Rang d'une unité dans l'imprimante ; `default` si Studio envoie une valeur illisible."""
    try:
        return int(unit.get("index") or 0)
    except (TypeError, ValueError):
        return default


def printer_slot_names(printer: dict, unit: dict, slot: dict) -> dict[str, str]:
    """Noms affichés par Studio : imprimante, unité, emplacement et libellé complet."""
    kind = unit.get("kind")
    word = _UNIT_WORD.get(kind, "")
    if word and kind not in ("ext", "ams3h", "ams3p"):
        word = f"{word} {unit_index(unit) + 1}"
    names = {
        "printer": str(printer.get("printerName") or printer.get("brand") or ""),
        "unit":    str(unit.get("label") or word),
        "slot":    str(slot.get("label") or ""),
    }
    # dict.fromkeys : « Ext. » nomme à la fois l'unité et son seul emplacement
    return {**names, "label": " · ".join(part for part in dict.fromkeys(names.values()) if part)}


def printer_links(brand: str, printer: dict) -> list[dict]:
    """Liens « bobine chargée » d'un document imprimante."""
    links: list[dict] = []
    for unit in (printer.get("units") or {}).values():
        if not isinstance(unit, dict) or unit.get("present") is False:
            continue
        for slot in unit.get("slots") or []:
            if not isinstance(slot, dict) or not (slot.get("loadedSpoolId") or slot.get("loadedTagUid")):
                continue
            links.append({
                "spool_id": str(slot.get("loadedSpoolId") or ""),
                "tag_uid":  str(slot.get("loadedTagUid") or "").upper(),
                "label":    printer_slot_names({"brand": brand, **printer}, unit, slot)["label"],
                "from_rack": slot.get("loadedFromRack"),
            })
    return links


def loaded_link(spool: dict, links: list[dict]) -> dict:
    """Lien imprimante de la bobine (ou de sa jumelle) d'après Studio, {} si aucun."""
    uids = {str(u).upper() for u in (spool.get("uid"), spool.get("twin_tag_uid")) if u}
    ids  = {u for u in (spool.get("_doc_id"), spool.get("twin_tag_uid")) if u}
    for link in links:
        if link["spool_id"] in ids or link["tag_uid"] in uids:
            return link
    return {}


def studio_printers_summary(
    printers: list[dict[str, Any]],
    inventory: dict[str, dict[str, Any]],
) -> list[dict[str, Any]]:
    """Imprimantes Tiger Studio (toutes marques) avec leurs unités et bobines chargées."""
    by_doc = {s.get("_doc_id"): uid for uid, s in inventory.items() if s.get("_doc_id")}
    out: list[dict[str, Any]] = []
    for p in printers or []:
        units = []
        for unit_id, u in (p.get("units") or {}).items():
            if not isinstance(u, dict) or u.get("present") is False:
                continue
            slots = []
            for idx, s in enumerate(u.get("slots") or []):
                if not isinstance(s, dict):
                    continue
                tuid = str(s.get("loadedTagUid") or "").upper()
                uid = tuid if tuid in inventory else by_doc.get(str(s.get("loadedSpoolId") or ""))
                slots.append({"index": idx, "label": str(s.get("label") or ""), "uid": uid})
            units.append({
                "id": unit_id,
                "kind": str(u.get("kind") or ""),
                "index": unit_index(u),
                "label": str(u.get("label") or ""),
                "slots": slots,
            })
        units.sort(key=lambda u: (u["kind"] == "ext", u["index"], u["id"]))
        out.append({
            "id": f"{p['brand']}/{p['doc_id']}",
            "brand": p["brand"],
            "doc_id": p["doc_id"],
            "name": str(p.get("printerName") or p["brand"]),
            "units": units,
        })
    return sorted(out, key=lambda x: x["name"].lower())


_NO_SLOT_LINK = {
    "loadedSpoolId": None,
    "loadedTagUid": None,
    "loadedAt": None,
    "loadedFromRack": None,
}
_AMS_UNIT_KINDS = frozenset({"ams", "amsHt", "ams3h", "ams3p"})


def _slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]", "", str(text or "").lower())


def parse_ha_bambu_tray(tray_entity_id: str) -> tuple[str, str, int, int] | None:
    """
    Extrait `(printer_slug, kind, unit_index, slot_index)` d'une entité Bambu Lab HA.
    Ex. `sensor.p2s_ams_1_emplacement_4` → `("p2s", "ams", 0, 3)`
        `sensor.p2s_externalspool_bobine_externe` → `("p2s", "ext", 0, 0)`
    None si l'entité n'est pas un slot physique (ex. `sensor.p2s_emplacement_actif`).
    """
    obj = tray_entity_id.split(".", 1)[-1].lower()
    m = re.match(r"^(.+?)_ams_(\d+).*?(?:emplacement|slot|tray)_(\d+)$", obj)
    if m:
        return _slug(m.group(1)), "ams", max(0, int(m.group(2)) - 1), max(0, int(m.group(3)) - 1)
    m_ext = re.match(r"^(.+?)_(?:external(?:_?spool)?|bobine_externe)", obj)
    if m_ext:
        return _slug(m_ext.group(1)), "ext", 0, 0
    return None


def find_firestore_printer_slot(
    printers: list[dict[str, Any]],
    tray_entity_id: str,
    hw_name: str = "",
) -> tuple[dict[str, Any], str, int] | None:
    """
    Associe une entité tray Bambu Lab HA au `(printer, unit_id, slot_index)` Firestore.
    `hw_name` (registre HA) contient le numéro de série : il fait foi sur le nom, que
    l'utilisateur peut changer d'un côté comme de l'autre.
    """
    bambu = [p for p in (printers or []) if p.get("brand") == "bambulab"]
    if not bambu:
        return None
    parsed = parse_ha_bambu_tray(hw_name) or parse_ha_bambu_tray(tray_entity_id)
    if parsed is None:
        return None
    _, kind, unit_idx, slot_idx = parsed
    hw = _slug(hw_name)
    printer = next((p for p in bambu if hw and p.get("serial") and _slug(p["serial"]) in hw), None)
    if printer is None:
        # Sans série d'un côté ou de l'autre : par le nom, ou la seule imprimante déclarée
        unknown = [p for p in bambu if not (hw and p.get("serial"))]
        name = (parse_ha_bambu_tray(tray_entity_id) or parsed)[0]
        printer = next((p for p in unknown if _slug(p.get("printerName") or "") == name), None)
        if printer is None and len(bambu) == 1 and unknown:
            printer = bambu[0]
    if printer is None:
        return None

    for unit_id, unit in (printer.get("units") or {}).items():
        if not isinstance(unit, dict) or unit.get("present") is False:
            continue
        u_kind = unit.get("kind")
        if kind == "ext" and u_kind == "ext":
            slots = unit.get("slots") or []
            if slots:
                return printer, unit_id, 0
        elif kind == "ams" and u_kind in _AMS_UNIT_KINDS and unit_index(unit, -1) == unit_idx:
            slots = unit.get("slots") or []
            if 0 <= slot_idx < len(slots):
                return printer, unit_id, slot_idx
    return None


def build_printer_slot_writes(
    printers: list[dict[str, Any]],
    spool_ids: set[str],
    spool_uids: set[str],
    target: tuple[dict[str, Any], str, int] | None = None,
    link: dict[str, Any] | None = None,
) -> tuple[list[tuple[str, str, str, list[dict[str, Any]]]], dict[tuple[str, str, str], list[dict[str, Any]]]]:
    """
    Construit les écritures `units.{unitId}.slots` pour :
    - retirer la bobine (et son twin) de tout autre slot imprimante où elle serait encore ;
    - assigner `link` au slot cible si `target` est fourni.
    Regroupe toutes les modifications d'une même unité en une seule écriture.
    """
    pending: dict[tuple[str, str, str], list[dict[str, Any]]] = {}

    def _copy_slots(p: dict[str, Any], unit_id: str) -> list[dict[str, Any]] | None:
        key = (p["brand"], p["doc_id"], unit_id)
        if key not in pending:
            raw = ((p.get("units") or {}).get(unit_id) or {}).get("slots")
            if not isinstance(raw, list):
                return None
            pending[key] = [dict(s) if isinstance(s, dict) else {} for s in raw]
        return pending[key]

    tgt_key = (target[0]["brand"], target[0]["doc_id"], target[1], target[2]) if target else None

    for p in printers or []:
        for unit_id, unit in (p.get("units") or {}).items():
            if not isinstance(unit, dict) or unit.get("present") is False:
                continue
            for idx, slot in enumerate(unit.get("slots") or []):
                if not isinstance(slot, dict):
                    continue
                sid = str(slot.get("loadedSpoolId") or "")
                tuid = str(slot.get("loadedTagUid") or "").upper()
                if not sid and not tuid:
                    continue
                if sid in spool_ids or tuid in spool_uids:
                    if tgt_key == (p["brand"], p["doc_id"], unit_id, idx):
                        continue
                    slots_copy = _copy_slots(p, unit_id)
                    if slots_copy is not None and idx < len(slots_copy):
                        slots_copy[idx].update(_NO_SLOT_LINK)

    if target and link is not None:
        p, unit_id, slot_idx = target
        slots_copy = _copy_slots(p, unit_id)
        if slots_copy is not None and 0 <= slot_idx < len(slots_copy):
            slots_copy[slot_idx].update(link)

    writes = [(b, d, u, s) for (b, d, u), s in pending.items()]
    return writes, pending


def stock_by_key(inventory: dict[str, dict]) -> dict[str, int]:
    """Bobines physiques par produit (une paire twin compte pour une)."""
    stock: dict[str, int] = {}
    seen: set[str] = set()
    for uid, spool in inventory.items():
        if uid in seen:
            continue
        seen.update((uid, spool.get("twin_tag_uid") or uid))
        if key := spool.get("productKey"):
            stock[key] = stock.get(key, 0) + 1
    return stock


def reorder_list(inventory: dict[str, dict], products: dict[str, dict]) -> list[dict]:
    """Produits sous leur stock minimum (une paire twin compte pour une bobine)."""
    stock = stock_by_key(inventory)
    result = []
    for key, product in products.items():
        minimum = int(product.get("minStockSpools") or 0)
        on_order = int(product.get("onOrder") or 0)
        missing = minimum - stock.get(key, 0) - on_order
        if minimum <= 0 or missing <= 0:
            continue
        label = product.get("label") or {}
        name = " ".join(p for p in (label.get("brand"), label.get("material"), label.get("colorName")) if p)
        result.append({"name": name or key, "in_stock": stock.get(key, 0), "min": minimum,
                       "on_order": on_order, "missing": missing})
    return sorted(result, key=lambda r: r["name"])


def container_list(references: dict, overrides: dict | None) -> list[dict]:
    """Supports proposés : favoris Studio d'abord, poids corrigés par le compte."""
    result = []
    for c in references.get("container") or []:
        if not isinstance(c, dict) or not c.get("id") or c.get("active") is False:
            continue
        own = (overrides or {}).get(c["id"]) or {}
        weight = own.get("containerWeight", c.get("container_weight"))
        if weight is None:
            continue
        name = " ".join(str(x) for x in (c.get("brand"), c.get("label")) if x)
        result.append({"id": c["id"], "name": name or c["id"], "weight": int(weight),
                       "favorite": own.get("favorite") is True})
    return sorted(result, key=lambda c: (not c["favorite"], c["name"].lower()))


def quest_state(daily: dict, references: dict, now: datetime) -> dict:
    """Quêtes du jour ; `day_started` est faux tant que l'app n'a pas tiré les missions."""
    try:
        now = now.astimezone(ZoneInfo(str(daily.get("tz"))))
    except (ValueError, KeyError, ZoneInfoNotFoundError):
        pass   # fuseau inconnu : celui de Home Assistant
    started = daily.get("day") == now.date().isoformat()
    state = {"day_started": started, "streak": daily.get("streak") or 0,
             "best_streak": daily.get("bestStreak") or 0, "done": 0, "total": 0,
             "complete": False, "missions": []}
    if not started:
        return state

    def name(table: str, ref_id: str) -> str:
        for entry in references.get(table) or []:
            if str(entry.get("id")) == ref_id:
                return str(entry.get("name") or entry.get("label") or "?")
        return "?"

    done = daily.get("done") or []
    missions = [{"label": MISSION_LABELS["open"], "done": bool(daily.get("open"))}]
    for i, mission in enumerate(daily.get("missions") or []):
        base, _, param = str(mission).partition(":")
        label = MISSION_LABELS.get(base, base)
        if base == "findBrand":
            label = label.replace("{brand}", name("brand", param))
        elif base == "filterMaterial":
            label = label.replace("{material}", name("material", param))
        missions.append({"label": label, "done": bool(done[i]) if i < len(done) else False})
    state.update(missions=missions, total=len(missions), done=sum(m["done"] for m in missions),
                 complete=daily.get("bonusPaid") is True)
    return state

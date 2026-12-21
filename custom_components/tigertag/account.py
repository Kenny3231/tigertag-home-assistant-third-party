"""Données de compte (profil, trophées, listes, social, balances) — lecture seule."""
from __future__ import annotations

import hashlib
import re
from datetime import datetime
from typing import Any

from .const import SQUAD_BADGES_URL
from .helpers import safe_http_url, stock_by_key

TROPHY_CDN = "https://cdn.tigertag.io/trophies/"
TIERS = {"bronze": "Bronze", "silver": "Argent", "gold": "Or", "platinum": "Platine"}
_HEX_COLOR_RE = re.compile(r"^#[0-9a-fA-F]{6}$")


def _squad_badge(tier: Any) -> str | None:
    t = str(tier or "").lower()
    return f"{SQUAD_BADGES_URL}/tigersquad-{t}.webp" if t in TIERS else None


def _avatar_color(source: dict[str, Any]) -> str | None:
    raw = source.get("color")
    if not raw and isinstance(source.get("colorStyle"), dict):
        colors = source["colorStyle"].get("colors") or []
        raw = colors[0] if colors else None
    return str(raw) if isinstance(raw, str) and _HEX_COLOR_RE.match(raw) else None


def _text(value: Any) -> str:
    """Texte éventuellement traduit : {"fr": …, "en": …} ou chaîne."""
    if isinstance(value, dict):
        value = value.get("fr") or value.get("en") or next(iter(value.values()), "")
    return str(value or "")


def _img(path: Any) -> str | None:
    if not path:
        return None
    return safe_http_url(path if str(path).startswith("http") else TROPHY_CDN + str(path))


def album(catalog: dict, earned: list[dict], cards: dict, events: dict) -> list[dict]:
    """Album : gagnés en couleur, communs en silhouette, voilés en « ? »."""
    have = {t["id"]: t for t in earned}
    # Un trophée voilé n'a au catalogue qu'une clé opaque `o`, dérivée de son id.
    slots = {hashlib.sha256(f"trophy-slot:{i}".encode()).hexdigest()[:12]: i for i in have}
    families = {f.get("id"): _text(f.get("name")) for f in catalog.get("families") or []}
    result = []

    def add(tid: str | None, family: Any, tier: Any, name: str, how: str, img: str | None) -> None:
        result.append({
            "name": name, "how": how, "tier": tier, "img": img,
            "family": families.get(family, "Événements" if family == "events" else family),
            "earned": tid in have, "date": (have.get(tid) or {}).get("earnedAt"),
        })

    for slot in catalog.get("trophies") or []:
        tid = slots.get(slot.get("o")) if slot.get("hidden") else slot.get("id")
        card = cards.get(tid) or {}
        art = card.get("art") if tid in have else None
        add(tid, slot.get("family"), slot.get("tier"),
            _text(card.get("name") or slot.get("name")) or "?",
            _text(card.get("how") or slot.get("how")),
            _img(art or slot.get("sil")))
    for tid in have:
        if tid.startswith("ev."):
            event = events.get(tid[3:]) or {}
            add(tid, "events", "event", _text(event.get("name")) or tid[3:],
                _text(event.get("desc")), _img(event.get("art")))
    return result


def _product_name(key: str, product: dict) -> str:
    label = product.get("label") or {}
    return " ".join(str(p) for p in (label.get("brand"), label.get("material"), label.get("colorName")) if p) or key


def cart(inventory: dict, products: dict) -> list[dict]:
    """Panier « À commander » de Studio."""
    stock = stock_by_key(inventory)
    result = []
    for key, p in products.items():
        minimum = int(p.get("minStockSpools") or 0)
        on_order = int(p.get("onOrder") or 0)
        qty = p.get("orderQty")
        qty = max(0, int(qty)) if qty is not None else max(0, minimum - stock.get(key, 0) - on_order)
        if minimum > 0 and not p.get("savedForLater") and (qty > 0 or on_order > 0):
            result.append({"name": _product_name(key, p), "qty": qty, "on_order": on_order,
                           "url": safe_http_url(p.get("buyUrl"))})
    return sorted(result, key=lambda r: r["name"])


def _seen(value: Any) -> float:
    """Horodatage Firestore (ISO) ou millisecondes → secondes Unix."""
    if isinstance(value, (int, float)):
        return value / 1000
    try:
        return datetime.fromisoformat(str(value).replace("Z", "+00:00")).timestamp()
    except ValueError:
        return 0


def summaries(data: dict, now: float) -> dict[str, tuple[Any, dict] | None]:
    """{clé du capteur: (état, attributs)} ; None = donnée non disponible."""
    account = data.get("account") or {}
    products = data.get("products")
    squad = data.get("squad")
    out: dict[str, tuple[Any, dict] | None] = {}

    profile = account.get("profile")
    if squad is None:
        out["tigersquad"] = None
    else:
        tier = squad.get("tier")
        out["tigersquad"] = (
            TIERS.get(tier, tier or "Non membre"),
            {
                "tier": tier, "xp": squad.get("xp"), "since": squad.get("since"),
                "badge": _squad_badge(tier),
                "display_name": squad.get("displayName"),
                "photo_url": safe_http_url(squad.get("photoURL")),
                "color": _avatar_color(squad),
            },
        )
    if profile is None:
        out.update(xp=None, puces=None, puces_certifiees=None, soutien=None)
    else:
        support = profile.get("supporter") or {}
        out["xp"] = ((squad or {}).get("xp", profile.get("xpPoints") or 0), {"xp_puces": profile.get("xpPoints")})
        out["puces"] = (profile.get("tigerTagCount") or 0, {})
        out["puces_certifiees"] = (profile.get("certifiedPlusCount") or 0, {})
        out["soutien"] = (support.get("count") or 0, {
            "since": support.get("since"), "last": support.get("lastAt"), "monthly": support.get("monthly"),
            "badge": f"{SQUAD_BADGES_URL}/tigersquad-coffee.webp",
        })

    earned = account.get("trophies")
    if earned is None:
        out["trophees"] = None
    else:
        items = album((data.get("references") or {}).get("trophies") or {}, earned,
                      account.get("cards") or {}, account.get("events") or {})
        dated = sorted((i for i in items if i["earned"] and i["date"]), key=lambda i: str(i["date"]))
        out["trophees"] = (len(earned), {
            "total": len(items), "last": dated[-1]["name"] if dated else None,
            "last_date": dated[-1]["date"] if dated else None, "album": items})

    if products is None:
        out.update(panier=None, favoris=None)
    else:
        in_cart = cart(data.get("inventory") or {}, products)
        favorites = sorted(_product_name(k, p) for k, p in products.items() if p.get("favorite"))
        out["panier"] = (len(in_cart), {"products": in_cart})
        out["favoris"] = (len(favorites), {"products": favorites})

    lists = account.get("lists")
    out["listes"] = None if lists is None else (len(lists), {"lists": [{
        "name": item.get("name"), "emoji": item.get("emoji"),
        "items": [{"name": _product_name(k, (products or {}).get(k) or {}),
                   "qty": (item.get("itemQty") or {}).get(k, 1)} for k in item.get("itemKeys") or []],
    } for item in lists]})

    for key, source in (("amis", "friends"), ("demandes_ami", "requests")):
        people = account.get(source)
        if people is None:
            out[key] = None
        else:
            enriched = sorted(
                ({
                    "id": p.get("id"),
                    "name": str(p.get("displayName") or "?"),
                    "photo_url": safe_http_url(p.get("photoURL")),
                    "color": _avatar_color(p),
                    "squad_tier": p.get("squadTier"),
                    "squad_badge": _squad_badge(p.get("squadTier")),
                } for p in people),
                key=lambda item: item["name"].lower(),
            )
            out[key] = (
                len(people),
                {"names": sorted(str(p.get("displayName") or "?") for p in people), "people": enriched},
            )

    notes = account.get("notifications")
    if notes is None:
        out["notifications"] = None
    else:
        notes = sorted(notes, key=lambda n: str(n.get("createdAt")), reverse=True)
        out["notifications"] = (sum(not n.get("read") for n in notes), {"latest": [
            {"type": n.get("type"), "from": n.get("fromName"), "date": n.get("createdAt"),
             "read": bool(n.get("read"))} for n in notes[:10]]})

    scales = data.get("scales")
    if scales is None:
        out["balances"] = None
    else:
        items = []
        for s in scales:
            # Mêmes délais que Studio : 90 s écran allumé, 11 min en veille.
            limit = 660 if s.get("power_state") == "screen_off" else 90
            items.append({"name": s.get("display_name") or "TigerScale",
                          "online": now - _seen(s.get("last_heartbeat_at")) < limit,
                          "last_seen": s.get("last_heartbeat_at"), "battery": s.get("battery_percent"),
                          "firmware": s.get("fw_version")})
        out["balances"] = (sum(i["online"] for i in items), {"scales": items})
    return out


# clé → (nom, icône)
CORE_ACCOUNT_SENSORS = {
    "listes": ("TigerTag listes", "mdi:format-list-checks"),
    "panier": ("TigerTag panier", "mdi:cart"),
    "favoris": ("TigerTag favoris", "mdi:star"),
    "balances": ("TigerTag balances en ligne", "mdi:scale"),
}

SOCIAL_ACCOUNT_SENSORS = {
    "tigersquad": ("TigerTag TigerSquad", "mdi:shield-star"),
    "xp": ("TigerTag XP", "mdi:star-four-points"),
    "puces": ("TigerTag puces", "mdi:nfc-variant"),
    "puces_certifiees": ("TigerTag puces certifiées", "mdi:check-decagram"),
    "soutien": ("TigerTag soutien", "mdi:hand-heart"),
    "trophees": ("TigerTag trophées", "mdi:trophy"),
    "amis": ("TigerTag amis", "mdi:account-group"),
    "demandes_ami": ("TigerTag demandes d'ami", "mdi:account-plus"),
    "notifications": ("TigerTag notifications", "mdi:bell"),
}

ACCOUNT_SENSORS = {**CORE_ACCOUNT_SENSORS, **SOCIAL_ACCOUNT_SENSORS}
NUMERIC_ACCOUNT_SENSORS = frozenset(k for k in ACCOUNT_SENSORS if k != "tigersquad")

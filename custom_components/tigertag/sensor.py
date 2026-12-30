"""Entités Sensor TigerTag — une par bobine + statistiques globales."""
from __future__ import annotations

import logging
import time
from typing import Any

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity, SensorStateClass
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import EntityCategory, UnitOfMass
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.update_coordinator import CoordinatorEntity
from homeassistant.util import dt as dt_util

from .account import (
    ACCOUNT_SENSORS,
    CORE_ACCOUNT_SENSORS,
    NUMERIC_ACCOUNT_SENSORS,
    SOCIAL_ACCOUNT_SENSORS,
    summaries,
)
from .bambu import resolve_tray_type
from .const import DOMAIN
from .coordinator import TigerTagDataUpdateCoordinator
from .helpers import (
    clean_value,
    container_list,
    loaded_link,
    quest_state,
    reorder_list,
    resolve_reference,
    resolve_spool,
    rgb_hex,
    safe_http_url,
    slot_label,
    slot_mismatch,
    spool_display_name,
    spool_tier,
    spool_weight,
    studio_printers_summary,
    suggest_spools,
)

_LOGGER = logging.getLogger(__name__)

INTEGRATION_VERSION = "3.10.0b17"

_DIAGNOSTIC_ACCOUNT_SENSORS = frozenset({"balances", "puces", "puces_certifiees", "soutien"})


def device_info(entry: ConfigEntry) -> DeviceInfo:
    """Appareil principal TigerTag (inventaire, bobines, stock)."""
    return DeviceInfo(
        identifiers={(DOMAIN, entry.entry_id)},
        name="TigerTag Studio",
        manufacturer="TigerTag Project",
        model="Inventory Manager",
        sw_version=INTEGRATION_VERSION,
        configuration_url="https://tigersystem.io",
    )


def social_device_info(entry: ConfigEntry) -> DeviceInfo:
    """Sous-appareil TigerTag dédié à la partie sociale et gamification."""
    return DeviceInfo(
        identifiers={(DOMAIN, f"{entry.entry_id}_social")},
        name="TigerTag Social",
        manufacturer="TigerTag Project",
        model="TigerSquad & Social",
        sw_version=INTEGRATION_VERSION,
        configuration_url="https://tigersystem.io",
    )


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    """Crée les capteurs ; une nouvelle bobine ajoute son capteur sans redémarrage."""
    coordinator: TigerTagDataUpdateCoordinator = entry.runtime_data
    known_uids: set[str] = set()

    entities: list[SensorEntity] = [
        TigerTagStatsSensor(coordinator, entry),
        TigerTagReorderSensor(coordinator, entry),
        TigerTagStockValueSensor(coordinator, entry),
        *(TigerTagAccountSensor(coordinator, entry, key) for key in CORE_ACCOUNT_SENSORS),
    ]
    if coordinator.social_enabled:
        entities.append(TigerTagQuestsSensor(coordinator, entry))
        entities.extend(TigerTagAccountSensor(coordinator, entry, key) for key in SOCIAL_ACCOUNT_SENSORS)
    async_add_entities(entities)

    @callback
    def _add_new_spools() -> None:
        inventory = (coordinator.data or {}).get("inventory") or {}
        new = [
            TigerTagSpoolSensor(coordinator, entry, uid, known_uids)
            for uid in inventory if uid not in known_uids
        ]
        known_uids.update(s.uid for s in new)
        if new:
            async_add_entities(new)

    entry.async_on_unload(coordinator.async_add_listener(_add_new_spools))
    _add_new_spools()


def spool_svg(color: str) -> str:
    """Illustration SVG d'une bobine teintée (TigerTag sans image produit)."""
    cc = color.replace("#", "%23")
    ellipse = "M0-63C35-63 63-35 63 0 63 35 35 63 0 63-35 63-63 35-63 0-63-35-35-63 0-63z"
    return (
        "data:image/svg+xml,"
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-140 -60 515 620" preserveAspectRatio="xMidYMid meet">'
        f'<path fill="%23343434" d="{ellipse}" transform="matrix(.588,0,0,3.948,197,250)"/>'
        f'<path fill="{cc}" d="{ellipse}" transform="matrix(.382,0,0,3.462,197,250)"/>'
        f'<path fill="{cc}" d="M-38-65H38V65H-38z" transform="matrix(2.074,0,0,3.358,117,250)"/>'
        f'<path fill="%23343434" d="{ellipse}" transform="matrix(.588,0,0,3.948,37,250)"/>'
        f'<path fill="%23111111" d="{ellipse}" transform="matrix(.244,0,0,1.636,37,250)"/>'
        "</svg>"
    )


class TigerTagSpoolSensor(CoordinatorEntity[TigerTagDataUpdateCoordinator], SensorEntity):
    """
    Bobine de filament. Valeur : poids net disponible (g).
    entity_id stable : sensor.tigertag_{uid_minuscule}.
    """

    _attr_has_entity_name            = False
    _attr_state_class                = SensorStateClass.MEASUREMENT
    _attr_native_unit_of_measurement = UnitOfMass.GRAMS
    _attr_icon                       = "mdi:printer-3d-nozzle"

    def __init__(self, coordinator, entry: ConfigEntry, uid: str, known_uids: set[str]) -> None:
        super().__init__(coordinator)
        self.uid         = uid
        self._known_uids = known_uids
        self._attr_unique_id   = f"tigertag_sensor_{uid}"
        self._attr_device_info = device_info(entry)
        self.entity_id         = f"sensor.tigertag_{uid.lower()}"
        self._refresh_cache()

    # ── Cycle de vie ─────────────────────────────────────────────────────────

    @callback
    def _handle_coordinator_update(self) -> None:
        if resolve_spool(self.coordinator, self.uid) is None:
            _LOGGER.debug("Bobine %s absente de l'inventaire — suppression du capteur", self.uid)
            self._known_uids.discard(self.uid)
            registry = er.async_get(self.hass)
            if registry.async_get(self.entity_id):
                registry.async_remove(self.entity_id)
            else:
                self.hass.async_create_task(self.async_remove(force_remove=True))
            return
        self._refresh_cache()
        super()._handle_coordinator_update()

    def _refresh_cache(self) -> None:
        """Calcule nom / valeur / image / attributs une fois par mise à jour."""
        d = resolve_spool(self.coordinator, self.uid) or {}
        ref = lambda kind, key: resolve_reference(self.coordinator, kind, d.get(key))  # noqa: E731
        brand = ref("brand", "id_brand")
        color = rgb_hex(d) or "#888888"
        image = safe_http_url(d.get("url_img"))
        tier  = spool_tier(d) if d else "TigerTag"
        weight = spool_weight(d)
        threshold = self.coordinator.low_stock_threshold

        self._attr_name          = spool_display_name(d, brand, self.uid)
        self._attr_native_value  = weight
        self._attr_entity_picture = image or spool_svg(color)

        rack = ((self.coordinator.data or {}).get("racks") or {}).get(d.get("rack_id") or "", {})
        level, position = d.get("spool_level"), d.get("spool_position")
        link = loaded_link(d, (self.coordinator.data or {}).get("printer_links") or [])

        tray = None if d.get("rack_id") else self.coordinator.get_location(self.uid)
        tray_state = self.coordinator.hass.states.get(tray) if tray else None
        mismatch = slot_mismatch(
            d, ref("material", "id_material"), tray_state.attributes,
            resolve_tray_type(self.coordinator, d, quiet=True),
        ) if tray_state else None
        # Juste après une assignation, l'imprimante n'a pas encore reçu la bobine : pas d'alerte
        # tant qu'elle ne l'a pas affichée une fois
        if self.uid in self.coordinator.settling:
            if mismatch:
                mismatch = None
            elif tray_state and tray_state.attributes.get("type") and not tray_state.attributes.get("empty"):
                self.coordinator.settling.discard(self.uid)
        if mismatch:
            mismatch["suggestions"] = suggest_spools(self.coordinator, self.uid, mismatch)

        attrs: dict[str, Any] = {
            # Identification
            "uid":          self.uid,
            "brand":        brand,
            "material":     ref("material", "id_material"),
            "type":         ref("type", "id_type"),
            "tier":         tier,
            "tag_type":     tier,
            "is_plus":      tier in ("TigerTag+", "TigerData+"),
            "is_digital":   tier.startswith("TigerData"),
            "id_product":   d.get("id_product"),
            "has_twin":     bool(d.get("twin_tag_uid")),
            "twin_uid":     clean_value(d.get("twin_tag_uid")),
            # Apparence
            "series":       clean_value(d.get("series")),
            "product_name": clean_value(d.get("name") or d.get("color_name")),
            "color_name":   clean_value(d.get("color_name") or d.get("name") or d.get("message")),
            "color_hex":    color,
            "color_hex2":   rgb_hex(d, "2"),
            "color_hex3":   rgb_hex(d, "3"),
            "online_color_list": [c for c in (d.get("online_color_list") or []) if isinstance(c, str)],
            "online_color_type": d.get("online_color_type"),
            "aspect1":      ref("aspect", "id_aspect1") or ref("aspect", "id_aspect"),
            "aspect2":      ref("aspect", "id_aspect2"),
            "emoji":        clean_value(d.get("emoji")),
            "message":      clean_value(d.get("message")),
            # Spécifications
            "diameter":         ref("diameter", "data1"),
            "capacity_gr":      d.get("measure_gr") or d.get("measure") or d.get("capacity"),
            "container_weight": d.get("container_weight"),
            "container_id":     clean_value(d.get("container_id")),
            "low_stock":        weight is not None and 0 <= weight < threshold,
            # Paramètres d'impression
            "nozzle_temp_min": d.get("data2"),
            "nozzle_temp_max": d.get("data3"),
            "dry_temp":        d.get("data4"),
            "dry_time_hours":  d.get("data5"),
            "bed_temp_min":    d.get("data6"),
            "bed_temp_max":    d.get("data7"),
            "td":              d.get("TD"),
            # Badges
            "is_refill":   bool(d.get("info1")),
            "is_recycled": bool(d.get("info2")),
            "is_filled":   bool(d.get("info3")),
            # Produit
            "sku":     clean_value(d.get("sku")),
            "barcode": clean_value(d.get("barcode")),
            "img_url": self._attr_entity_picture,
            # Liens (http/https uniquement)
            "link_youtube": safe_http_url(d.get("LinkYoutube")),
            "link_msds":    safe_http_url(d.get("LinkMSDS")),
            "link_tds":     safe_http_url(d.get("LinkTDS")),
            "link_rohs":    safe_http_url(d.get("LinkROHS")),
            "link_reach":   safe_http_url(d.get("LinkREACH")),
            "link_food":    safe_http_url(d.get("LinkFOOD")),
            "link_tips":    safe_http_url(d.get("LinkTIPS")),
            # Profil filament Bambu persisté
            "bambu_profile_idx": self.coordinator.get_spool_profile(self.uid),
            # Dates
            "updated_at":  d.get("updated_at") if isinstance(d.get("updated_at"), str) else None,
            "last_update": d.get("last_update"),
            # Emplacement (rack et AMS sont exclusifs)
            "ams_location":  tray,
            # Ce que voit l'imprimante quand cela contredit la bobine
            "slot_mismatch": mismatch,
            "rack_id":       d.get("rack_id"),
            "rack_name":     rack.get("name"),
            "rack_level":    d.get("spool_level"),     # 0-based (A = 0)
            "rack_position": d.get("spool_position"),  # 0-based (1 = 0)
            "rack_depth":    d.get("spool_depth"),     # 0 = devant
            "rack_slot":     slot_label(rack, level, position, d.get("spool_depth") or 0)
                             if rack and level is not None and position is not None else None,
            # Imprimante déclarée dans Studio (lecture seule)
            "loaded_in":     link.get("label"),
            # Place de rack quittée pour l'imprimante : la carte y dessine un fantôme
            "loaded_from":   None if d.get("rack_id") else link.get("from_rack"),
        }
        # None exclu ; 0 et False conservés (rack_level=0 est valide)
        self._attr_extra_state_attributes = {k: v for k, v in attrs.items() if v is not None}


class TigerTagStatsSensor(CoordinatorEntity[TigerTagDataUpdateCoordinator], SensorEntity):
    """
    Statistiques globales — valeur : nombre de bobines uniques (twins dédupliqués).
    entity_id : sensor.tigertag_statistiques
    """

    _attr_has_entity_name = False
    _attr_icon            = "mdi:printer-3d-nozzle"
    _attr_state_class     = SensorStateClass.MEASUREMENT
    _attr_name            = "Statistiques"
    # Listes volumineuses : inutiles dans l'historique (limite de 16 Ko)
    _unrecorded_attributes = frozenset({"racks", "containers", "bambu_profiles", "low_stock_uids", "ui_settings", "printer_slots", "studio_printers"})

    def __init__(self, coordinator, entry: ConfigEntry) -> None:
        super().__init__(coordinator)
        self._attr_unique_id   = f"tigertag_stats_{entry.entry_id}"
        self._attr_device_info = device_info(entry)
        self.entity_id         = "sensor.tigertag_statistiques"
        self._compute()

    @callback
    def _handle_coordinator_update(self) -> None:
        self._compute()
        super()._handle_coordinator_update()

    def _compute(self) -> None:
        data      = self.coordinator.data or {}
        inventory = data.get("inventory") or {}
        thr       = self.coordinator.low_stock_threshold

        seen: set[str] = set()
        count_unique = count_in_rack = count_ams = count_no_loc = count_low = count_refill = twin_pairs = count_single = count_digital = 0
        total_weight = weight_twin = weight_single = total_capacity = 0.0
        low_uids: list[str] = []

        for uid, spool in inventory.items():
            if uid in seen:
                continue
            seen.add(uid)
            count_unique += 1
            twin_uid = spool.get("twin_tag_uid")
            twin_spool = inventory.get(twin_uid) if twin_uid else None
            if twin_uid:
                seen.add(twin_uid)
                twin_pairs += 1
            else:
                count_single += 1

            w = spool_weight(spool)
            if w is None and twin_spool:
                w = spool_weight(twin_spool)
            w = w or 0.0
            total_weight += w
            if twin_uid:
                weight_twin += w
            else:
                weight_single += w

            cap = spool.get("measure_gr") or spool.get("measure") or spool.get("capacity") or 0
            try:
                total_capacity += float(cap)
            except (TypeError, ValueError):
                pass

            if spool.get("rack_id") or (twin_spool and twin_spool.get("rack_id")):
                count_in_rack += 1
            elif self.coordinator.get_location(uid) or (twin_uid and self.coordinator.get_location(twin_uid)):
                count_ams += 1
            else:
                count_no_loc += 1
            if 0 <= w < thr:
                count_low += 1
                low_uids.append(uid)
            if spool.get("info1"):
                count_refill += 1
            if spool_tier(spool).startswith("TigerData"):
                count_digital += 1

        fill_pct = round((total_weight / total_capacity) * 100, 1) if total_capacity > 0 else 0.0
        self._attr_native_value = count_unique
        attrs: dict[str, Any] = {
            "count_unique":        count_unique,
            "count_total_tags":    len(inventory),
            "count_twin_pairs":    twin_pairs,
            "count_single":        count_single,
            "count_in_rack":       count_in_rack,
            "count_in_ams":        count_ams,
            "count_no_location":   count_no_loc,
            "count_low_stock":     count_low,
            "count_refill":        count_refill,
            "count_digital":       count_digital,
            "low_stock_threshold": thr,
            "low_stock_uids":      low_uids,
            "total_weight_g":      round(total_weight, 1),
            "total_weight_kg":     round(total_weight / 1000, 3),
            "weight_twin_g":       round(weight_twin, 1),
            "weight_twin_kg":      round(weight_twin / 1000, 3),
            "weight_single_g":     round(weight_single, 1),
            "weight_single_kg":    round(weight_single / 1000, 3),
            "total_capacity_g":    round(total_capacity, 1),
            "total_capacity_kg":   round(total_capacity / 1000, 3),
            "fill_percent":        fill_pct,
        }
        if containers := container_list(data.get("references") or {}, data.get("container_overrides")):
            attrs["containers"] = containers
        if data.get("racks"):
            attrs["racks"] = data["racks"]
        if data.get("bambu_profiles"):
            attrs["bambu_profiles"] = data["bambu_profiles"]
        # Noms Studio de chaque slot ha-bambulab, pour que les cartes parlent comme Studio
        attrs["printer_slots"] = data.get("printer_slots") or {}
        attrs["studio_printers"] = studio_printers_summary(data.get("printers") or [], inventory)
        attrs["live"] = self.coordinator.live
        attrs["ui_settings"] = dict(self.coordinator.storage.ui_settings)
        self._attr_extra_state_attributes = attrs


class TigerTagReorderSensor(CoordinatorEntity[TigerTagDataUpdateCoordinator], SensorEntity):
    """Nombre de bobines à racheter d'après les stocks minimum définis dans Studio."""

    _attr_has_entity_name = False
    _attr_icon            = "mdi:cart-outline"
    _attr_name            = "TigerTag à racheter"
    _attr_state_class     = SensorStateClass.MEASUREMENT
    _unrecorded_attributes = frozenset({"products"})

    def __init__(self, coordinator, entry: ConfigEntry) -> None:
        super().__init__(coordinator)
        self._attr_unique_id   = f"tigertag_reorder_{entry.entry_id}"
        self._attr_device_info = device_info(entry)
        self.entity_id         = "sensor.tigertag_a_racheter"
        self._compute()

    @callback
    def _handle_coordinator_update(self) -> None:
        self._compute()
        super()._handle_coordinator_update()

    def _compute(self) -> None:
        data = self.coordinator.data or {}
        products = reorder_list(data.get("inventory") or {}, data.get("products") or {})
        self._attr_native_value = sum(p["missing"] for p in products)
        self._attr_extra_state_attributes = {"products": products}

    @property
    def available(self) -> bool:
        return super().available and (self.coordinator.data or {}).get("products") is not None


class TigerTagStockValueSensor(CoordinatorEntity[TigerTagDataUpdateCoordinator], SensorEntity):
    """Valeur HT du stock restant, calculée par le serveur TigerTag."""

    _attr_has_entity_name = False
    _attr_icon            = "mdi:cash-multiple"
    _attr_name            = "TigerTag valeur du stock"
    _attr_device_class    = SensorDeviceClass.MONETARY
    _attr_state_class     = SensorStateClass.TOTAL

    def __init__(self, coordinator, entry: ConfigEntry) -> None:
        super().__init__(coordinator)
        self._attr_unique_id   = f"tigertag_stock_value_{entry.entry_id}"
        self._attr_device_info = device_info(entry)
        self.entity_id         = "sensor.tigertag_valeur_stock"

    @property
    def _stats(self) -> dict[str, Any]:
        return (self.coordinator.data or {}).get("stats") or {}

    @property
    def native_value(self) -> float | None:
        value = self._stats.get("valueHt")
        return round(float(value), 2) if isinstance(value, (int, float)) else None

    @property
    def native_unit_of_measurement(self) -> str:
        return str(self._stats.get("currency") or "EUR")

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        stats = self._stats
        attrs = {"materials_priced": stats.get("materialsPriced"),
                 "materials_unpriced": stats.get("materialsUnpriced")}
        return {k: v for k, v in attrs.items() if v is not None}


class TigerTagQuestsSensor(CoordinatorEntity[TigerTagDataUpdateCoordinator], SensorEntity):
    """Missions du jour accomplies, série et niveau TigerSquad (lecture seule)."""

    _attr_has_entity_name = False
    _attr_icon            = "mdi:flag-checkered"
    _attr_name            = "TigerTag quêtes"
    _unrecorded_attributes = frozenset({"missions"})

    def __init__(self, coordinator, entry: ConfigEntry) -> None:
        super().__init__(coordinator)
        self._attr_unique_id   = f"tigertag_quests_{entry.entry_id}"
        self._attr_device_info = social_device_info(entry)
        self.entity_id         = "sensor.tigertag_quetes"
        self._compute()

    @callback
    def _handle_coordinator_update(self) -> None:
        self._compute()
        super()._handle_coordinator_update()

    def _compute(self) -> None:
        data = self.coordinator.data or {}
        quest = quest_state(data.get("daily_quest") or {}, data.get("references") or {}, dt_util.now())
        self._attr_native_value = quest.pop("done")
        squad_summary = (data.get("account_summaries") or {}).get("tigersquad")
        squad_attrs = squad_summary[1] if squad_summary else {}
        squad = data.get("squad") or {}
        attrs = {
            **quest,
            "squad_tier": squad.get("tier"),
            "squad_xp": squad.get("xp"),
            "squad_badge": squad_attrs.get("badge"),
            "photo_url": squad_attrs.get("photo_url"),
            "color": squad_attrs.get("color"),
            "display_name": squad_attrs.get("display_name"),
        }
        self._attr_extra_state_attributes = {k: v for k, v in attrs.items() if v is not None}

    @property
    def available(self) -> bool:
        return super().available and (self.coordinator.data or {}).get("daily_quest") is not None


class TigerTagAccountSensor(CoordinatorEntity[TigerTagDataUpdateCoordinator], SensorEntity):
    """Une donnée du compte TigerTag (voir `account.ACCOUNT_SENSORS`)."""

    _attr_has_entity_name = False
    # Listes volumineuses : inutiles dans l'historique (limite de 16 Ko)
    _unrecorded_attributes = frozenset({"album", "lists", "products", "latest", "names", "people", "scales"})

    def __init__(self, coordinator, entry: ConfigEntry, key: str) -> None:
        super().__init__(coordinator)
        self._key = key
        self._attr_name, self._attr_icon = ACCOUNT_SENSORS[key]
        if key in NUMERIC_ACCOUNT_SENSORS:
            self._attr_state_class = SensorStateClass.MEASUREMENT
        if key in _DIAGNOSTIC_ACCOUNT_SENSORS:
            self._attr_entity_category = EntityCategory.DIAGNOSTIC
        self._attr_unique_id   = f"tigertag_{key}_{entry.entry_id}"
        self._attr_device_info = social_device_info(entry) if key in SOCIAL_ACCOUNT_SENSORS else device_info(entry)
        self.entity_id         = f"sensor.tigertag_{key}"
        self._compute()

    @callback
    def _handle_coordinator_update(self) -> None:
        self._compute()
        super()._handle_coordinator_update()

    def _compute(self) -> None:
        data = self.coordinator.data or {}
        cached = data.get("account_summaries")
        if cached is None:
            cached = summaries(data, time.time())
        result = cached.get(self._key)
        self._missing = result is None
        state, attrs = result or (None, {})
        self._attr_native_value = state
        self._attr_extra_state_attributes = {k: v for k, v in attrs.items() if v is not None}

    @property
    def available(self) -> bool:
        return super().available and not self._missing

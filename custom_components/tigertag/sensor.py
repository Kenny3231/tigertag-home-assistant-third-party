"""Entités Sensor TigerTag — une par bobine + statistiques globales."""
from __future__ import annotations

import logging
from typing import Any

from homeassistant.components.sensor import SensorEntity, SensorStateClass
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import UnitOfMass
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import DOMAIN
from .coordinator import TigerTagDataUpdateCoordinator
from .helpers import (
    clean_value,
    resolve_reference,
    resolve_spool,
    rgb_hex,
    safe_http_url,
    spool_display_name,
    spool_tier,
    spool_weight,
)

_LOGGER = logging.getLogger(__name__)

INTEGRATION_VERSION = "3.0.0"


def device_info(entry: ConfigEntry) -> DeviceInfo:
    """Appareil unique auquel toutes les entités TigerTag sont rattachées."""
    return DeviceInfo(
        identifiers={(DOMAIN, entry.entry_id)},
        name="TigerTag Studio",
        manufacturer="TigerTag Project",
        model="Inventory Manager",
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

    async_add_entities([TigerTagStatsSensor(coordinator, entry)])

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
            "capacity_gr":      d.get("measure_gr") or d.get("measure"),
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
            "ams_location":  None if d.get("rack_id") else self.coordinator.get_location(self.uid),
            "rack_id":       d.get("rack_id"),
            "rack_name":     ((self.coordinator.data or {}).get("racks") or {}).get(d.get("rack_id") or "", {}).get("name"),
            "rack_level":    d.get("spool_level"),     # 0-based (A = 0)
            "rack_position": d.get("spool_position"),  # 0-based (1 = 0)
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
        count_unique = count_ams = count_no_loc = count_low = count_refill = twin_pairs = count_digital = 0
        total_weight = 0.0
        low_uids: list[str] = []

        for uid, spool in inventory.items():
            if uid in seen:
                continue
            seen.add(uid)
            count_unique += 1
            if spool.get("twin_tag_uid"):
                seen.add(spool["twin_tag_uid"])
                twin_pairs += 1

            w = spool_weight(spool) or 0.0
            total_weight += w
            if spool.get("rack_id"):
                pass
            elif self.coordinator.get_location(uid):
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

        self._attr_native_value = count_unique
        attrs: dict[str, Any] = {
            "count_unique":        count_unique,
            "count_total_tags":    len(inventory),
            "count_twin_pairs":    twin_pairs,
            "count_in_ams":        count_ams,
            "count_no_location":   count_no_loc,
            "count_low_stock":     count_low,
            "count_refill":        count_refill,
            "count_digital":       count_digital,
            "low_stock_threshold": thr,
            "low_stock_uids":      low_uids,
            "total_weight_g":      round(total_weight, 1),
            "total_weight_kg":     round(total_weight / 1000, 3),
        }
        if data.get("racks"):
            attrs["racks"] = data["racks"]
        if data.get("bambu_profiles"):
            attrs["bambu_profiles"] = data["bambu_profiles"]
        self._attr_extra_state_attributes = attrs

"""Entités Number (poids modifiable) pour TigerTag."""
from __future__ import annotations

import logging

from homeassistant.components.number import NumberEntity, NumberMode
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import UnitOfMass
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .coordinator import TigerTagDataUpdateCoordinator
from .helpers import resolve_reference, resolve_spool, spool_display_name, spool_weight
from .sensor import device_info

_LOGGER = logging.getLogger(__name__)


async def async_setup_entry(
    hass: HomeAssistant,
    entry: ConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    """Crée une entité Number par bobine (ajout dynamique sans redémarrage)."""
    coordinator: TigerTagDataUpdateCoordinator = entry.runtime_data
    known_uids: set[str] = set()

    @callback
    def _add_new_spools() -> None:
        inventory = (coordinator.data or {}).get("inventory") or {}
        new = [
            TigerTagSpoolNumber(coordinator, entry, uid, known_uids)
            for uid in inventory if uid not in known_uids
        ]
        known_uids.update(n.uid for n in new)
        if new:
            async_add_entities(new)

    entry.async_on_unload(coordinator.async_add_listener(_add_new_spools))
    _add_new_spools()


class TigerTagSpoolNumber(CoordinatorEntity[TigerTagDataUpdateCoordinator], NumberEntity):
    """Poids net modifiable d'une bobine (les métadonnées sont sur le capteur)."""

    _attr_has_entity_name            = False
    _attr_native_unit_of_measurement = UnitOfMass.GRAMS
    _attr_icon                       = "mdi:weight-gram"
    _attr_native_min_value           = 0
    _attr_native_max_value           = 10_000
    _attr_native_step                = 1
    _attr_mode                       = NumberMode.BOX

    def __init__(self, coordinator, entry: ConfigEntry, uid: str, known_uids: set[str]) -> None:
        super().__init__(coordinator)
        self.uid         = uid
        self._known_uids = known_uids
        self._attr_unique_id   = f"tigertag_number_{uid}"
        self._attr_device_info = device_info(entry)
        self.entity_id         = f"number.tigertag_{uid.lower()}"
        self._refresh_cache()

    @callback
    def _handle_coordinator_update(self) -> None:
        if resolve_spool(self.coordinator, self.uid) is None:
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
        spool = resolve_spool(self.coordinator, self.uid) or {}
        brand = resolve_reference(self.coordinator, "brand", spool.get("id_brand"))
        self._attr_name         = spool_display_name(spool, brand, self.uid)
        self._attr_native_value = spool_weight(spool)

    async def async_set_native_value(self, value: float) -> None:
        from .services import async_update_weight   # import tardif (évite un cycle)
        await async_update_weight(self.coordinator, self.uid, int(value))

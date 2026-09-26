"""DataUpdateCoordinator pour TigerTag — Firebase."""
from __future__ import annotations

import logging
from datetime import timedelta
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ConfigEntryAuthFailed
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

from .api import (
    TigerTagApiClient,
    TigerTagApiClientAuthenticationError,
    TigerTagApiClientError,
)
from .const import (
    CONF_LOW_STOCK_THRESHOLD,
    CONF_REFRESH_TOKEN,
    CONF_SCAN_INTERVAL,
    DEFAULT_LOW_STOCK_THRESHOLD,
    DEFAULT_SCAN_INTERVAL,
    DOMAIN,
    MIN_SCAN_INTERVAL,
)
from .storage import TigerTagStorage

_LOGGER = logging.getLogger(__name__)


class TigerTagDataUpdateCoordinator(DataUpdateCoordinator[dict[str, Any]]):
    """
    Coordinator central — expose coordinator.data :
    {
        "inventory":  { UID: spool_dict },          # index O(1), UID majuscule
        "racks":      { rack_id: rack_dict },
        "references": { "brand": [...], ... },
        "locations":  { UID: "sensor.p2s_ams_1_emplacement_1" },
        "bambu_profiles": { device_id: {...} },
        "low_stock_threshold": 250,
    }
    """

    config_entry: ConfigEntry

    def __init__(self, hass: HomeAssistant, client: TigerTagApiClient, entry: ConfigEntry) -> None:
        self.client  = client
        self.storage = TigerTagStorage(hass)
        self._twins_fixed: set[str] = set()   # twins déjà réalignés dans Firestore

        interval = max(MIN_SCAN_INTERVAL, int(entry.options.get(CONF_SCAN_INTERVAL, DEFAULT_SCAN_INTERVAL)))
        super().__init__(
            hass,
            _LOGGER,
            name=DOMAIN,
            config_entry=entry,
            update_interval=timedelta(minutes=interval),
        )

    # ── Options ─────────────────────────────────────────────────────────────

    @property
    def low_stock_threshold(self) -> int:
        return int(self.config_entry.options.get(CONF_LOW_STOCK_THRESHOLD, DEFAULT_LOW_STOCK_THRESHOLD))

    # ── Init ────────────────────────────────────────────────────────────────

    async def async_setup(self) -> None:
        """Charge le stockage local (références, emplacements AMS, profils)."""
        await self.storage.async_load()

    def _persist_rotated_token(self) -> None:
        """Si Firebase a fait tourner le refresh token, on met à jour la config entry."""
        token = self.client.refresh_token
        if token and token != self.config_entry.data.get(CONF_REFRESH_TOKEN):
            self.hass.config_entries.async_update_entry(
                self.config_entry, data={**self.config_entry.data, CONF_REFRESH_TOKEN: token},
            )

    # ── Raccourcis storage ──────────────────────────────────────────────────

    def get_location(self, uid: str) -> str | None:
        return self.storage.get_location(uid)

    async def async_set_location(self, uid: str, entity_id: str | None) -> None:
        await self.storage.async_set_location(uid, entity_id)

    def get_spool_profile(self, uid: str) -> str | None:
        return self.storage.get_spool_profile(uid)

    async def async_set_spool_profile(self, uid: str, tray_info_idx: str | None) -> None:
        await self.storage.async_set_spool_profile(uid, tray_info_idx)

    def push_local_state(self) -> None:
        """Pousse immédiatement l'état local (emplacements AMS) vers les entités."""
        if self.data is not None:
            self.async_set_updated_data({**self.data, "locations": dict(self.storage.locations)})

    # ── Boucle principale ───────────────────────────────────────────────────

    async def _async_update_data(self) -> dict[str, Any]:
        try:
            await self._refresh_references_if_needed()
            inventory = await self.client.get_inventory()
            racks     = await self.client.get_racks()
        except TigerTagApiClientAuthenticationError as exc:
            raise ConfigEntryAuthFailed(
                "Session TigerTag expirée — reconnectez-vous depuis Paramètres → Appareils et services"
            ) from exc
        except TigerTagApiClientError as exc:
            raise UpdateFailed(f"Mise à jour TigerTag échouée : {exc}") from exc

        self._persist_rotated_token()
        self._align_twins(inventory)

        return {
            "inventory":      inventory,
            "racks":          racks,
            "references":     self.storage.references,
            "locations":      dict(self.storage.locations),
            "bambu_profiles": (self.data or {}).get("bambu_profiles", {}),
            "low_stock_threshold": self.low_stock_threshold,
        }

    async def _refresh_references_if_needed(self) -> None:
        if not self.storage.references_are_stale():
            return
        try:
            refs = await self.client.get_references()
            await self.storage.async_save_references(refs)
        except TigerTagApiClientError as err:
            _LOGGER.warning("Références non mises à jour (cache conservé) : %s", err)

    def _align_twins(self, inventory: dict[str, dict[str, Any]]) -> None:
        """
        Un twin sans rack alors que sa jumelle est rangée : on aligne en mémoire
        et on corrige Firestore une seule fois par twin (tâche suivie par HA).
        """
        fixes: list[tuple[str, str, int | None, int | None]] = []
        for spool in inventory.values():
            twin_uid = spool.get("twin_tag_uid")
            twin = inventory.get(twin_uid) if twin_uid else None
            if not twin or not spool.get("rack_id") or twin.get("rack_id"):
                continue
            twin["rack_id"]        = spool["rack_id"]
            twin["spool_level"]    = spool.get("spool_level")
            twin["spool_position"] = spool.get("spool_position")
            if twin_uid not in self._twins_fixed:
                self._twins_fixed.add(twin_uid)
                fixes.append((twin["_doc_id"], spool["rack_id"],
                              spool.get("spool_level"), spool.get("spool_position")))

        if not fixes:
            return

        async def _apply() -> None:
            for doc_id, rack_id, level, position in fixes:
                try:
                    await self.client.set_racks([doc_id], rack_id, level, position)
                    _LOGGER.info("Twin %s réaligné sur le rack %s", doc_id, rack_id)
                except (TigerTagApiClientError, ValueError) as err:
                    _LOGGER.warning("Réalignement du twin %s échoué : %s", doc_id, err)

        self.config_entry.async_create_background_task(
            self.hass, _apply(), f"{DOMAIN}_align_twins",
        )

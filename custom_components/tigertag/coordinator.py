"""DataUpdateCoordinator pour TigerTag — Firebase."""
from __future__ import annotations

import asyncio
import logging
import time
from datetime import timedelta
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ConfigEntryAuthFailed
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

from .account import summaries
from .api import (
    TigerTagApiClient,
    TigerTagApiClientAuthenticationError,
    TigerTagApiClientError,
)
from .const import (
    ACCOUNT_INTERVAL,
    CONF_ENABLE_SOCIAL,
    CONF_LOW_STOCK_THRESHOLD,
    CONF_REFRESH_TOKEN,
    CONF_SCAN_INTERVAL,
    DEFAULT_ENABLE_SOCIAL,
    DEFAULT_LOW_STOCK_THRESHOLD,
    DEFAULT_SCAN_INTERVAL,
    DOMAIN,
    EVENT_FRIEND_REQUEST,
    EVENT_NEW_TROPHY,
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
        self._failed_optional: set[str] = set()
        self._account_at = 0.0
        self._twins_fixed: set[str] = set()   # twins déjà réalignés dans Firestore (rack)
        self._twins_weight_fixed: set[str] = set()   # twins déjà réalignés (poids)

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

    @property
    def social_enabled(self) -> bool:
        return bool(self.config_entry.options.get(CONF_ENABLE_SOCIAL, DEFAULT_ENABLE_SOCIAL))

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
        social = self.social_enabled
        try:
            await self._refresh_references_if_needed()
            inventory, racks = await asyncio.gather(
                self.client.get_inventory(),
                self.client.get_racks(),
            )
        except TigerTagApiClientAuthenticationError as exc:
            raise ConfigEntryAuthFailed(
                "Session TigerTag expirée — reconnectez-vous depuis Paramètres → Appareils et services"
            ) from exc
        except TigerTagApiClientError as exc:
            raise UpdateFailed(f"Mise à jour TigerTag échouée : {exc}") from exc

        # Données rapides (chaque cycle) en parallèle
        fast_keys = ("printer_links", "scales")
        fast_vals = await asyncio.gather(
            self._optional("printer_links", self.client.get_printer_links),
            self._optional("scales", self.client.get_scales),
        )
        extras: dict[str, Any] = dict(zip(fast_keys, fast_vals))

        # Données lentes (toutes les 15 min) en parallèle : limite la charge Firestore
        prev = self.data or {}
        slow_due = prev.get("account") is None or time.monotonic() - self._account_at >= ACCOUNT_INTERVAL
        if slow_due:
            slow_tasks: list[tuple[str, Any]] = [
                ("products", self._optional("products", self.client.get_products)),
                ("stats", self._optional("stats", self.client.get_stats)),
                ("container_overrides", self._optional("container_overrides", self.client.get_container_overrides)),
                ("account", self._optional("account", lambda: self.client.get_account(include_social=social))),
            ]
            if social:
                slow_tasks += [
                    ("daily_quest", self._optional("daily_quest", self.client.get_daily_quest)),
                    ("squad", self._optional("squad", self.client.get_squad)),
                ]
            slow_results = dict(zip(
                (k for k, _ in slow_tasks),
                await asyncio.gather(*(coro for _, coro in slow_tasks)),
            ))
            account = self._merge_account(prev.get("account"), slow_results.pop("account") or {})
            extras.update(slow_results)
            if not social:
                extras.setdefault("daily_quest", None)
                extras.setdefault("squad", None)
            self._account_at = time.monotonic()
        else:
            for k in ("products", "stats", "container_overrides", "daily_quest", "squad"):
                extras[k] = prev.get(k)
            account = prev.get("account")

        self._persist_rotated_token()
        self._align_twins(inventory)

        data: dict[str, Any] = {
            **extras,
            "account":        account,
            "inventory":      inventory,
            "racks":          racks,
            "references":     self.storage.references,
            "locations":      dict(self.storage.locations),
            "bambu_profiles": prev.get("bambu_profiles", {}),
            "low_stock_threshold": self.low_stock_threshold,
        }
        # Calculé une seule fois ici pour éviter ×13 recalculs dans les capteurs
        data["account_summaries"] = summaries(data, time.time())
        return data

    async def _optional(self, key: str, fetch) -> Any:
        """Donnée secondaire : un échec garde la valeur précédente sans bloquer l'inventaire."""
        try:
            return await fetch()
        except TigerTagApiClientError as err:
            if key not in self._failed_optional:
                self._failed_optional.add(key)
                _LOGGER.warning("%s indisponible : %s", key, err)
            return (self.data or {}).get(key)

    def _merge_account(self, old: dict | None, fresh: dict) -> dict:
        """Garde la dernière valeur lue d'une partie illisible et signale les nouveautés."""
        merged = dict(old or {})
        merged.update({k: v for k, v in fresh.items() if v is not None})
        for part, event in (("trophies", EVENT_NEW_TROPHY), ("requests", EVENT_FRIEND_REQUEST)):
            if (old or {}).get(part) is None:   # première lecture : rien n'est « nouveau »
                continue
            known = {item["id"] for item in old[part]}
            for item in merged[part]:
                if item["id"] not in known:
                    card = (merged.get("cards") or {}).get(item["id"]) or {}
                    name = item.get("displayName") or card.get("name") or item["id"]
                    if isinstance(name, dict):
                        name = name.get("fr") or name.get("en")
                    self.hass.bus.async_fire(event, {"id": item["id"], "name": name})
        return merged

    async def _refresh_references_if_needed(self) -> None:
        social = self.social_enabled
        if not self.storage.references_are_stale(include_social=social):
            return
        try:
            refs = await self.client.get_references(include_social=social)
            await self.storage.async_save_references(refs)
        except TigerTagApiClientError as err:
            _LOGGER.warning("Références non mises à jour (cache conservé) : %s", err)

    def _align_twins(self, inventory: dict[str, dict[str, Any]]) -> None:
        """
        Réaligne les paires twin désynchronisées (ex. mise à jour partielle par une
        balance ou ancienne app) :
        - rack : un twin sans rack alors que sa jumelle est rangée ;
        - poids : un twin plus ancien (`last_update` strictement inférieur) dont
          `weight_available` diffère de sa jumelle plus récente.
        Chaque correction Firestore n'est tentée qu'une fois par twin (tâche suivie par HA).
        """
        rack_fixes: list[tuple[str, str, int | None, int | None, int | None]] = []
        weight_fixes: list[tuple[str, int]] = []

        for spool in inventory.values():
            twin_uid = spool.get("twin_tag_uid")
            twin = inventory.get(twin_uid) if twin_uid else None
            if not twin:
                continue

            if spool.get("rack_id") and not twin.get("rack_id"):
                twin["rack_id"]        = spool["rack_id"]
                twin["spool_level"]    = spool.get("spool_level")
                twin["spool_position"] = spool.get("spool_position")
                twin["spool_depth"]    = spool.get("spool_depth")
                if twin_uid not in self._twins_fixed:
                    self._twins_fixed.add(twin_uid)
                    rack_fixes.append((twin["_doc_id"], spool["rack_id"],
                                       spool.get("spool_level"), spool.get("spool_position"), spool.get("spool_depth")))

            s_ts, t_ts = spool.get("last_update"), twin.get("last_update")
            s_w, t_w = spool.get("weight_available"), twin.get("weight_available")
            if (
                isinstance(s_ts, (int, float)) and isinstance(t_ts, (int, float))
                and s_ts > t_ts > 0
                and isinstance(s_w, (int, float)) and s_w != t_w
            ):
                twin["weight_available"] = s_w
                twin["last_update"] = s_ts
                if twin_uid not in self._twins_weight_fixed:
                    self._twins_weight_fixed.add(twin_uid)
                    weight_fixes.append((twin["_doc_id"], int(s_w)))

        if not rack_fixes and not weight_fixes:
            return

        async def _apply() -> None:
            for doc_id, rack_id, *place in rack_fixes:
                try:
                    await self.client.set_racks([doc_id], rack_id, *place)
                    _LOGGER.info("Twin %s réaligné sur le rack %s", doc_id, rack_id)
                except (TigerTagApiClientError, ValueError) as err:
                    _LOGGER.warning("Réalignement du twin %s échoué : %s", doc_id, err)
            for doc_id, weight in weight_fixes:
                try:
                    await self.client.set_weight([doc_id], weight)
                    _LOGGER.info("Poids du twin %s réaligné à %d g", doc_id, weight)
                except (TigerTagApiClientError, ValueError) as err:
                    _LOGGER.warning("Réalignement poids du twin %s échoué : %s", doc_id, err)

        self.config_entry.async_create_background_task(
            self.hass, _apply(), f"{DOMAIN}_align_twins",
        )

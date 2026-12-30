"""DataUpdateCoordinator pour TigerTag — Firebase."""
from __future__ import annotations

import asyncio
import logging
import time
from datetime import timedelta
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import CALLBACK_TYPE, HomeAssistant, callback
from homeassistant.exceptions import ConfigEntryAuthFailed
from homeassistant.helpers import device_registry as dr, entity_registry as er
from homeassistant.helpers.event import async_call_later
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed
from homeassistant.loader import async_get_integration

from .account import summaries
from .api import (
    ACCOUNT_LISTS,
    PRODUCT_FIELDS,
    PROFILE_FIELDS,
    STATS_FIELDS,
    TigerTagApiClient,
    TigerTagApiClientAuthenticationError,
    TigerTagApiClientError,
    parse_doc,
    parse_fields,
    parse_inventory_doc,
    parse_item,
    parse_printer_doc,
    parse_rack_doc,
    parse_squad_doc,
)
from . import live
from .helpers import (
    find_firestore_printer_slot,
    is_custom_profile,
    printer_links,
    printer_model,
    printer_slot_names,
)
from .const import (
    ACCOUNT_INTERVAL,
    LISTEN_RETRY_MAX,
    LISTEN_RETRY_MIN,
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

# Données reçues en direct, gardées sur disque avec le point de reprise
_SNAPSHOT_KEYS = (
    "inventory", "racks", "printers", "printer_links", "products", "container_overrides", "stats",
    "daily_quest", "squad", "account",
)
_SNAPSHOT_DELAY = 900   # secondes entre deux écritures ; l'arrêt de HA écrit aussi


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
        self._local_rev = 0
        self.live = False                 # écoute directe de TigerTag établie
        self._cursor = live.Cursor()      # reprise de l'écoute sans tout relire
        self._restored = False            # état repris du disque : rien à lire au démarrage
        self._snapshot_due = False        # écriture du dernier état déjà prévue
        self._version = ""
        self._read_all = False            # relecture complète demandée par l'utilisateur
        self.write_lock = asyncio.Lock()  # une action HA en plusieurs écritures ne se mêle pas à l'écoute
        self.pending_ams: dict[str, CALLBACK_TYPE] = {}   # slot vide → annule l'envoi en attente
        self.settling: set[str] = set()   # bobines tout juste assignées : l'imprimante ne les affiche pas encore
        self.settle_timer: CALLBACK_TYPE | None = None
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
        """Charge le stockage local (références, emplacements AMS, profils, dernier état reçu)."""
        await self.storage.async_load()
        self._version = str((await async_get_integration(self.hass, DOMAIN)).version)
        saved = await self.storage.snapshot_store.async_load()
        try:
            self._restored = bool(saved) and self._restore(saved)
        except (KeyError, TypeError, ValueError, AttributeError) as err:
            _LOGGER.warning("Copie locale TigerTag illisible, relecture complète : %r", err)

    def _restore(self, saved: dict[str, Any]) -> bool:
        """Reprend l'état d'avant l'arrêt ; l'écoute ne demandera que ce qui a changé depuis."""
        # Autre compte, ou autre version (champs lus différents) : on relit tout
        if not self.client.firebase_uid or (saved["uid"], saved["version"]) != (self.client.firebase_uid, self._version):
            return False
        cursor = live.Cursor(saved["targets"], saved["token"], set(saved["docs"]))
        data = {key: saved["data"][key] for key in _SNAPSHOT_KEYS}
        self.client.restore_known(saved["known"])
        if not cursor.token or cursor.targets != self._live_targets():   # option sociale changée
            return False
        self._cursor = cursor
        self.data = {**data, "bambu_profiles": {}}
        return True

    @callback
    def _snapshot(self) -> dict[str, Any]:
        self._snapshot_due = False
        cursor = self._cursor
        return {
            "uid": self.client.firebase_uid, "version": self._version,
            "targets": cursor.targets, "token": cursor.token, "docs": sorted(cursor.docs),
            "known": self.client.known, "data": {key: (self.data or {}).get(key) for key in _SNAPSHOT_KEYS},
        }

    @callback
    def _save_later(self) -> None:
        """Une seule écriture prévue à la fois : elle prendra l'état du moment, même à l'arrêt de HA."""
        if self._cursor.token and not self._snapshot_due:
            self._snapshot_due = True
            self.storage.snapshot_store.async_delay_save(self._snapshot, _SNAPSHOT_DELAY)

    async def async_save_snapshot(self) -> None:
        if self._cursor.token and self.data:
            await self.storage.snapshot_store.async_save(self._snapshot())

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

    def bambu_printer(self, device_id: str | None) -> tuple[str | None, str]:
        """Imprimante `(device_id, modèle)` d'un appareil ha-bambulab : AMS, bobine externe ou elle-même."""
        registry = dr.async_get(self.hass)
        device = registry.async_get(device_id) if device_id else None
        while device and device.via_device_id and (parent := registry.async_get(device.via_device_id)):
            device = parent
        return (device.id, printer_model(device.model)) if device else (None, "")

    def tray_printer(self, tray_eid: str) -> tuple[str | None, str]:
        entry = er.async_get(self.hass).async_get(tray_eid)
        return self.bambu_printer(entry.device_id if entry else None)

    async def async_learn_custom_profiles(self) -> None:
        """Retient les profils perso vus dans un emplacement mais jamais importés."""
        profiles = dict(self.storage.custom_profiles)
        for state in self.hass.states.async_all("sensor"):
            attrs = state.attributes
            code = attrs.get("filament_id")
            if "tray_uuid" not in attrs or not is_custom_profile(code):
                continue
            model = self.tray_printer(state.entity_id)[1]
            known = profiles.get(code) or {}
            if not model or known.get("imported") or model in known.get("printers", []):
                continue
            profiles[code] = {
                "name":            str(attrs.get("name") or attrs.get("type") or code),
                "type":            str(attrs.get("type") or ""),
                "vendor":          "",
                "nozzle_temp_min": str(attrs.get("nozzle_temp_min") or ""),
                "nozzle_temp_max": str(attrs.get("nozzle_temp_max") or ""),
                "bed_temp":        "",
                "printers":        [*known.get("printers", []), model],
            }
        await self.storage.async_set_custom_profiles(profiles)

    def push_local_state(self) -> None:
        """Pousse immédiatement l'état local (emplacements AMS) vers les entités."""
        if self.data is not None:
            self.async_set_updated_data({**self.data, "locations": dict(self.storage.locations)})

    # ── Boucle principale ───────────────────────────────────────────────────

    def async_set_updated_data(self, data: dict[str, Any]) -> None:
        self._local_rev += 1
        super().async_set_updated_data(data)

    async def async_read_all(self) -> None:
        """Bouton « Actualiser » : relit TigerTag même si le direct est établi."""
        self._read_all = True
        await self.async_request_refresh()

    async def _async_update_data(self) -> dict[str, Any]:
        """
        Direct établi, ou état repris du disque : TigerTag n'est pas relu. Sinon, relit tout, et recommence si une
        action locale a eu lieu pendant la lecture : elle serait annulée à l'écran.
        """
        read_all, self._read_all = self._read_all, False
        restored, self._restored = self._restored, False
        if (self.live or restored) and not read_all:
            return await self._async_upkeep()
        for _ in range(3):
            rev = self._local_rev
            data = await self._async_fetch()
            if rev == self._local_rev:
                return data
        return await self._async_upkeep() if self.live else data

    async def _async_upkeep(self) -> dict[str, Any]:
        """Entretien local ; seules les références et les photos d'amis sont lues, une fois par jour."""
        await self._refresh_references_if_needed()
        if self.social_enabled and (account := (self.data or {}).get("account")):
            await self._optional("account", lambda: self.client.enrich_account(account))
        self._persist_rotated_token()
        await self.async_learn_custom_profiles()
        async with self.write_lock:
            self._align_twins(self.data["inventory"])
            slots = await self._sync_studio_printer_locations(self.data["inventory"], self.data.get("printers") or [])
            # Plus aucune attente ensuite : un changement reçu entre-temps n'est pas perdu
            data = {
                **self.data, "printer_slots": slots, "references": self.storage.references,
                "locations": dict(self.storage.locations), "low_stock_threshold": self.low_stock_threshold,
            }
            data["account_summaries"] = summaries(data, time.time())
            self._save_later()
            return data

    async def _async_fetch(self) -> dict[str, Any]:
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

        prev = self.data or {}
        has_get_printers = hasattr(self.client, "get_printers")
        printers_res = await (
            self._optional("printers", self.client.get_printers) if has_get_printers
            else self._optional("printer_links", self.client.get_printer_links)
        )
        if has_get_printers and isinstance(printers_res, list) and (not printers_res or "units" in printers_res[0]):
            printers_list = printers_res
            links_list = [link for p in printers_list for link in printer_links(p["brand"], p)]
        else:
            printers_list = prev.get("printers") or []
            links_list = printers_res if isinstance(printers_res, list) else (prev.get("printer_links") or [])
        extras: dict[str, Any] = {
            "printers":      printers_list,
            "printer_links": links_list,
        }

        # Données lentes (toutes les 15 min) en parallèle : limite la charge Firestore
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
        await self.async_learn_custom_profiles()
        extras["printer_slots"] = await self._sync_studio_printer_locations(inventory, printers_list)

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

    # ── Écoute en direct ────────────────────────────────────────────────────

    async def async_listen(self) -> None:
        """
        Reçoit les changements faits ailleurs (Studio, app mobile, balance) dès qu'ils arrivent.
        Tant que le direct est établi, TigerTag n'est plus relu ; la lecture périodique couvre les coupures.
        """
        delay, warned = LISTEN_RETRY_MIN, False
        while True:
            started = time.monotonic()
            try:
                async for snapshot in live.stream(self.client, self._live_targets(), self._cursor):
                    await self._apply_live(snapshot)
                    self._set_live(True)
                    warned = False
            except Exception as err:  # noqa: BLE001
                # Format ou réseau inattendu : la lecture périodique prend le relais
                (_LOGGER.debug if warned else _LOGGER.info)("Écoute TigerTag interrompue, reprise prévue : %r", err)
                warned = True
                self._set_live(False)
            if time.monotonic() - started > LISTEN_RETRY_MAX:
                delay = LISTEN_RETRY_MIN   # la session a tenu : ce n'est pas un échec répété
            await asyncio.sleep(delay)
            delay = min(delay * 2, LISTEN_RETRY_MAX)

    def _set_live(self, value: bool) -> None:
        if value != self.live:
            self.live = value
            self.async_update_listeners()

    def _live_targets(self) -> list[str]:
        """Tout sauf les balances : elles écrivent toutes les 30 s, chaque écriture serait une lecture."""
        targets = [
            "inventory", "racks", *(f"printers/{b}/devices" for b in self.client.printer_brands),
            "products", "containerOverrides", "stats/current", "lists",
        ]
        if self.social_enabled:
            targets += [name for name, _ in ACCOUNT_LISTS.values() if name != "lists"]
            targets += ["", "quests/daily", f"/userProfiles/{self.client.firebase_uid}"]
        return targets

    async def _live_extras(self, snapshot: live.Snapshot) -> dict[str, Any]:
        """Données hors inventaire modifiées par ce lot, avec le compte complété."""
        data = self.data or {}
        extras = {
            "products": snapshot.collection(
                "products", data.get("products"), lambda doc: parse_fields(doc, PRODUCT_FIELDS)),
            "container_overrides": snapshot.collection(
                "containerOverrides", data.get("container_overrides"), parse_doc),
            "stats":       snapshot.document("stats/current", lambda doc: parse_fields(doc, STATS_FIELDS)),
            "daily_quest": snapshot.document("quests/daily", parse_doc),
            "squad":       snapshot.document(f"/userProfiles/{self.client.firebase_uid}", parse_squad_doc),
        }
        account = data.get("account") or {}
        fresh: dict[str, Any] = {"profile": snapshot.document("", lambda doc: parse_fields(doc, PROFILE_FIELDS))}
        for part, (name, fields) in ACCOUNT_LISTS.items():
            items = snapshot.collection(
                name, {i["id"]: i for i in account.get(part) or []}, lambda doc, f=fields: parse_item(doc, f))
            fresh[part] = None if items is None else list(items.values())
        fresh = {k: v for k, v in fresh.items() if v is not None}
        if fresh.keys() & {"trophies", "friends", "requests"}:
            await self.client.enrich_account(fresh)
        if fresh:
            extras["account"] = self._merge_account(data.get("account"), fresh)
        return {k: v for k, v in extras.items() if v is not None}

    async def _apply_live(self, snapshot: live.Snapshot) -> None:
        """Applique les seuls documents modifiés, sans relire le reste."""
        extras = await self._live_extras(snapshot)   # peut lire une photo d'ami : hors du verrou
        async with self.write_lock:
            data = self.data or {}
            full = snapshot.full
            inventory = {} if "inventory" in full else dict(data.get("inventory") or {})
            racks     = {} if "racks" in full else dict(data.get("racks") or {})
            printers  = [p for p in data.get("printers") or [] if f"printers/{p.get('brand')}/devices" not in full]
            for path, doc in snapshot.changes:
                collection, _, doc_id = path.rpartition("/")
                if collection == "inventory":
                    spool = parse_inventory_doc(doc) if doc else None
                    old = next((uid for uid, s in inventory.items() if s.get("_doc_id") == doc_id), None)
                    if old and (not spool or spool["uid"] != old):
                        del inventory[old]
                    if spool:
                        inventory[spool["uid"]] = spool
                elif collection == "racks":
                    if doc:
                        racks[doc_id] = parse_rack_doc(doc)
                    else:
                        racks.pop(doc_id, None)
                elif collection.startswith("printers/"):
                    brand = collection.split("/")[1]
                    printer = parse_printer_doc(brand, doc) if doc else None
                    at = next((i for i, p in enumerate(printers)
                               if (p.get("brand"), p.get("doc_id")) == (brand, doc_id)), len(printers))
                    printers[at:at + 1] = [printer] if printer else []
            # Pas de réalignement des jumelles ici : Studio peut les écrire l'une après l'autre
            slots = await self._sync_studio_printer_locations(inventory, printers)
            self._local_rev += 1
            self.data = {
                **(self.data or {}), **extras, "inventory": inventory, "racks": racks, "printers": printers, "printer_slots": slots,
                "printer_links": [link for p in printers for link in printer_links(p["brand"], p)],
                "locations": dict(self.storage.locations),
            }
            self.data["account_summaries"] = summaries(self.data, time.time())
            self._save_later()
            # async_set_updated_data repousserait sans fin la lecture périodique
            self.async_update_listeners()

    @callback
    def async_settle(self, uids: set[str], delay: float = 30) -> None:
        """Laisse à l'imprimante le temps d'afficher ces bobines, puis revérifie les emplacements."""
        @callback
        def _done(_now: Any) -> None:
            self.settle_timer = None
            self.settling.clear()
            self.async_update_listeners()

        self.async_cancel_settle()
        self.settling |= uids
        self.settle_timer = async_call_later(self.hass, delay, _done)

    @callback
    def async_cancel_settle(self) -> None:
        if self.settle_timer:
            self.settle_timer()
            self.settle_timer = None

    def match_tray(
        self, tray_eid: str, printers: list[dict[str, Any]] | None = None,
    ) -> tuple[dict[str, Any], str, int] | None:
        """Emplacement Studio `(printer, unit_id, slot_index)` d'une entité tray ha-bambulab."""
        if printers is None:
            printers = (self.data or {}).get("printers") or []
        hw_name = ""
        entry = er.async_get(self.hass).async_get(tray_eid)
        if entry and entry.platform == "bambu_lab" and entry.device_id:
            device = dr.async_get(self.hass).async_get(entry.device_id)
            # « P2S_<série>_AMS_1 » + « tray_2 » : noms d'origine, insensibles aux renommages
            if device and device.name:
                hw_name = f"sensor.{device.name}_{'_'.join(entry.unique_id.rsplit('_', 2)[-2:])}"
        return find_firestore_printer_slot(printers, tray_eid, hw_name)

    async def _sync_studio_printer_locations(
        self,
        inventory: dict[str, dict[str, Any]],
        printers: list[dict[str, Any]],
    ) -> dict[str, dict[str, str]]:
        """
        Synchronise `storage.locations` (emplacements AMS HA) depuis les imprimantes
        Bambu Lab déclarées dans Firestore (`printers/bambulab/devices`) :
        - si une bobine est chargée dans Studio sur un slot Bambu connu de HA → reflété dans HA ;
        - si elle a été déchargée dans Studio sur une imprimante connue de Firestore → retiré de HA.
        Retourne les noms Studio de chaque tray HA relié.
        """
        trays = {
            st.entity_id for st in self.hass.states.async_all("sensor")
            if "tray_uuid" in st.attributes or "external" in st.entity_id
        } | {
            # Au démarrage, les états ha-bambulab peuvent manquer : le registre les connaît déjà
            entry.entity_id for entry in er.async_get(self.hass).entities.values()
            if entry.platform == "bambu_lab" and entry.domain == "sensor"
            and entry.translation_key in ("tray", "external_spool")
        }
        names: dict[str, dict[str, str]] = {}
        desired: dict[str, str] = {}
        by_doc = {s.get("_doc_id"): uid for uid, s in inventory.items() if s.get("_doc_id")}
        for tray_eid in sorted(trays):
            if not (match := self.match_tray(tray_eid, printers)):
                continue
            printer, unit_id, slot_idx = match
            unit = printer["units"][unit_id]
            slot = unit["slots"][slot_idx]
            if not isinstance(slot, dict):
                continue
            names[tray_eid] = printer_slot_names(printer, unit, slot)
            tuid = str(slot.get("loadedTagUid") or "").upper()
            uid = tuid if tuid in inventory else by_doc.get(str(slot.get("loadedSpoolId") or ""))
            if uid:
                desired[uid] = tray_eid
                twin = inventory[uid].get("twin_tag_uid")
                if twin and twin in inventory:
                    desired[twin] = tray_eid

        # Applique les différences sans écrire inutilement sur disque
        for uid, tray_eid in desired.items():
            if self.storage.get_location(uid) != tray_eid:
                await self.storage.async_set_location(uid, tray_eid)
        for uid, cur_tray in list(self.storage.locations.items()):
            if cur_tray in names and desired.get(uid) != cur_tray:
                await self.storage.async_set_location(uid, None)
        return names

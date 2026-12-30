"""Persistance locale TigerTag : références, emplacements AMS, profils Bambu, dernier état reçu.

Les fichiers vivent dans /config/.storage (accès réservé à Home Assistant).
- La tare n'est plus stockée localement : `container_weight` Firestore est la
  source de vérité, partagée avec les applications officielles.
- Le refresh token Firebase vit uniquement dans la config entry.
"""
from __future__ import annotations

import logging
from datetime import datetime
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers.storage import Store

from .const import DOMAIN, REFERENCES_UPDATE_INTERVAL
from .helpers import filament_code

_LOGGER = logging.getLogger(__name__)
_STORE_VERSION = 1


class TigerTagStorage:
    """
    - Références (brand, material…) avec cache 24 h
    - Emplacements AMS  {uid: "sensor.p2s_ams_1_emplacement_1"}
    - Profils filament  {uid: "GFL96", "uid@imprimante": "Pff33687"}
    - Profils perso     {"Pff33687": {name, type, printers…}}
    """

    def __init__(self, hass: HomeAssistant) -> None:
        self._ref_store     = Store(hass, _STORE_VERSION, f"{DOMAIN}_references.json")
        self._loc_store     = Store(hass, _STORE_VERSION, f"{DOMAIN}_locations.json")
        self._profile_store = Store(hass, _STORE_VERSION, f"{DOMAIN}_spool_profiles.json")
        self._custom_store  = Store(hass, _STORE_VERSION, f"{DOMAIN}_custom_profiles.json")
        self._ui_store      = Store(hass, _STORE_VERSION, f"{DOMAIN}_ui_settings.json")
        self.snapshot_store = Store(hass, _STORE_VERSION, f"{DOMAIN}_snapshot.json")   # dernier état reçu en direct

        self._references:      dict[str, Any] = {}
        self._locations:       dict[str, str] = {}
        self._spool_profiles:  dict[str, str] = {}
        self.custom_profiles:  dict[str, dict[str, Any]] = {}
        self._ui_settings:     dict[str, Any] = {}
        self._references_fetched_at: datetime | None = None

    async def async_load(self) -> None:
        refs = await self._ref_store.async_load()
        if isinstance(refs, dict):
            self._references = refs.get("data") or {}
            ts = refs.get("updated_at")
            if ts:
                try:
                    self._references_fetched_at = datetime.fromisoformat(ts)
                except ValueError:
                    pass

        self._locations       = _str_map(await self._loc_store.async_load())
        self._spool_profiles  = {
            k: filament_code(v) for k, v in _str_map(await self._profile_store.async_load()).items()
        }
        custom = await self._custom_store.async_load()
        self.custom_profiles  = custom if isinstance(custom, dict) else {}
        raw_ui = await self._ui_store.async_load()
        self._ui_settings = dict(raw_ui) if isinstance(raw_ui, dict) else {}

    # ── Références ──────────────────────────────────────────────────────────
    @property
    def references(self) -> dict[str, Any]:
        return self._references

    def references_are_stale(self, *, include_social: bool = True) -> bool:
        # "container" / "trophies" absents = cache d'une version antérieure ou option sociale nouvellement activée
        if not self._references or "container" not in self._references or self._references_fetched_at is None:
            return True
        if include_social and "trophies" not in self._references:
            return True
        age = (datetime.now() - self._references_fetched_at).total_seconds()
        return age > REFERENCES_UPDATE_INTERVAL

    async def async_save_references(self, refs: dict[str, Any]) -> None:
        # Ne pas écraser un cache valide par des tables vides (API indisponible)
        merged = {k: v if v else self._references.get(k) for k, v in refs.items()}
        self._references            = merged
        self._references_fetched_at = datetime.now()
        await self._ref_store.async_save({
            "data": merged, "updated_at": self._references_fetched_at.isoformat(),
        })

    # ── Emplacements AMS ────────────────────────────────────────────────────
    @property
    def locations(self) -> dict[str, str]:
        return self._locations

    def get_location(self, uid: str) -> str | None:
        return self._locations.get(uid)

    async def async_set_location(self, uid: str, entity_id: str | None) -> None:
        if entity_id is None:
            if self._locations.pop(uid, None) is None:
                return
        else:
            if self._locations.get(uid) == entity_id:
                return
            self._locations[uid] = entity_id
        await self._loc_store.async_save(self._locations)

    # ── Profils filament ────────────────────────────────────────────────────
    def get_spool_profile(self, uid: str, printer_id: str | None = None) -> str | None:
        """Dernier profil envoyé, toutes imprimantes confondues ou pour une seule."""
        if printer_id:
            if own := self._spool_profiles.get(f"{uid}@{printer_id}"):
                return own
            if any(key.startswith(f"{uid}@") for key in self._spool_profiles):
                return None   # choisi pour une autre imprimante
        return self._spool_profiles.get(uid)

    async def async_set_spool_profile(self, uids: list[str], tray_info_idx: str, printer_id: str | None) -> None:
        for uid in uids:
            self._spool_profiles[uid] = tray_info_idx
            if printer_id:
                self._spool_profiles[f"{uid}@{printer_id}"] = tray_info_idx
        await self._profile_store.async_save(self._spool_profiles)

    async def async_set_custom_profiles(self, profiles: dict[str, dict[str, Any]]) -> None:
        if profiles != self.custom_profiles:
            self.custom_profiles = profiles
            await self._custom_store.async_save(profiles)

    # ── Préférences UI partagées (vue Racks : positions, couleurs, sondes, options) ─
    @property
    def ui_settings(self) -> dict[str, Any]:
        return self._ui_settings

    async def async_save_ui_settings(self, patch: dict[str, Any]) -> dict[str, Any]:
        allowed = ("rack_layout", "env_sensors", "rack_prefs", "rack_style")
        changed = False
        for key in allowed:
            if key in patch:
                self._ui_settings[key] = patch[key]
                changed = True
        if changed:
            await self._ui_store.async_save(self._ui_settings)
        return self._ui_settings



async def async_pop_legacy_refresh_token(hass: HomeAssistant) -> str:
    """
    Migration v2 → v3 : récupère le refresh token de l'ancien fichier
    `.storage/tigertag_firebase_tokens.json` puis supprime ce fichier.
    Le refresh token vit désormais uniquement dans la config entry.
    """
    store = Store(hass, _STORE_VERSION, f"{DOMAIN}_firebase_tokens.json")
    data  = await store.async_load()
    await store.async_remove()
    if isinstance(data, dict):
        return str(data.get("refresh_token") or "")
    return ""


def _str_map(data: Any) -> dict[str, str]:
    """Charge un dict {str: str} en ignorant les entrées corrompues."""
    if not isinstance(data, dict):
        return {}
    return {str(k): str(v) for k, v in data.items() if isinstance(v, (str, int))}

"""Intégration Home Assistant TigerTag (non officielle)."""
from __future__ import annotations

import logging
from pathlib import Path

from aiohttp import web
from homeassistant.components.frontend import async_register_built_in_panel, async_remove_panel
from homeassistant.components.http import HomeAssistantView, StaticPathConfig
from homeassistant.config_entries import ConfigEntry, ConfigEntryState
from homeassistant.const import EVENT_STATE_CHANGED, Platform
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import ConfigEntryAuthFailed
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.typing import ConfigType
from yarl import URL

from .account import SOCIAL_ACCOUNT_SENSORS
from .api import TigerTagApiClient
from .const import (
    CONF_AUTH_MODE,
    CONF_EMAIL,
    CONF_ENABLE_3D,
    CONF_FIREBASE_UID,
    CONF_PASSWORD,
    CONF_REFRESH_TOKEN,
    DEFAULT_ENABLE_3D,
    DOMAIN,
    FRONTEND_FILES,
    LOVELACE_RESOURCES,
    PANEL_3D_STATIC_URL,
    PANEL_3D_TITLES,
    PANEL_3D_URL_PATH,
    STATIC_URL,
)
from .coordinator import TigerTagDataUpdateCoordinator
from .sensor import INTEGRATION_VERSION
from .mobile_api import async_setup_mobile_api
from .services import async_register_services
from .storage import async_pop_legacy_refresh_token

_LOGGER = logging.getLogger(__name__)

PLATFORMS: list[Platform] = [Platform.NUMBER, Platform.SENSOR]
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)

type TigerTagConfigEntry = ConfigEntry[TigerTagDataUpdateCoordinator]

_COMPONENT_DIR = Path(__file__).parent
# Change à chaque téléchargement : une version republiée sous le même numéro n'est pas masquée par le cache du navigateur
_BUILD = f"{INTEGRATION_VERSION}-{int(max(p.stat().st_mtime for p in _COMPONENT_DIR.rglob('*') if p.suffix in ('.js', '.css', '.html')))}"
_PANEL_3D_BASE = f"{PANEL_3D_STATIC_URL}/{_BUILD}"


class _Panel3DView(HomeAssistantView):
    """Adresse fixe de l'Atelier 3D pour les dashboards : une redirection, car un alias garderait les anciens fichiers en cache."""

    url = f"{PANEL_3D_STATIC_URL}/index.html"
    name = "tigertag:3d"
    requires_auth = False  # une iframe n'envoie pas de jeton ; la page visée est déjà un fichier statique public

    async def get(self, request: web.Request) -> web.Response:
        target = URL(f"{_PANEL_3D_BASE}/index.html").with_query(request.query)
        return web.Response(status=302, headers={"Location": str(target), "Cache-Control": "no-store"})


# ── Setup du domaine (une seule fois) ────────────────────────────────────────

async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Services, fichiers front et API mobile — indépendants des config entries."""
    async_register_services(hass)
    await _async_register_frontend(hass)
    hass.http.register_view(_Panel3DView)
    await async_setup_mobile_api(hass)
    return True


async def _async_register_frontend(hass: HomeAssistant) -> None:
    """
    Sert les cartes depuis custom_components/tigertag/ (URL /local/... conservées
    pour les dashboards existants) et la lib QR embarquée sous /tigertag_static.
    """
    paths = [
        StaticPathConfig(url, str(_COMPONENT_DIR / filename), False)
        for url, filename in FRONTEND_FILES
        if (_COMPONENT_DIR / filename).is_file()
    ]
    paths.append(StaticPathConfig(STATIC_URL, str(_COMPONENT_DIR / "www"), True))
    paths.append(StaticPathConfig(_PANEL_3D_BASE, str(_COMPONENT_DIR / "www" / "3d"), True))
    try:
        await hass.http.async_register_static_paths(paths)
    except RuntimeError as err:   # déjà enregistrés (rechargement)
        _LOGGER.debug("Chemins statiques déjà enregistrés : %s", err)


async def _async_register_lovelace_resources(hass: HomeAssistant) -> None:
    """Ajoute les ressources Lovelace en mode UI (le mode YAML reste manuel)."""
    lovelace = hass.data.get("lovelace")
    resources = getattr(lovelace, "resources", None)
    if resources is None or not hasattr(resources, "async_create_item"):
        _LOGGER.debug(
            "Lovelace en mode YAML — ressources à déclarer manuellement : %s",
            ", ".join(LOVELACE_RESOURCES),
        )
        return
    try:
        if not getattr(resources, "loaded", True):
            await resources.async_load()
            resources.loaded = True
        # ?v=<version>-<date des fichiers> : sans lui le navigateur garde l'ancienne carte après une mise à jour
        existing = {str(res.get("url")).split("?")[0]: res for res in resources.async_items()}
        for url in LOVELACE_RESOURCES:
            wanted = f"{url}?v={_BUILD}"
            res = existing.get(url)
            if res is None:
                await resources.async_create_item({"res_type": "module", "url": wanted})
                _LOGGER.info("Ressource Lovelace ajoutée : %s", wanted)
            elif res.get("url") != wanted:
                await resources.async_update_item(res["id"], {"res_type": "module", "url": wanted})
                _LOGGER.info("Ressource Lovelace mise à jour : %s", wanted)
    except Exception as err:  # noqa: BLE001 — non bloquant
        _LOGGER.info("Ajout automatique des ressources Lovelace impossible : %s", err)


# ── Vue 3D dans la barre latérale (bêta) ─────────────────────────────────────

def _wants_3d(entry: ConfigEntry) -> bool:
    return bool(entry.options.get(CONF_ENABLE_3D, DEFAULT_ENABLE_3D))


def _setup_3d_panel(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Une seule entrée de barre latérale, gardée tant qu'un compte chargé la demande."""
    if not _wants_3d(entry):
        return

    def remove() -> None:
        if not any(
            other.entry_id != entry.entry_id and other.state is ConfigEntryState.LOADED and _wants_3d(other)
            for other in hass.config_entries.async_entries(DOMAIN)
        ):
            async_remove_panel(hass, PANEL_3D_URL_PATH)

    async_register_built_in_panel(
        hass,
        "iframe",
        sidebar_title=PANEL_3D_TITLES.get(hass.config.language.split("-")[0], "3D Workshop"),
        sidebar_icon="mdi:cube-scan",
        frontend_url_path=PANEL_3D_URL_PATH,
        config={"url": f"{_PANEL_3D_BASE}/index.html"},
        update=True,
    )
    entry.async_on_unload(remove)


# ── Migration des config entries ─────────────────────────────────────────────

async def async_migrate_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """
    v1/v2 → v3 : le mot de passe TigerTag est SUPPRIMÉ de la config entry.
    Seul le refresh token est conservé (le plus récent, depuis l'ancien
    fichier de tokens s'il existe). S'il est invalide, HA propose une
    réauthentification au lieu de ré-utiliser un mot de passe stocké.
    """
    if entry.version > 3:
        return False
    if entry.version < 3:
        old = dict(entry.data)
        refresh = await async_pop_legacy_refresh_token(hass) or old.get("_refresh_token") or ""
        new_data = {
            CONF_FIREBASE_UID:  old.get(CONF_FIREBASE_UID, ""),
            CONF_EMAIL:         old.get(CONF_EMAIL, ""),
            CONF_REFRESH_TOKEN: refresh,
            CONF_AUTH_MODE:     old.get("_auth_mode", "password"),
        }
        hass.config_entries.async_update_entry(entry, data=new_data, version=3, minor_version=1)
        _LOGGER.info(
            "Entrée TigerTag migrée en v3 — mot de passe supprimé%s",
            "" if CONF_PASSWORD in old else " (aucun n'était stocké)",
        )
    return True


# ── Setup / unload d'une entrée ──────────────────────────────────────────────

async def async_setup_entry(hass: HomeAssistant, entry: TigerTagConfigEntry) -> bool:
    """Configure un compte TigerTag."""
    refresh_token = entry.data.get(CONF_REFRESH_TOKEN, "")
    if not refresh_token:
        raise ConfigEntryAuthFailed("Aucun token TigerTag — reconnexion nécessaire")

    client = TigerTagApiClient(
        session=async_get_clientsession(hass),
        refresh_token=refresh_token,
        firebase_uid=entry.data.get(CONF_FIREBASE_UID, ""),
    )
    coordinator = TigerTagDataUpdateCoordinator(hass, client, entry)
    await coordinator.async_setup()
    await coordinator.async_config_entry_first_refresh()
    entry.runtime_data = coordinator
    entry.async_on_unload(lambda: [cancel() for cancel in coordinator.pending_ams.values()] and None)
    entry.async_on_unload(coordinator.async_cancel_settle)

    _cleanup_orphan_entities(hass, entry, coordinator)
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    await _async_register_lovelace_resources(hass)
    _setup_3d_panel(hass, entry)
    entry.async_create_background_task(hass, coordinator.async_listen(), f"{DOMAIN}_listen")

    # L'alerte « bobine incohérente » suit ce que déclare l'imprimante, sans attendre TigerTag
    @callback
    def _tray_filter(data) -> bool:
        return data["entity_id"] in coordinator.storage.locations.values()

    @callback
    def _tray_changed(event) -> None:
        old, new = event.data.get("old_state"), event.data.get("new_state")
        if any(
            (old and old.attributes.get(k)) != (new and new.attributes.get(k))
            for k in ("type", "color", "empty")
        ):
            coordinator.async_update_listeners()

    entry.async_on_unload(hass.bus.async_listen(EVENT_STATE_CHANGED, _tray_changed, event_filter=_tray_filter))
    return True


def _cleanup_orphan_entities(
    hass: HomeAssistant, entry: ConfigEntry, coordinator: TigerTagDataUpdateCoordinator,
) -> None:
    """Supprime les entités de bobines absentes et les capteurs sociaux si l'option est désactivée."""
    current = set((coordinator.data or {}).get("inventory", {}))
    social_ids = (
        set() if coordinator.social_enabled else {
            f"tigertag_quests_{entry.entry_id}",
            *(f"tigertag_{key}_{entry.entry_id}" for key in SOCIAL_ACCOUNT_SENSORS),
        }
    )
    registry = er.async_get(hass)
    for ent in er.async_entries_for_config_entry(registry, entry.entry_id):
        if ent.unique_id in social_ids:
            _LOGGER.info("Suppression du capteur social désactivé %s", ent.entity_id)
            registry.async_remove(ent.entity_id)
            continue
        for prefix in ("tigertag_sensor_", "tigertag_number_"):
            if ent.unique_id.startswith(prefix) and ent.unique_id[len(prefix):] not in current:
                _LOGGER.info("Suppression de l'entité orpheline %s", ent.entity_id)
                registry.async_remove(ent.entity_id)
    if not coordinator.social_enabled:
        dev_reg = dr.async_get(hass)
        social = (DOMAIN, f"{entry.entry_id}_social")
        # Pas de async_get_device : déprécié depuis HA 2026
        for dev in dr.async_entries_for_config_entry(dev_reg, entry.entry_id):
            if social in dev.identifiers:
                dev_reg.async_remove_device(dev.id)


async def async_unload_entry(hass: HomeAssistant, entry: TigerTagConfigEntry) -> bool:
    """Décharge un compte TigerTag (les services restent enregistrés au niveau du domaine)."""
    await entry.runtime_data.async_save_snapshot()
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)

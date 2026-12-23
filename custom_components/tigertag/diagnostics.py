"""Diagnostics TigerTag — données sensibles masquées."""
from __future__ import annotations

from typing import Any

from homeassistant.components.diagnostics import async_redact_data
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant

from .const import CONF_EMAIL, CONF_FIREBASE_UID, CONF_REFRESH_TOKEN, DOMAIN

TO_REDACT = {CONF_REFRESH_TOKEN, CONF_EMAIL, CONF_FIREBASE_UID, "password", "title", "unique_id"}


async def async_get_config_entry_diagnostics(hass: HomeAssistant, entry: ConfigEntry) -> dict[str, Any]:
    coord = entry.runtime_data
    data  = coord.data or {}
    inventory = data.get("inventory") or {}
    refs      = data.get("references") or {}
    mobile    = hass.data.get(f"{DOMAIN}_mobile")

    return {
        "entry": async_redact_data(
            {"version": entry.version, "data": dict(entry.data), "options": dict(entry.options)},
            TO_REDACT,
        ),
        "coordinator": {
            "last_update_success": coord.last_update_success,
            "live":                coord.live,
            "update_interval_s":   coord.update_interval.total_seconds() if coord.update_interval else None,
            "low_stock_threshold": coord.low_stock_threshold,
        },
        "inventory": {
            "spools":        len(inventory),
            "with_twin":     sum(1 for s in inventory.values() if s.get("twin_tag_uid")),
            "in_rack":       sum(1 for s in inventory.values() if s.get("rack_id")),
            "in_ams":        len(data.get("locations") or {}),
            "racks":         len(data.get("racks") or {}),
            "fields_seen":   sorted({k for s in inventory.values() for k in s})[:120],
        },
        "references": {k: (len(v) if isinstance(v, (list, dict)) else None) for k, v in refs.items()},
        "mobile_devices": len(mobile.list_devices()) if mobile else 0,
    }

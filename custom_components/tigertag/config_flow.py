"""Config flow TigerTag — Email/Mot de passe ou refresh token, réauth et options.

Sécurité : le mot de passe n'est utilisé qu'une fois, pour obtenir un refresh
token Firebase. Il n'est jamais enregistré dans la config entry.
"""
from __future__ import annotations

import logging
from collections.abc import Mapping
from typing import Any

import voluptuous as vol
from homeassistant.config_entries import (
    ConfigEntry,
    ConfigFlow,
    ConfigFlowResult,
    OptionsFlowWithReload,
)
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import selector
from homeassistant.helpers.aiohttp_client import async_get_clientsession

from .api import (
    TigerTagApiClient,
    TigerTagApiClientAuthenticationError,
    TigerTagApiClientCommunicationError,
)
from .const import (
    CONF_AUTH_MODE,
    CONF_EMAIL,
    CONF_ENABLE_3D,
    CONF_ENABLE_SOCIAL,
    CONF_FIREBASE_UID,
    CONF_LOW_STOCK_THRESHOLD,
    CONF_PASSWORD,
    CONF_REFRESH_TOKEN,
    CONF_SCAN_INTERVAL,
    DEFAULT_ENABLE_3D,
    DEFAULT_ENABLE_SOCIAL,
    DEFAULT_LOW_STOCK_THRESHOLD,
    DEFAULT_SCAN_INTERVAL,
    DOMAIN,
    MAX_SCAN_INTERVAL,
    MIN_SCAN_INTERVAL,
)

_LOGGER = logging.getLogger(__name__)

_EMAIL_SELECTOR    = selector.TextSelector(selector.TextSelectorConfig(type=selector.TextSelectorType.EMAIL, autocomplete="username"))
_PASSWORD_SELECTOR = selector.TextSelector(selector.TextSelectorConfig(type=selector.TextSelectorType.PASSWORD, autocomplete="current-password"))
_TOKEN_SELECTOR    = selector.TextSelector(selector.TextSelectorConfig(type=selector.TextSelectorType.PASSWORD))

STEP_USER_SCHEMA = vol.Schema({
    vol.Required(CONF_AUTH_MODE, default="password"): selector.SelectSelector(
        selector.SelectSelectorConfig(options=["password", "token"], translation_key="auth_mode")
    ),
})


async def _login_with_password(hass: HomeAssistant, email: str, password: str) -> TigerTagApiClient:
    client = TigerTagApiClient(session=async_get_clientsession(hass))
    await client.authenticate(email.strip(), password)
    return client


async def _login_with_token(hass: HomeAssistant, token: str) -> TigerTagApiClient:
    client = TigerTagApiClient(session=async_get_clientsession(hass), refresh_token=token.strip())
    await client.refresh_id_token()
    return client


def _entry_data(client: TigerTagApiClient, email: str, mode: str) -> dict[str, Any]:
    return {
        CONF_FIREBASE_UID:  client.firebase_uid,
        CONF_EMAIL:         email.strip(),
        CONF_REFRESH_TOKEN: client.refresh_token,
        CONF_AUTH_MODE:     mode,
    }


class TigerTagConfigFlow(ConfigFlow, domain=DOMAIN):
    """Config flow TigerTag."""

    VERSION = 3

    # ── Étape 1 : choix du mode ─────────────────────────────────────────────
    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        if user_input is not None:
            if user_input[CONF_AUTH_MODE] == "token":
                return await self.async_step_token()
            return await self.async_step_password()
        return self.async_show_form(step_id="user", data_schema=STEP_USER_SCHEMA)

    # ── Étape 2a : email + mot de passe ─────────────────────────────────────
    async def async_step_password(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        errors: dict[str, str] = {}
        if user_input is not None:
            client, errors = await self._try(
                _login_with_password(self.hass, user_input[CONF_EMAIL], user_input[CONF_PASSWORD]),
                "invalid_auth",
            )
            if client:
                return await self._create(client, user_input[CONF_EMAIL], "password")

        return self.async_show_form(
            step_id="password",
            data_schema=vol.Schema({
                vol.Required(CONF_EMAIL, default=(user_input or {}).get(CONF_EMAIL, "")): _EMAIL_SELECTOR,
                vol.Required(CONF_PASSWORD): _PASSWORD_SELECTOR,
            }),
            errors=errors,
        )

    # ── Étape 2b : refresh token ────────────────────────────────────────────
    async def async_step_token(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        errors: dict[str, str] = {}
        if user_input is not None:
            client, errors = await self._try(
                _login_with_token(self.hass, user_input[CONF_REFRESH_TOKEN]), "invalid_token",
            )
            if client:
                return await self._create(client, user_input.get(CONF_EMAIL, ""), "token")

        return self.async_show_form(
            step_id="token",
            data_schema=vol.Schema({
                vol.Optional(CONF_EMAIL, default=""): _EMAIL_SELECTOR,
                vol.Required(CONF_REFRESH_TOKEN): _TOKEN_SELECTOR,
            }),
            errors=errors,
        )

    async def _create(self, client: TigerTagApiClient, email: str, mode: str) -> ConfigFlowResult:
        await self.async_set_unique_id(client.firebase_uid)
        self._abort_if_unique_id_configured()
        label = email.strip() or client.firebase_uid
        return self.async_create_entry(title=f"TigerTag ({label})", data=_entry_data(client, email, mode))

    # ── Réauthentification ──────────────────────────────────────────────────
    async def async_step_reauth(self, entry_data: Mapping[str, Any]) -> ConfigFlowResult:
        return await self.async_step_reauth_confirm()

    async def async_step_reauth_confirm(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        entry  = self._get_reauth_entry()
        errors: dict[str, str] = {}

        if user_input is not None:
            token    = (user_input.get(CONF_REFRESH_TOKEN) or "").strip()
            password = user_input.get(CONF_PASSWORD) or ""
            email    = (user_input.get(CONF_EMAIL) or "").strip()
            if token:
                client, errors = await self._try(_login_with_token(self.hass, token), "invalid_token")
                mode = "token"
            elif email and password:
                client, errors = await self._try(
                    _login_with_password(self.hass, email, password), "invalid_auth",
                )
                mode = "password"
            else:
                client, errors, mode = None, {"base": "missing_credentials"}, ""

            if client:
                await self.async_set_unique_id(client.firebase_uid)
                self._abort_if_unique_id_mismatch(reason="wrong_account")
                return self.async_update_reload_and_abort(
                    entry, data_updates=_entry_data(client, email or entry.data.get(CONF_EMAIL, ""), mode),
                )

        return self.async_show_form(
            step_id="reauth_confirm",
            data_schema=vol.Schema({
                vol.Optional(CONF_EMAIL, default=entry.data.get(CONF_EMAIL, "")): _EMAIL_SELECTOR,
                vol.Optional(CONF_PASSWORD): _PASSWORD_SELECTOR,
                vol.Optional(CONF_REFRESH_TOKEN): _TOKEN_SELECTOR,
            }),
            description_placeholders={"account": entry.title},
            errors=errors,
        )

    # ── Utilitaire ──────────────────────────────────────────────────────────
    @staticmethod
    async def _try(coro, auth_error: str) -> tuple[TigerTagApiClient | None, dict[str, str]]:
        try:
            return await coro, {}
        except TigerTagApiClientAuthenticationError:
            return None, {"base": auth_error}
        except TigerTagApiClientCommunicationError:
            return None, {"base": "cannot_connect"}
        except Exception:  # noqa: BLE001 — remonté à l'utilisateur comme erreur inconnue
            _LOGGER.exception("Erreur inattendue pendant l'authentification TigerTag")
            return None, {"base": "unknown"}

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> TigerTagOptionsFlow:
        return TigerTagOptionsFlow()


class TigerTagOptionsFlow(OptionsFlowWithReload):
    """Options : intervalle de rafraîchissement, seuil de stock faible, partie sociale et vue 3D."""

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        if user_input is not None:
            return self.async_create_entry(data={
                CONF_SCAN_INTERVAL:       int(user_input[CONF_SCAN_INTERVAL]),
                CONF_LOW_STOCK_THRESHOLD: int(user_input[CONF_LOW_STOCK_THRESHOLD]),
                CONF_ENABLE_SOCIAL:       bool(user_input.get(CONF_ENABLE_SOCIAL, DEFAULT_ENABLE_SOCIAL)),
                CONF_ENABLE_3D:           bool(user_input.get(CONF_ENABLE_3D, DEFAULT_ENABLE_3D)),
            })

        opts = self.config_entry.options
        return self.async_show_form(
            step_id="init",
            data_schema=vol.Schema({
                vol.Required(
                    CONF_SCAN_INTERVAL, default=opts.get(CONF_SCAN_INTERVAL, DEFAULT_SCAN_INTERVAL),
                ): selector.NumberSelector(selector.NumberSelectorConfig(
                    min=MIN_SCAN_INTERVAL, max=MAX_SCAN_INTERVAL, step=1,
                    unit_of_measurement="min", mode=selector.NumberSelectorMode.BOX,
                )),
                vol.Required(
                    CONF_LOW_STOCK_THRESHOLD, default=opts.get(CONF_LOW_STOCK_THRESHOLD, DEFAULT_LOW_STOCK_THRESHOLD),
                ): selector.NumberSelector(selector.NumberSelectorConfig(
                    min=0, max=5000, step=10, unit_of_measurement="g",
                    mode=selector.NumberSelectorMode.BOX,
                )),
                vol.Required(
                    CONF_ENABLE_SOCIAL, default=bool(opts.get(CONF_ENABLE_SOCIAL, DEFAULT_ENABLE_SOCIAL)),
                ): selector.BooleanSelector(),
                vol.Required(
                    CONF_ENABLE_3D, default=bool(opts.get(CONF_ENABLE_3D, DEFAULT_ENABLE_3D)),
                ): selector.BooleanSelector(),
            }),
        )

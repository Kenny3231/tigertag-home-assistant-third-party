[English](README.md) · [Français](readme/README.fr.md) · [Deutsch](readme/README.de.md) · [Español](readme/README.es.md) · [Italiano](readme/README.it.md) · [Nederlands](readme/README.nl.md) · [Polski](readme/README.pl.md) · [Português](readme/README.pt.md) · [Português (Brasil)](readme/README.pt-BR.md) · [Русский](readme/README.ru.md) · [Türkçe](readme/README.tr.md) · [简体中文](readme/README.zh-Hans.md)

🌐 **[Website](https://kenny3231.github.io/tigertag-home-assistant-third-party/?lang=en)**

# tigertag-home-assistant-third-party — Home Assistant integration

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-orange.svg)](https://github.com/hacs/integration)
[![GitHub release](https://img.shields.io/github/release/Kenny3231/tigertag-home-assistant-third-party.svg)](https://github.com/Kenny3231/tigertag-home-assistant-third-party/releases)
![Maintenance](https://img.shields.io/maintenance/yes/2026.svg)

> **⚠️ Warning**: This integration is an **unofficial community project, not affiliated** with TigerTag Project. It uses TigerTag's public API and is not endorsed, supported or maintained by TigerTag Project.

---

## About

This Home Assistant integration synchronises your [TigerTag](https://tigertag.io) filament spool inventory directly into Home Assistant.

It includes:
- An **HA integration** (sensors, number entities) for each spool
- A **custom Lovelace card** (`tigertag-card`) to manage your stock visually

---

## Features

- 📦 **Synchronised inventory** — all your TigerTag spools in HA, updated live (full refresh only if the live connection drops + manual button)
- ⚖️ **Weight editing** — change the remaining weight directly from the card or via an HA service
- 🔗 **Twin Tag** — automatic deduplication of spools with 2 RFID chips, rack/weight propagated to both UIDs
- 🖼️ **Product images** — official photo for TigerTag+, dynamic coloured SVG for classic TigerTags
- 🗄️ **Storage racks** — assign each spool to a rack, a level (A, B, C…) and a position (1, 2, 3…)
- 🏭 **Bambu Lab integration** — sends the filament configuration to your printer's AMS, including your custom Bambu Studio profiles, offered only on compatible printers
- 🧱 **Rack view** — visual racks and AMS, drag and drop, lockable slots, temperature / humidity sensors with alerts
- 🔄 **Shared settings** — the Rack view layout is stored in Home Assistant and is identical on all your devices
- 🏆 **Social features (option)** — quests, TigerSquad, trophies, friends
- 🧊 **3D workshop (beta)** — Adds a 3D view of your racks, spools and printers to the sidebar.
- 📊 **Statistics sensor** — number of spools, total weight, low stock, spools in the AMS, rack grid
- 🌡️ **Printing parameters** — nozzle/bed temperatures and drying exposed as attributes
- 🗑️ **Automatic cleanup** — spools deleted in the TigerTag app disappear from HA
- 🌍 **Translations** — Français, English, Deutsch, Español, Italiano, Nederlands, Polski, Português, Português (Brasil), Русский, Türkçe, 简体中文
- 🔐 **v3 security** — password never stored, atomic and validated Firestore writes

---

## Requirements

- Home Assistant 2024.1 or later
- TigerTag account
- [HACS](https://hacs.xyz) installed

### Optional
- [ha-bambulab](https://github.com/greghesp/ha-bambulab) integration for sending to the Bambu Lab AMS

---

## Installation via HACS

### Recommended method (HACS)

1. Open HACS in Home Assistant
2. Click the ⋮ menu → **Custom repositories**
3. Add the URL: `https://github.com/Kenny3231/tigertag-home-assistant-third-party`
4. Category: **Integration**
5. Click **TigerTag** → **Download**
6. Restart Home Assistant

### Manual installation

1. Copy the `custom_components/tigertag/` folder into your `config/custom_components/` folder
2. Restart Home Assistant

---

## Configuration

### 1. Add the integration

**Settings → Devices & services → Add integration → TigerTag**

Choose your authentication mode:

#### Email / password mode
Enter your TigerTag email address and password. The password is used **only** to obtain
a Firebase session token: it is **never stored** in Home Assistant (since v3).
If the session expires, Home Assistant shows a “Reauthentication required” notification.

#### Token mode
Paste the Firebase refresh token obtained with the [TigerTag-Token 1.1.0.exe](https://github.com/Kenny3231/tigertag-home-assistant-third-party/releases) application (source: [tools/tigertag-token](tools/tigertag-token)) available on GitHub. The email address is optional in this mode.

### 2. Options

**Settings → Devices & services → TigerTag → Configure**:

| Option | Default | Description |
|--------|---------|-------------|
| Refresh interval | 5 min | Used only while the live connection is down: nothing is read again otherwise. Minimum 5 min (TigerTag recommendation to limit the Firestore load) |
| Low stock threshold | 250 g | Used by the statistics sensor and the cards |
| Enable social & gamification features | disabled | Quests, TigerSquad, XP, chips, support, trophies, friends, notifications (“TigerTag Social” device) |
| Show the 3D workshop in the sidebar (beta) | enabled | Adds a 3D view of your racks, spools and printers to the sidebar. Beta feature: it can be turned off here at any time. To show it in a dashboard, use a Webpage (`iframe`) card with the URL `/tigertag_3d/index.html`. |

### 3. Add the Lovelace resources (YAML mode only)

The files are served directly by the integration. In **YAML mode**, add to `configuration.yaml`:

```yaml
lovelace:
  resources:
    - url: /local/tigertag-card.js
      type: module
    - url: /local/tigertag-nfc-card.js
      type: module
    - url: /local/tigertag-quests-card.js
      type: module
    - url: /local/tigertag-trophies-card.js
      type: module
    - url: /local/tigertag-social-card.js
      type: module
    - url: /local/tigertag-squad-card.js
      type: module
    - url: /local/tigertag-stock-card.js
      type: module
```

In **UI mode**, the resource is registered automatically.

### 4. Add the cards to the dashboard

| Card | Content |
|------|---------|
| `custom:tigertag-card` | Inventory: grid, table, racks and AMS |
| `custom:tigertag-nfc-card` | Spool scanned by NFC |
| `custom:tigertag-quests-card` | Daily quests (social option) |
| `custom:tigertag-trophies-card` | Trophy album (social option) |
| `custom:tigertag-social-card` | Profile, friends, requests, notifications (social option) |
| `custom:tigertag-squad-card` | TigerSquad badge (social option) |
| `custom:tigertag-stock-card` | Shopping & stock: stock value, reorder list, cart, lists, TigerScale |

```yaml
type: custom:tigertag-card
grid_options:
  columns: 48
  rows: auto
```

---

<!-- Mobile section hidden for now
## TigerHome NFC mobile app (Android)

The TigerHome NFC Flutter app (≥ 1.6.0) is maintained in a private local repository.

1. Install the TigerHome NFC 1.6.0 APK on the phone.
2. In Home Assistant, open the TigerTag card → **QR** button (or the *TigerHome NFC* panel), give the phone a name → **Generate pairing QR**.
3. In the app: **Configuration → Scan QR** (or manual code). That's all.

Then: put the phone on a spool → its sheet opens (weight, location, temperatures, HueForge TD,
chip content decoded offline) and, if the option is enabled, the Home Assistant TigerTag card shows the same spool.

### Security model

| Before (v1/v2) | Now (v3) |
|----------------|----------|
| *Long-lived* HA token (**full administrator** access to the home) typed into the card, stored in the browser's `localStorage` and put **in clear text in the QR** | The QR holds a **single-use code valid for 10 min**; the app exchanges it for a **device token** |
| Token stored in clear text in Android preferences | Token in the **Android Keystore** (EncryptedSharedPreferences), Android backups disabled |
| The token opened the whole Home Assistant API | The token opens **only** `/api/tigertag/mobile/*`: inventory, scan, weight — nothing else |
| No revocation | Device list + **revocation** in the card / the panel |
| QR library loaded from an external CDN | Embedded QR library, served by Home Assistant |
| — | Home Assistant stores only the **SHA-256** of the token; anti-bruteforce (429) + native HA IP ban |
| — | The app refuses to send the token over **HTTP outside the local network** (HTTPS required remotely) |

Exposed API (authentication `Authorization: Bearer ttm1.<id>.<secret>`):

| Method | Path | Role |
|--------|------|------|
| POST | `/api/tigertag/mobile/pair` | pairing code exchange (no token) |
| GET / DELETE | `/api/tigertag/mobile/device` | status / unpairing by the app |
| GET | `/api/tigertag/mobile/inventory` | spool list (twins deduplicated) |
| GET | `/api/tigertag/mobile/spool/{uid}` | a spool's sheet |
| POST | `/api/tigertag/mobile/scan` | NFC scan (opens the sheet in HA, resolves the chip labels) |
| POST | `/api/tigertag/mobile/weight` | weight update (twin included) |
| GET | `/api/tigertag/mobile/states[/{entity_id}]` | filtered equivalent of `/api/states`: **only** `sensor.tigertag_*` and Bambu AMS slots |
| POST | `/api/tigertag/mobile/services/{service}` | TigerTag services only (weight, tare, rack, AMS, scan, refresh) |
| POST | `/api/tigertag/mobile/bambu_profiles` | Bambu filament profiles for a spool + an AMS slot |

---

-->

## Created entities

For each TigerTag spool:

| Entity | Type | Description |
|--------|------|-------------|
| `sensor.tigertag_{uid}` | Sensor | Available weight + all attributes |
| `number.tigertag_{uid}` | Number | Editable weight |

### Global sensor

| Entity | Description |
|--------|-------------|
| `sensor.tigertag_statistiques` | Global statistics + rack data |
| `sensor.tigertag_a_racheter`, `_valeur_stock` | Restocking and stock value |
| `sensor.tigertag_listes`, `_panier`, `_favoris`, `_balances` | Lists, cart, favourites, TigerScale (not read for now) |
| `sensor.tigertag_quetes`, `_tigersquad`, `_xp`, `_puces`, `_puces_certifiees`, `_soutien`, `_trophees`, `_amis`, `_demandes_ami`, `_notifications` | Social option |

Events for your automations (social option): `tigertag_new_trophy`, `tigertag_friend_request`.

### Spool sensor attributes

| Attribute | Description |
|-----------|-------------|
| `uid` | Unique identifier of the RFID chip |
| `brand` | Brand |
| `material` | Material (PLA, PETG, ABS…) |
| `color_name` | Colour name |
| `color_hex` | Colour in hexadecimal (#rrggbb) |
| `img_url` | Product image URL (TigerTag+) |
| `nozzle_temp_min/max` | Recommended nozzle temperatures |
| `bed_temp_min/max` | Recommended bed temperatures |
| `dry_temp` | Drying temperature |
| `dry_time_hours` | Drying duration |
| `ams_location` | Bambu Lab AMS slot (e.g. `sensor.p2s_ams_1_emplacement_1`) |
| `rack_id` | Firestore identifier of the rack |
| `rack_level` | Level in the rack (0-based index, shown as A/B/C in the card) |
| `rack_position` | Position in the level (0-based index, shown as 1/2/3 in the card) |
| `has_twin` | `true` if the spool has 2 RFID chips |
| `twin_uid` | UID of the twin chip |
| `is_plus` | `true` if TigerTag+ / TigerData+ |
| `tier` | `TigerTag`, `TigerTag+`, `TigerTag Init`, `TigerData`, `TigerData+` (official terminology) |
| `td` | HueForge Transmission Distance |
| `message` / `emoji` | Free message from the chip |
| `low_stock` | `true` below the configured threshold |
| `container_weight` | Official tare (g) |
| `link_msds/tds/rohs/reach` | Links to the technical data sheets |

### Statistics sensor attributes

| Attribute | Description |
|-----------|-------------|
| `count_unique` | Number of unique spools |
| `total_weight_kg` | Total stock weight (kg) |
| `count_low_stock` | Spools below the low stock threshold (option, 250 g by default) |
| `low_stock_uids` | List of low stock UIDs (handy for automations) |
| `count_digital` | TigerData spools (without chip) |
| `racks` | Complete rack grid with the position of each spool |
| `ui_settings` | Shared preferences of the Rack view |
| `live` | `true` when TigerTag changes arrive live |

---

## Available services

### `tigertag.update_spool_weight`
Updates a spool's weight. Handles Twin Tags automatically.

```yaml
service: tigertag.update_spool_weight
data:
  uid: "1D01FDF60D1080"
  weight: 750
  container_weight: 0  # tare already subtracted by the card
```

### `tigertag.set_spool_rack`
Assigns a spool to a rack, a level and a position. Automatically propagated to the Twin Tag. Frees the slot's previous occupant in case of conflict.

```yaml
service: tigertag.set_spool_rack
data:
  uid: "1D01FDF60D1080"
  rack_id: "s532byruI7MAwacTHus0"
  level: 0      # 0 = level A
  position: 2   # 0-based
```

To remove a spool from the rack:
```yaml
service: tigertag.set_spool_rack
data:
  uid: "1D01FDF60D1080"
  rack_id: null
```

### `tigertag.set_bambu_ams_filament`
Sends the filament configuration to a Bambu Lab AMS slot. Automatically removes the spool from its rack. If the slot is empty, the settings are sent as soon as the printer detects the spool.

```yaml
service: tigertag.set_bambu_ams_filament
data:
  uid: "1D01FDF60D1080"
  tray_entity_id: "sensor.p2s_ams_1_emplacement_1"
```

### `tigertag.set_printer_slot`
Loads a spool into a slot of any printer declared in Tiger Studio (all brands). Automatically removes the spool from its rack; the replaced spool goes back to its rack slot if that slot is free. The identifiers are in the `studio_printers` attribute of `sensor.tigertag_statistiques`.

```yaml
service: tigertag.set_printer_slot
data:
  uid: "1D01FDF60D1080"
  brand: "creality"
  printer_id: "YOUR_PRINTER_ID"
  unit_id: "cfs_0"
  slot_index: 0   # 0-based
```

### `tigertag.set_spool_tare`
Sets a custom tare (unofficial masterspool).

```yaml
service: tigertag.set_spool_tare
data:
  uid: "1D01FDF60D1080"
  tare: 180
```

### `tigertag.set_spool_container`
Changes a spool's body (Masterspool); the tare follows. Fields: `uid`, `container_id` (list in the `containers` attribute of `sensor.tigertag_statistiques`).

### `tigertag.toggle_rack_slot_lock`
Locks or unlocks a slot. Fields: `rack_id`, `level` (0 = A), `position` (0 = 1), `depth` (optional, 0 = front).

### `tigertag.fetch_bambu_profiles`
Retrieves the filament profiles offered by the Bambu Lab printer for a spool. Fields: `device_id`, `uid`.

### `tigertag.import_bambu_profiles`
Imports custom filaments from Bambu Studio (used by the card) and replaces those imported before. Field: `profiles` (contents of the `.json` files in the Bambu Studio `user` folder).

### `tigertag.save_ui_settings`
Saves the Rack view preferences (used by the card). Optional fields: `rack_layout`, `env_sensors`, `rack_prefs`, `rack_style` (`gauge` or `photo`).

### `tigertag.refresh`
Forces an immediate inventory refresh.

```yaml
service: tigertag.refresh
```

### `tigertag.nfc_scan`
Opens a spool's sheet in the TigerTag cards (`tigertag_nfc_scan` event). Handy with an
NFC sticker read by the Home Assistant companion app.

```yaml
service: tigertag.nfc_scan
data:
  uid: "1D01FDF60D1080"
```

> Since v3, all services **fail explicitly** (unknown UID, locked slot, rack out of range,
> Firestore write refused…) instead of ignoring the error: the card shows a message.

---

## Important business rules

- **Rack ↔ AMS are exclusive**: assigning a rack clears the AMS slot, and vice versa
- **One occupant per slot**: assigning a spool to an occupied slot automatically ejects the occupant
- **Firebase takes precedence**: if out of sync, Firestore data always wins at the next refresh
- **Twin Tag**: all rack and weight operations are propagated to both UIDs in **a single atomic Firestore commit**
- **Locked slots**: the `lockedSlots` defined in Tiger Studio Manager are respected
- **Never creates**: a write to a non-existent spool is refused (`currentDocument.exists`)

---

## Automation examples

### Low stock alert
```yaml
automation:
  trigger:
    platform: numeric_state
    entity_id: sensor.tigertag_statistiques
    attribute: count_low_stock
    above: 0
  action:
    service: notify.mobile_app
    data:
      message: "{{ state_attr('sensor.tigertag_statistiques', 'count_low_stock') }} bobine(s) en stock faible !"
```

---

## Lovelace card — tigertag-card

The card is automatically available after installation.

### Card features
- Three views: grid (product image or coloured SVG), table (location, colour, update date) and racks
- Colour filter, Refill / TD / Favorites badges, automatic opening after an NFC scan
- Spool details in a side panel or centred window, with quick weight buttons
- Search by brand, material, colour, UID
- Filters by rack, AMS, low stock
- Side panel with full details, weight editing, location management
- Rack selection with 🟢 free / 🔴 occupied indicators per level (A/B/C) and position (1/2/3…)
- Automatic detection of Bambu Lab printers and their AMS trays
- Automatic deduplication of Twin Tags
- Differential display updates (no flickering on hover)

### Rack view
- **🎨 Gauge** or **🖼️ Photos** modes, 3D stepped shelves, AMS / EXT. of Bambu Lab printers (dropping a spool opens the filament profile choice)
- **⚙️ Options** menu: style, position of the “Unstored” area (top, bottom, left, right), statistics displayed, hidden racks, slot locking
- **Manage racks**: moving with snapping, automatic repositioning without overlap, colour per rack and printer
- **Sensors & thresholds**: temperature and humidity per rack, row, depth, printer or AMS, Warning / Alert thresholds and visual effects
- These settings are stored in Home Assistant and shared between browsers; those of a browser are picked up automatically if Home Assistant has none yet

### YAML configuration
```yaml
type: custom:tigertag-card
title: Mon stock de filaments
default_view: racks     # grid (default), table or racks
panel_mode: drawer      # drawer (side panel) or modal (centred window)
nfc_selection: true     # opens the sheet after an NFC scan
default_tab: info       # info, weight or location
tabs:
  info: true
  weight: true
  location: true
```

---

## Debugging

Enable detailed logs in `configuration.yaml`:

```yaml
logger:
  default: warning
  logs:
    custom_components.tigertag: debug
```

---

## Contributions

Contributions are welcome! Feel free to open an issue or a pull request.

### Project structure

```
custom_components/tigertag/
├── __init__.py          # Setup, v3 migration, front-end files
├── api.py               # Firebase REST client (auth, paginated Firestore, atomic commits)
├── services.py          # HA services (validation, explicit errors)
├── diagnostics.py       # Diagnostics (sensitive data redacted)
├── bambu.py             # TigerTag → Bambu Lab AMS protocol translation
├── config_flow.py       # HA configuration interface (email/password or token)
├── const.py             # Constants
├── live.py             # Firestore live updates
├── coordinator.py       # DataUpdateCoordinator
├── helpers.py           # Shared functions
├── number.py            # Editable weight entities
├── sensor.py            # Sensor entities + statistics
├── storage.py           # Local persistence (AMS slots, profiles, references)
├── tigertag-card.js     # Custom Lovelace card
├── tigertag-nfc-card.js # “NFC scanner” card
├── services.yaml        # Service declarations
├── manifest.json        # HACS manifest
└── translations/        # FR/EN/DE/ES/IT/NL/PL/PT/PT-BR/RU/TR/ZH-Hans translations
    ├── fr.json
    ├── en.json
    ├── de.json
    ├── es.json
    ├── it.json
    ├── nl.json
    ├── pl.json
    ├── pt.json
    ├── pt-BR.json
    ├── ru.json
    ├── tr.json
    └── zh-Hans.json
```

### Tests

```bash
pip install pytest-homeassistant-custom-component
pytest            # migration, config flow, services, security
```

---

## Licence

This project is under the **MIT** licence. See [LICENSE](LICENSE).

---

## Disclaimer

This project is **independent and not affiliated** with TigerTag Project. The TigerTag, TigerTag+ and TigerTag Studio trademarks are the property of their respective owners. Use of this integration is at the user's own risk. The author declines all liability for data loss or malfunction.

This integration uses TigerTag's public API. Its operation may be affected by API changes without notice.

---

## Acknowledgements

- [TigerTag Project](https://tigertag.io) for their filament management system
- [greghesp/ha-bambulab](https://github.com/greghesp/ha-bambulab) for the Bambu Lab integration
- The Home Assistant community

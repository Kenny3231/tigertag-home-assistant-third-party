[English](../README.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Español](README.es.md) · [Italiano](README.it.md) · [Nederlands](README.nl.md) · [Polski](README.pl.md) · [Português](README.pt.md) · [Português (Brasil)](README.pt-BR.md) · [Русский](README.ru.md) · [Türkçe](README.tr.md) · [简体中文](README.zh-Hans.md)

🌐 **[Website](https://kenny3231.github.io/tigertag-home-assistant-third-party/?lang=nl)**

# tigertag-home-assistant-third-party — Home Assistant-integratie

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-orange.svg)](https://github.com/hacs/integration)
[![GitHub release](https://img.shields.io/github/release/Kenny3231/tigertag-home-assistant-third-party.svg)](https://github.com/Kenny3231/tigertag-home-assistant-third-party/releases)
![Maintenance](https://img.shields.io/maintenance/yes/2026.svg)

> **⚠️ Waarschuwing**: Deze integratie is een **onofficieel communityproject dat niet verbonden is** met TigerTag Project. Ze gebruikt de openbare API van TigerTag en wordt niet onderschreven, ondersteund of onderhouden door TigerTag Project.

---

## Over dit project

Met deze Home Assistant-integratie synchroniseert u uw voorraad [TigerTag](https://tigertag.io)-filamentspoelen rechtstreeks in Home Assistant.

Ze bevat:
- Een **HA-integratie** (sensoren, number-entiteiten) voor elke spoel
- Een **eigen Lovelace-kaart** (`tigertag-card`) om uw voorraad visueel te beheren

---

## Functies

- 📦 **Gesynchroniseerde voorraad** — al uw TigerTag-spoelen in HA, live bijgewerkt (volledige verversing alleen als de liveverbinding wegvalt + handmatige knop)
- ⚖️ **Gewicht aanpassen** — pas het resterende gewicht rechtstreeks in de kaart of via een HA-service aan
- 🔗 **Twin Tag** — automatische ontdubbeling van spoelen met 2 RFID-chips, rek/gewicht wordt op beide UID's doorgevoerd
- 🖼️ **Productafbeeldingen** — officiële foto voor TigerTag+, dynamische gekleurde SVG voor klassieke TigerTags
- 🗄️ **Opslagrekken** — wijs elke spoel toe aan een rek, een niveau (A, B, C…) en een positie (1, 2, 3…)
- 🏭 **Bambu Lab-integratie** — de filamentconfiguratie naar de AMS van uw printer sturen, inclusief uw eigen Bambu Studio-profielen, die alleen op compatibele printers worden aangeboden
- 🧱 **Rekweergave** — visuele rekken en AMS, slepen en neerzetten, vergrendelbare slots, temperatuur-/vochtigheidssensoren met alarmen
- 🔄 **Gedeelde instellingen** — de indeling van de rekweergave wordt in Home Assistant opgeslagen en is op al uw apparaten gelijk
- 🏆 **Sociale functies (optie)** — quests, TigerSquad, trofeeën, vrienden
- 🧊 **3D-werkplaats (beta)** — Voegt een 3D-weergave van je rekken, spoelen en printers toe aan de zijbalk.
- 📊 **Statistiekensensor** — aantal spoelen, totaalgewicht, lage voorraad, spoelen in de AMS, rekkenraster
- 🌡️ **Printparameters** — nozzle-/bedtemperaturen en drogen als attributen
- 🗑️ **Automatisch opschonen** — spoelen die in de TigerTag-app zijn verwijderd, verdwijnen uit HA
- 🌍 **Vertalingen** — Français, English, Deutsch, Español, Italiano, Nederlands, Polski, Português, Português (Brasil), Русский, Türkçe, 简体中文
- 🔐 **Beveiliging v3** — wachtwoord wordt nooit opgeslagen, atomaire en gevalideerde Firestore-schrijfacties

---

## Vereisten

- Home Assistant 2024.1 of hoger
- TigerTag-account
- [HACS](https://hacs.xyz) geïnstalleerd

### Optioneel
- Integratie [ha-bambulab](https://github.com/greghesp/ha-bambulab) om naar de Bambu Lab-AMS te sturen

---

## Installatie via HACS

### Aanbevolen methode (HACS)

1. Open HACS in Home Assistant
2. Klik op het menu ⋮ → **Aangepaste repositories**
3. Voeg de URL toe: `https://github.com/Kenny3231/tigertag-home-assistant-third-party`
4. Categorie: **Integratie**
5. Klik op **TigerTag** → **Downloaden**
6. Herstart Home Assistant

### Handmatige installatie

1. Kopieer de map `custom_components/tigertag/` naar uw map `config/custom_components/`
2. Herstart Home Assistant

---

## Configuratie

### 1. De integratie toevoegen

**Instellingen → Apparaten & diensten → Integratie toevoegen → TigerTag**

Kies uw authenticatiemodus:

#### Modus e-mail / wachtwoord
Vul uw TigerTag-e-mailadres en wachtwoord in. Het wachtwoord dient **uitsluitend** om
een Firebase-sessietoken te verkrijgen: het wordt **nooit opgeslagen** in Home Assistant (sinds v3).
Verloopt de sessie, dan toont Home Assistant de melding ‘Herauthenticatie vereist’.

#### Modus token
Plak het Firebase-refreshtoken dat u verkrijgt met de toepassing [TigerTag-Token 1.1.0.exe](https://github.com/Kenny3231/tigertag-home-assistant-third-party/releases) (broncode: [tools/tigertag-token](../tools/tigertag-token)), beschikbaar op GitHub. Het e-mailadres is in deze modus optioneel.

### 2. Opties

**Instellingen → Apparaten & diensten → TigerTag → Configureren**:

| Optie | Standaard | Beschrijving |
|-------|-----------|--------------|
| Verversingsinterval | 5 min | Alleen gebruikt als de liveverbinding is weggevallen: anders wordt niets opnieuw gelezen. Minimaal 5 min (aanbeveling van TigerTag om de Firestore-belasting te beperken) |
| Drempel lage voorraad | 250 g | Gebruikt door de statistiekensensor en de kaarten |
| Sociale functies & gamification inschakelen | uitgeschakeld | Quests, TigerSquad, XP, chips, steun, trofeeën, vrienden, meldingen (apparaat ‘TigerTag Social’) |
| 3D-werkplaats in de zijbalk tonen (bèta) | ingeschakeld | Voegt een 3D-weergave van je rekken, spoelen en printers toe aan de zijbalk. Bètafunctie: je kunt die hier altijd uitschakelen. Gebruik voor een dashboard een webpagina-kaart (`iframe`) met de URL `/tigertag_3d/index.html`. |

### 3. De Lovelace-resources toevoegen (alleen YAML-modus)

De bestanden worden rechtstreeks door de integratie aangeboden. Voeg in **YAML-modus** toe aan `configuration.yaml`:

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

In **UI-modus** wordt de resource automatisch geregistreerd.

### 4. De kaarten aan het dashboard toevoegen

| Kaart | Inhoud |
|-------|--------|
| `custom:tigertag-card` | Voorraad: raster, tabel, rekken en AMS |
| `custom:tigertag-nfc-card` | Via NFC gescande spoel |
| `custom:tigertag-quests-card` | Dagelijkse quests (sociale optie) |
| `custom:tigertag-trophies-card` | Trofeeënalbum (sociale optie) |
| `custom:tigertag-social-card` | Profiel, vrienden, verzoeken, meldingen (sociale optie) |
| `custom:tigertag-squad-card` | TigerSquad-badge (sociale optie) |
| `custom:tigertag-stock-card` | Inkoop & voorraad: voorraadwaarde, bij te bestellen spoelen, winkelwagen, lijsten, TigerScale |

```yaml
type: custom:tigertag-card
grid_options:
  columns: 48
  rows: auto
```

---

<!-- Mobiel gedeelte voorlopig verborgen
## Mobiele app TigerHome NFC (Android)

De Flutter-app TigerHome NFC (≥ 1.6.0) wordt onderhouden in een privé lokale repository.

1. Installeer de APK TigerHome NFC 1.6.0 op de telefoon.
2. Open in Home Assistant de TigerTag-kaart → knop **QR** (of het paneel *TigerHome NFC*), geef de telefoon een naam → **Koppel-QR genereren**.
3. In de app: **Configuratie → QR scannen** (of handmatige code). Dat is alles.

Daarna: leg de telefoon op een spoel → de fiche opent (gewicht, locatie, temperaturen, HueForge TD,
offline gedecodeerde chipinhoud) en, als de optie actief is, toont de TigerTag-kaart van Home Assistant dezelfde spoel.

### Beveiligingsmodel

| Voorheen (v1/v2) | Nu (v3) |
|------------------|---------|
| *Langdurig* HA-token (**volledige beheerderstoegang** tot het huis) ingevoerd in de kaart, opgeslagen in de `localStorage` van de browser en **onversleuteld in de QR** gezet | De QR bevat een **eenmalige code die 10 min geldig is**; de app ruilt deze in voor een **apparaattoken** |
| Token onversleuteld opgeslagen in de Android-voorkeuren | Token in de **Android Keystore** (EncryptedSharedPreferences), Android-back-ups uitgeschakeld |
| Het token opende de volledige Home Assistant-API | Het token opent **alleen** `/api/tigertag/mobile/*`: voorraad, scan, gewicht — niets anders |
| Geen intrekking | Apparatenlijst + **intrekken** in de kaart / het paneel |
| QR-bibliotheek geladen van een externe CDN | Ingebouwde QR-bibliotheek, aangeboden door Home Assistant |
| — | Home Assistant slaat alleen de **SHA-256** van het token op; anti-bruteforce (429) + ingebouwde IP-blokkering van HA |
| — | De app weigert het token via **HTTP buiten het lokale netwerk** te versturen (op afstand is HTTPS verplicht) |

Aangeboden API (authenticatie `Authorization: Bearer ttm1.<id>.<secret>`):

| Methode | Pad | Rol |
|---------|-----|-----|
| POST | `/api/tigertag/mobile/pair` | inwisselen van de koppelcode (zonder token) |
| GET / DELETE | `/api/tigertag/mobile/device` | status / ontkoppelen door de app |
| GET | `/api/tigertag/mobile/inventory` | lijst van spoelen (twins ontdubbeld) |
| GET | `/api/tigertag/mobile/spool/{uid}` | fiche van een spoel |
| POST | `/api/tigertag/mobile/scan` | NFC-scan (opent de fiche in HA, zet de labels van de chip om) |
| POST | `/api/tigertag/mobile/weight` | gewicht bijwerken (inclusief twin) |
| GET | `/api/tigertag/mobile/states[/{entity_id}]` | gefilterde tegenhanger van `/api/states`: **uitsluitend** `sensor.tigertag_*` en Bambu AMS-slots |
| POST | `/api/tigertag/mobile/services/{service}` | alleen TigerTag-services (gewicht, tarra, rek, AMS, scan, refresh) |
| POST | `/api/tigertag/mobile/bambu_profiles` | Bambu-filamentprofielen voor een spoel + een AMS-slot |

---

-->

## Aangemaakte entiteiten

Voor elke TigerTag-spoel:

| Entiteit | Type | Beschrijving |
|----------|------|--------------|
| `sensor.tigertag_{uid}` | Sensor | Beschikbaar gewicht + alle attributen |
| `number.tigertag_{uid}` | Number | Aanpasbaar gewicht |

### Algemene sensor

| Entiteit | Beschrijving |
|----------|--------------|
| `sensor.tigertag_statistiques` | Algemene statistieken + rekgegevens |
| `sensor.tigertag_a_racheter`, `_valeur_stock` | Bijbestellen en voorraadwaarde |
| `sensor.tigertag_listes`, `_panier`, `_favoris`, `_balances` | Lijsten, winkelwagen, favorieten, TigerScale (voorlopig niet gelezen) |
| `sensor.tigertag_quetes`, `_tigersquad`, `_xp`, `_puces`, `_puces_certifiees`, `_soutien`, `_trophees`, `_amis`, `_demandes_ami`, `_notifications` | Sociale optie |

Gebeurtenissen voor uw automatiseringen (sociale optie): `tigertag_new_trophy`, `tigertag_friend_request`.

### Attributen van de spoelsensor

| Attribuut | Beschrijving |
|-----------|--------------|
| `uid` | Unieke identificatie van de RFID-chip |
| `brand` | Merk |
| `material` | Materiaal (PLA, PETG, ABS…) |
| `color_name` | Naam van de kleur |
| `color_hex` | Kleur in hexadecimaal (#rrggbb) |
| `img_url` | URL van de productafbeelding (TigerTag+) |
| `nozzle_temp_min/max` | Aanbevolen nozzletemperaturen |
| `bed_temp_min/max` | Aanbevolen bedtemperaturen |
| `dry_temp` | Droogtemperatuur |
| `dry_time_hours` | Droogtijd |
| `ams_location` | Bambu Lab AMS-slot (bv. `sensor.p2s_ams_1_emplacement_1`) |
| `rack_id` | Firestore-identificatie van het rek |
| `rack_level` | Niveau in het rek (index vanaf 0, in de kaart getoond als A/B/C) |
| `rack_position` | Positie in het niveau (index vanaf 0, in de kaart getoond als 1/2/3) |
| `has_twin` | `true` als de spoel 2 RFID-chips heeft |
| `twin_uid` | UID van de tweelingchip |
| `is_plus` | `true` bij TigerTag+ / TigerData+ |
| `tier` | `TigerTag`, `TigerTag+`, `TigerTag Init`, `TigerData`, `TigerData+` (officiële terminologie) |
| `td` | HueForge Transmission Distance |
| `message` / `emoji` | Vrij bericht van de chip |
| `low_stock` | `true` onder de ingestelde drempel |
| `container_weight` | Officiële tarra (g) |
| `link_msds/tds/rohs/reach` | Links naar de technische fiches |

### Attributen van de statistiekensensor

| Attribuut | Beschrijving |
|-----------|--------------|
| `count_unique` | Aantal unieke spoelen |
| `total_weight_kg` | Totaalgewicht van de voorraad (kg) |
| `count_low_stock` | Spoelen onder de drempel lage voorraad (optie, standaard 250 g) |
| `low_stock_uids` | Lijst van UID's met lage voorraad (handig voor automatiseringen) |
| `count_digital` | TigerData-spoelen (zonder chip) |
| `racks` | Volledig rekkenraster met de positie van elke spoel |
| `ui_settings` | Gedeelde voorkeuren van de rekweergave |
| `live` | `true` wanneer TigerTag-wijzigingen live binnenkomen |

---

## Beschikbare services

### `tigertag.update_spool_weight`
Werkt het gewicht van een spoel bij. Verwerkt Twin Tags automatisch.

```yaml
service: tigertag.update_spool_weight
data:
  uid: "1D01FDF60D1080"
  weight: 750
  container_weight: 0  # tarra al door de kaart afgetrokken
```

### `tigertag.set_spool_rack`
Wijst een spoel toe aan een rek, een niveau en een positie. Wordt automatisch doorgevoerd op de Twin Tag. Haalt bij een conflict de vorige spoel uit het slot.

```yaml
service: tigertag.set_spool_rack
data:
  uid: "1D01FDF60D1080"
  rack_id: "s532byruI7MAwacTHus0"
  level: 0      # 0 = niveau A
  position: 2   # vanaf 0
```

Een spoel uit het rek halen:
```yaml
service: tigertag.set_spool_rack
data:
  uid: "1D01FDF60D1080"
  rack_id: null
```

### `tigertag.set_bambu_ams_filament`
Stuurt de filamentconfiguratie naar een Bambu Lab AMS-slot. Haalt de spoel automatisch uit het rek. Als de sleuf leeg is, worden de instellingen verzonden zodra de printer de spoel detecteert.

```yaml
service: tigertag.set_bambu_ams_filament
data:
  uid: "1D01FDF60D1080"
  tray_entity_id: "sensor.p2s_ams_1_emplacement_1"
```

### `tigertag.set_printer_slot`
Laadt een spoel in een slot van elke printer die in Tiger Studio is aangemaakt (alle merken). Haalt de spoel automatisch uit het rek; de vervangen spoel gaat terug naar haar rekplek als die vrij is. De ID's staan in het attribuut `studio_printers` van `sensor.tigertag_statistiques`.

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
Stelt een eigen tarra in (onofficiële masterspool).

```yaml
service: tigertag.set_spool_tare
data:
  uid: "1D01FDF60D1080"
  tare: 180
```

### `tigertag.set_spool_container`
Wijzigt de lege spoel (Masterspool) van een spoel; de tarra volgt. Velden: `uid`, `container_id` (lijst in het attribuut `containers` van `sensor.tigertag_statistiques`).

### `tigertag.toggle_rack_slot_lock`
Vergrendelt of ontgrendelt een slot. Velden: `rack_id`, `level` (0 = A), `position` (0 = 1), `depth` (optioneel, 0 = vooraan).

### `tigertag.fetch_bambu_profiles`
Haalt de filamentprofielen op die de Bambu Lab-printer voor een spoel aanbiedt. Velden: `device_id`, `uid`.

### `tigertag.import_bambu_profiles`
Importeert de eigen filamenten uit Bambu Studio (gebruikt door de kaart) en vervangt de eerder geïmporteerde. Veld: `profiles` (inhoud van de `.json`-bestanden in de map `user` van Bambu Studio).

### `tigertag.save_ui_settings`
Slaat de voorkeuren van de rekweergave op (gebruikt door de kaart). Optionele velden: `rack_layout`, `env_sensors`, `rack_prefs`, `rack_style` (`gauge` of `photo`).

### `tigertag.refresh`
Forceert een onmiddellijke verversing van de voorraad.

```yaml
service: tigertag.refresh
```

### `tigertag.nfc_scan`
Opent de fiche van een spoel in de TigerTag-kaarten (gebeurtenis `tigertag_nfc_scan`). Handig met een
NFC-sticker die door de Home Assistant-companion-app wordt gelezen.

```yaml
service: tigertag.nfc_scan
data:
  uid: "1D01FDF60D1080"
```

> Sinds v3 **mislukken alle services expliciet** (onbekende UID, vergrendeld slot, rek buiten bereik,
> geweigerde Firestore-schrijfactie…) in plaats van de fout te negeren: de kaart toont een bericht.

---

## Belangrijke bedrijfsregels

- **Rek ↔ AMS exclusief**: een rek toewijzen wist het AMS-slot, en omgekeerd
- **Eén spoel per slot**: een spoel aan een bezet slot toewijzen haalt de vorige spoel er automatisch uit
- **Firebase heeft voorrang**: bij verschillen hebben de Firestore-gegevens altijd gelijk bij de volgende verversing
- **Twin Tag**: alle rek- en gewichtsbewerkingen worden in **één atomaire Firestore-commit** op beide UID's doorgevoerd
- **Vergrendelde slots**: de in Tiger Studio Manager ingestelde `lockedSlots` worden gerespecteerd
- **Nooit aanmaken**: een schrijfactie naar een niet-bestaande spoel wordt geweigerd (`currentDocument.exists`)

---

## Voorbeelden van automatiseringen

### Waarschuwing bij lage voorraad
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

## Lovelace-kaart — tigertag-card

De kaart is na de installatie automatisch beschikbaar.

### Functies van de kaart
- Drie weergaven: raster (productafbeelding of gekleurde SVG), tabel (locatie, kleur, datum van bijwerken) en rekken
- Filter op kleur, badges Refill / TD / Favorieten, automatisch openen na een NFC-scan
- Spoeldetails in een zijpaneel of gecentreerd venster, met snelle gewichtsknoppen
- Zoeken op merk, materiaal, kleur, UID
- Filters op rek, AMS, lage voorraad
- Zijpaneel met alle details, gewicht aanpassen, locatiebeheer
- Rekkeuze met indicatoren 🟢 vrij / 🔴 bezet per niveau (A/B/C) en positie (1/2/3…)
- Automatische detectie van Bambu Lab-printers en hun AMS-trays
- Automatische ontdubbeling van Twin Tags
- Differentiële bijwerking van de weergave (geen geflikker bij aanwijzen)

### Rekweergave
- Modi **🎨 Niveau** of **🖼️ Foto's**, planken als 3D-trap, AMS / EXT. van Bambu Lab-printers (een spoel neerzetten opent de keuze van het filamentprofiel)
- Menu **⚙️ Opties**: stijl, positie van de zone ‘Niet opgeborgen’ (boven, onder, links, rechts), getoonde statistieken, verborgen rekken, slots vergrendelen
- **Rekken beheren**: verplaatsen met magnetisch uitlijnen, automatisch herschikken zonder overlap, kleur per rek en printer
- **Sensoren & drempels**: temperatuur en vochtigheid per rek, rij, diepte, printer of AMS, drempels Waarschuwing / Alarm en visuele effecten
- Deze instellingen worden in Home Assistant opgeslagen en tussen browsers gedeeld; die van een browser worden automatisch overgenomen als Home Assistant er nog geen heeft

### YAML-configuratie
```yaml
type: custom:tigertag-card
title: Mon stock de filaments
default_view: racks     # grid (standaard), table of racks
panel_mode: drawer      # drawer (zijpaneel) of modal (gecentreerd venster)
nfc_selection: true     # opent de fiche na een NFC-scan
default_tab: info       # info, weight of location
tabs:
  info: true
  weight: true
  location: true
```

---

## Foutopsporing

Schakel gedetailleerde logboeken in via `configuration.yaml`:

```yaml
logger:
  default: warning
  logs:
    custom_components.tigertag: debug
```

---

## Bijdragen

Bijdragen zijn welkom! Aarzel niet om een issue of een pull request te openen.

### Projectstructuur

```
custom_components/tigertag/
├── __init__.py          # Setup, v3-migratie, front-endbestanden
├── api.py               # Firebase REST-client (authenticatie, gepagineerde Firestore, atomaire commits)
├── services.py          # HA-services (validatie, expliciete fouten)
├── diagnostics.py       # Diagnostiek (gevoelige gegevens gemaskeerd)
├── bambu.py             # Vertaling TigerTag → Bambu Lab AMS-protocol
├── config_flow.py       # HA-configuratie-interface (email/password of token)
├── const.py             # Constanten
├── live.py             # Firestore live updates
├── coordinator.py       # DataUpdateCoordinator
├── helpers.py           # Gedeelde functies
├── number.py            # Aanpasbare gewichtsentiteiten
├── sensor.py            # Sensorentiteiten + statistieken
├── storage.py           # Lokale opslag (AMS-slots, profielen, referenties)
├── tigertag-card.js     # Eigen Lovelace-kaart
├── tigertag-nfc-card.js # Kaart ‘NFC-scanner’
├── services.yaml        # Declaratie van de services
├── manifest.json        # HACS-manifest
└── translations/        # Vertalingen FR/EN/DE/ES/IT/NL/PL/PT/PT-BR/RU/TR/ZH-Hans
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
pytest            # migratie, config flow, services, beveiliging
```

---

## Licentie

Dit project valt onder de **MIT**-licentie. Zie [LICENSE](../LICENSE).

---

## Disclaimer

Dit project is **onafhankelijk en niet verbonden** met TigerTag Project. De merken TigerTag, TigerTag+ en TigerTag Studio zijn eigendom van hun respectieve houders. Het gebruik van deze integratie is op eigen risico van de gebruiker. De auteur wijst alle aansprakelijkheid af bij gegevensverlies of storingen.

Deze integratie gebruikt de openbare API van TigerTag. De werking kan zonder voorafgaande kennisgeving worden beïnvloed door wijzigingen in de API.

---

## Dankbetuigingen

- [TigerTag Project](https://tigertag.io) voor hun systeem voor filamentbeheer
- [greghesp/ha-bambulab](https://github.com/greghesp/ha-bambulab) voor de Bambu Lab-integratie
- De Home Assistant-community

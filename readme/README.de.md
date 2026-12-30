[English](../README.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Español](README.es.md) · [Italiano](README.it.md) · [Nederlands](README.nl.md) · [Polski](README.pl.md) · [Português](README.pt.md) · [Português (Brasil)](README.pt-BR.md) · [Русский](README.ru.md) · [Türkçe](README.tr.md) · [简体中文](README.zh-Hans.md)

🌐 **[Website](https://kenny3231.github.io/tigertag-home-assistant-third-party/?lang=de)**

# tigertag-home-assistant-third-party — Home-Assistant-Integration

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-orange.svg)](https://github.com/hacs/integration)
[![GitHub release](https://img.shields.io/github/release/Kenny3231/tigertag-home-assistant-third-party.svg)](https://github.com/Kenny3231/tigertag-home-assistant-third-party/releases)
![Maintenance](https://img.shields.io/maintenance/yes/2026.svg)

> **⚠️ Hinweis**: Diese Integration ist ein **inoffizielles, nicht mit TigerTag Project verbundenes** Community-Projekt. Sie nutzt die öffentliche API von TigerTag und wird von TigerTag Project weder befürwortet noch unterstützt oder gepflegt.

---

## Über das Projekt

Mit dieser Home-Assistant-Integration synchronisieren Sie Ihren Bestand an [TigerTag](https://tigertag.io)-Filamentspulen direkt in Home Assistant.

Sie enthält:
- Eine **HA-Integration** (Sensoren, Number-Entitäten) für jede Spule
- Eine **eigene Lovelace-Karte** (`tigertag-card`) zur visuellen Verwaltung Ihres Bestands

---

## Funktionen

- 📦 **Synchronisierter Bestand** — alle Ihre TigerTag-Spulen in HA, live aktualisiert (vollständiger Abgleich nur bei unterbrochener Live-Verbindung + manuelle Schaltfläche)
- ⚖️ **Gewicht ändern** — ändern Sie das Restgewicht direkt in der Karte oder über einen HA-Dienst
- 🔗 **Twin Tag** — automatische Deduplizierung von Spulen mit 2 RFID-Chips, Regal/Gewicht werden auf beide UIDs übertragen
- 🖼️ **Produktbilder** — offizielles Foto für TigerTag+, dynamisches farbiges SVG für klassische TigerTags
- 🗄️ **Lagerregale** — weisen Sie jeder Spule ein Regal, eine Ebene (A, B, C…) und eine Position (1, 2, 3…) zu
- 🏭 **Bambu-Lab-Integration** — Senden der Filamentkonfiguration an das AMS Ihres Druckers, einschließlich Ihrer eigenen Bambu-Studio-Profile, die nur bei kompatiblen Druckern angeboten werden
- 🧱 **Regalansicht** — visuelle Regale und AMS, Drag-and-drop, sperrbare Plätze, Temperatur-/Feuchtesensoren mit Alarmen
- 🔄 **Geteilte Einstellungen** — das Layout der Regalansicht wird in Home Assistant gespeichert und ist auf allen Geräten identisch
- 🏆 **Social-Funktionen (Option)** — Quests, TigerSquad, Trophäen, Freunde
- 🧊 **3D-Werkstatt (beta)** — Fügt der Seitenleiste eine 3D-Ansicht Ihrer Regale, Spulen und Drucker hinzu.
- 📊 **Statistiksensor** — Anzahl der Spulen, Gesamtgewicht, niedriger Bestand, Spulen im AMS, Regalraster
- 🌡️ **Druckparameter** — Düsen-/Betttemperaturen und Trocknung als Attribute
- 🗑️ **Automatische Bereinigung** — in der TigerTag-App gelöschte Spulen verschwinden aus HA
- 🌍 **Übersetzungen** — Français, English, Deutsch, Español, Italiano, Nederlands, Polski, Português, Português (Brasil), Русский, Türkçe, 简体中文
- 🔐 **Sicherheit v3** — Passwort wird nie gespeichert, atomare und validierte Firestore-Schreibvorgänge

---

## Voraussetzungen

- Home Assistant 2024.1 oder neuer
- TigerTag-Konto
- [HACS](https://hacs.xyz) installiert

### Optional
- Integration [ha-bambulab](https://github.com/greghesp/ha-bambulab) zum Senden an das Bambu-Lab-AMS

---

## Installation über HACS

### Empfohlene Methode (HACS)

1. Öffnen Sie HACS in Home Assistant
2. Klicken Sie auf das Menü ⋮ → **Benutzerdefinierte Repositories**
3. Fügen Sie die URL hinzu: `https://github.com/Kenny3231/tigertag-home-assistant-third-party`
4. Kategorie: **Integration**
5. Klicken Sie auf **TigerTag** → **Herunterladen**
6. Starten Sie Home Assistant neu

### Manuelle Installation

1. Kopieren Sie den Ordner `custom_components/tigertag/` in Ihren Ordner `config/custom_components/`
2. Starten Sie Home Assistant neu

---

## Konfiguration

### 1. Integration hinzufügen

**Einstellungen → Geräte & Dienste → Integration hinzufügen → TigerTag**

Wählen Sie Ihren Authentifizierungsmodus:

#### Modus E-Mail / Passwort
Geben Sie Ihre TigerTag-E-Mail-Adresse und Ihr Passwort ein. Das Passwort dient **ausschließlich** dazu,
ein Firebase-Sitzungstoken zu erhalten: Es wird **nie** in Home Assistant **gespeichert** (seit v3).
Läuft die Sitzung ab, zeigt Home Assistant die Benachrichtigung „Erneute Authentifizierung erforderlich“ an.

#### Modus Token
Fügen Sie das Firebase-Refresh-Token ein, das Sie mit der Anwendung [TigerTag-Token 1.1.0.exe](https://github.com/Kenny3231/tigertag-home-assistant-third-party/releases) (Quellcode: [tools/tigertag-token](../tools/tigertag-token)) erhalten, die auf GitHub verfügbar ist. Die E-Mail-Adresse ist in diesem Modus optional.

### 2. Optionen

**Einstellungen → Geräte & Dienste → TigerTag → Konfigurieren**:

| Option | Standard | Beschreibung |
|--------|----------|--------------|
| Aktualisierungsintervall | 5 min | Nur bei unterbrochener Live-Verbindung verwendet: sonst wird nichts erneut gelesen. Mindestens 5 Min. (Empfehlung von TigerTag, um die Firestore-Last zu begrenzen) |
| Schwelle für niedrigen Bestand | 250 g | Wird vom Statistiksensor und den Karten verwendet |
| Social & Gamification aktivieren | deaktiviert | Quests, TigerSquad, XP, Chips, Unterstützung, Trophäen, Freunde, Benachrichtigungen (Gerät „TigerTag Social“) |
| 3D-Werkstatt in der Seitenleiste anzeigen (Beta) | aktiviert | Fügt der Seitenleiste eine 3D-Ansicht Ihrer Regale, Spulen und Drucker hinzu. Beta-Funktion: Sie kann hier jederzeit deaktiviert werden. Für ein Dashboard eine Webseiten-Karte (`iframe`) mit der URL `/tigertag_3d/index.html` verwenden. |

### 3. Lovelace-Ressourcen hinzufügen (nur YAML-Modus)

Die Dateien werden direkt von der Integration bereitgestellt. Im **YAML-Modus** fügen Sie in `configuration.yaml` hinzu:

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

Im **UI-Modus** wird die Ressource automatisch registriert.

### 4. Karten zum Dashboard hinzufügen

| Karte | Inhalt |
|-------|--------|
| `custom:tigertag-card` | Bestand: Raster, Tabelle, Regale und AMS |
| `custom:tigertag-nfc-card` | Per NFC gescannte Spule |
| `custom:tigertag-quests-card` | Tagesquests (Social-Option) |
| `custom:tigertag-trophies-card` | Trophäenalbum (Social-Option) |
| `custom:tigertag-social-card` | Profil, Freunde, Anfragen, Benachrichtigungen (Social-Option) |
| `custom:tigertag-squad-card` | TigerSquad-Abzeichen (Social-Option) |
| `custom:tigertag-stock-card` | Einkauf & Bestand: Bestandswert, Nachbestellung, Warenkorb, Listen, TigerScale |

```yaml
type: custom:tigertag-card
grid_options:
  columns: 48
  rows: auto
```

---

<!-- Mobiler Teil vorerst ausgeblendet
## Mobile App TigerHome NFC (Android)

Die Flutter-App TigerHome NFC (≥ 1.6.0) wird in einem privaten lokalen Repository gepflegt.

1. Installieren Sie die APK TigerHome NFC 1.6.0 auf dem Telefon.
2. Öffnen Sie in Home Assistant die TigerTag-Karte → Schaltfläche **QR** (oder das Panel *TigerHome NFC*), geben Sie dem Telefon einen Namen → **Kopplungs-QR erzeugen**.
3. In der App: **Konfiguration → QR scannen** (oder manueller Code). Das ist alles.

Danach: Legen Sie das Telefon auf eine Spule → das Datenblatt öffnet sich (Gewicht, Lagerort, Temperaturen, HueForge TD,
offline dekodierter Chip-Inhalt) und, falls die Option aktiv ist, zeigt die TigerTag-Karte in Home Assistant dieselbe Spule.

### Sicherheitsmodell

| Vorher (v1/v2) | Jetzt (v3) |
|----------------|------------|
| *Langlebiges* HA-Token (**voller Administratorzugriff** auf das Zuhause), in die Karte eingegeben, im `localStorage` des Browsers gespeichert und **im Klartext in den QR-Code** geschrieben | Der QR-Code enthält einen **einmalig nutzbaren, 10 Min. gültigen Code**; die App tauscht ihn gegen ein **Gerätetoken** |
| Token im Klartext in den Android-Einstellungen gespeichert | Token im **Android Keystore** (EncryptedSharedPreferences), Android-Backups deaktiviert |
| Das Token öffnete die gesamte Home-Assistant-API | Das Token öffnet **nur** `/api/tigertag/mobile/*`: Bestand, Scan, Gewicht — sonst nichts |
| Kein Widerruf | Geräteliste + **Widerruf** in der Karte / im Panel |
| QR-Bibliothek von einem externen CDN geladen | QR-Bibliothek eingebettet, von Home Assistant ausgeliefert |
| — | Home Assistant speichert nur den **SHA-256** des Tokens; Bruteforce-Schutz (429) + native IP-Sperre von HA |
| — | Die App verweigert das Senden des Tokens über **HTTP außerhalb des lokalen Netzwerks** (HTTPS aus der Ferne zwingend) |

Bereitgestellte API (Authentifizierung `Authorization: Bearer ttm1.<id>.<secret>`):

| Methode | Pfad | Zweck |
|---------|------|-------|
| POST | `/api/tigertag/mobile/pair` | Austausch des Kopplungscodes (ohne Token) |
| GET / DELETE | `/api/tigertag/mobile/device` | Status / Entkoppeln durch die App |
| GET | `/api/tigertag/mobile/inventory` | Liste der Spulen (Twins dedupliziert) |
| GET | `/api/tigertag/mobile/spool/{uid}` | Datenblatt einer Spule |
| POST | `/api/tigertag/mobile/scan` | NFC-Scan (öffnet das Datenblatt in HA, löst die Bezeichnungen des Chips auf) |
| POST | `/api/tigertag/mobile/weight` | Gewichtsaktualisierung (inkl. Twin) |
| GET | `/api/tigertag/mobile/states[/{entity_id}]` | gefiltertes Gegenstück zu `/api/states`: **ausschließlich** `sensor.tigertag_*` und Bambu-AMS-Slots |
| POST | `/api/tigertag/mobile/services/{service}` | nur TigerTag-Dienste (Gewicht, Tara, Regal, AMS, Scan, Refresh) |
| POST | `/api/tigertag/mobile/bambu_profiles` | Bambu-Filamentprofile für eine Spule + einen AMS-Slot |

---

-->

## Erstellte Entitäten

Für jede TigerTag-Spule:

| Entität | Typ | Beschreibung |
|---------|-----|--------------|
| `sensor.tigertag_{uid}` | Sensor | Verfügbares Gewicht + alle Attribute |
| `number.tigertag_{uid}` | Number | Änderbares Gewicht |

### Globaler Sensor

| Entität | Beschreibung |
|---------|--------------|
| `sensor.tigertag_statistiques` | Globale Statistiken + Regaldaten |
| `sensor.tigertag_a_racheter`, `_valeur_stock` | Nachbestellung und Bestandswert |
| `sensor.tigertag_listes`, `_panier`, `_favoris`, `_balances` | Listen, Warenkorb, Favoriten, TigerScale (derzeit nicht gelesen) |
| `sensor.tigertag_quetes`, `_tigersquad`, `_xp`, `_puces`, `_puces_certifiees`, `_soutien`, `_trophees`, `_amis`, `_demandes_ami`, `_notifications` | Social-Option |

Ereignisse für Ihre Automatisierungen (Social-Option): `tigertag_new_trophy`, `tigertag_friend_request`.

### Attribute des Spulensensors

| Attribut | Beschreibung |
|----------|--------------|
| `uid` | Eindeutige Kennung des RFID-Chips |
| `brand` | Marke |
| `material` | Material (PLA, PETG, ABS…) |
| `color_name` | Name der Farbe |
| `color_hex` | Farbe in Hexadezimal (#rrggbb) |
| `img_url` | URL des Produktbilds (TigerTag+) |
| `nozzle_temp_min/max` | Empfohlene Düsentemperaturen |
| `bed_temp_min/max` | Empfohlene Betttemperaturen |
| `dry_temp` | Trocknungstemperatur |
| `dry_time_hours` | Trocknungsdauer |
| `ams_location` | Bambu-Lab-AMS-Slot (z. B. `sensor.p2s_ams_1_emplacement_1`) |
| `rack_id` | Firestore-Kennung des Regals |
| `rack_level` | Ebene im Regal (0-basierter Index, in der Karte als A/B/C angezeigt) |
| `rack_position` | Position in der Ebene (0-basierter Index, in der Karte als 1/2/3 angezeigt) |
| `has_twin` | `true`, wenn die Spule 2 RFID-Chips hat |
| `twin_uid` | UID des Zwillingschips |
| `is_plus` | `true` bei TigerTag+ / TigerData+ |
| `tier` | `TigerTag`, `TigerTag+`, `TigerTag Init`, `TigerData`, `TigerData+` (offizielle Terminologie) |
| `td` | HueForge Transmission Distance |
| `message` / `emoji` | Freie Nachricht des Chips |
| `low_stock` | `true` unterhalb der konfigurierten Schwelle |
| `container_weight` | Offizielle Tara (g) |
| `link_msds/tds/rohs/reach` | Links zu den technischen Datenblättern |

### Attribute des Statistiksensors

| Attribut | Beschreibung |
|----------|--------------|
| `count_unique` | Anzahl eindeutiger Spulen |
| `total_weight_kg` | Gesamtgewicht des Bestands (kg) |
| `count_low_stock` | Spulen unter der Schwelle für niedrigen Bestand (Option, standardmäßig 250 g) |
| `low_stock_uids` | Liste der UIDs mit niedrigem Bestand (praktisch für Automatisierungen) |
| `count_digital` | TigerData-Spulen (ohne Chip) |
| `racks` | Vollständiges Regalraster mit der Position jeder Spule |
| `ui_settings` | Geteilte Einstellungen der Regalansicht |
| `live` | `true`, wenn TigerTag-Änderungen live eintreffen |

---

## Verfügbare Dienste

### `tigertag.update_spool_weight`
Aktualisiert das Gewicht einer Spule. Verwaltet Twin Tags automatisch.

```yaml
service: tigertag.update_spool_weight
data:
  uid: "1D01FDF60D1080"
  weight: 750
  container_weight: 0  # Tara bereits von der Karte abgezogen
```

### `tigertag.set_spool_rack`
Weist eine Spule einem Regal, einer Ebene und einer Position zu. Wird automatisch auf den Twin Tag übertragen. Entfernt bei einem Konflikt die bisherige Spule vom Platz.

```yaml
service: tigertag.set_spool_rack
data:
  uid: "1D01FDF60D1080"
  rack_id: "s532byruI7MAwacTHus0"
  level: 0      # 0 = Ebene A
  position: 2   # 0-basiert
```

So entfernen Sie eine Spule aus dem Regal:
```yaml
service: tigertag.set_spool_rack
data:
  uid: "1D01FDF60D1080"
  rack_id: null
```

### `tigertag.set_bambu_ams_filament`
Sendet die Filamentkonfiguration an einen Bambu-Lab-AMS-Slot. Entfernt die Spule automatisch aus ihrem Regal. Ist der Steckplatz leer, werden die Einstellungen gesendet, sobald der Drucker die Spule erkennt.

```yaml
service: tigertag.set_bambu_ams_filament
data:
  uid: "1D01FDF60D1080"
  tray_entity_id: "sensor.p2s_ams_1_emplacement_1"
```

### `tigertag.set_printer_slot`
Lädt eine Spule in einen Slot eines beliebigen in Tiger Studio angelegten Druckers (alle Marken). Entfernt die Spule automatisch aus ihrem Regal; die ersetzte Spule kehrt an ihren Regalplatz zurück, wenn dieser frei ist. Die Kennungen stehen im Attribut `studio_printers` von `sensor.tigertag_statistiques`.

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
Legt eine eigene Tara fest (inoffizielle Masterspool).

```yaml
service: tigertag.set_spool_tare
data:
  uid: "1D01FDF60D1080"
  tare: 180
```

### `tigertag.set_spool_container`
Ändert den Spulenkörper (Masterspool) einer Spule; die Tara folgt. Felder: `uid`, `container_id` (Liste im Attribut `containers` von `sensor.tigertag_statistiques`).

### `tigertag.toggle_rack_slot_lock`
Sperrt oder entsperrt einen Platz. Felder: `rack_id`, `level` (0 = A), `position` (0 = 1), `depth` (optional, 0 = vorne).

### `tigertag.fetch_bambu_profiles`
Ruft die vom Bambu-Lab-Drucker für eine Spule angebotenen Filamentprofile ab. Felder: `device_id`, `uid`.

### `tigertag.import_bambu_profiles`
Importiert benutzerdefinierte Filamente aus Bambu Studio (von der Karte verwendet) und ersetzt die zuvor importierten. Feld: `profiles` (Inhalt der `.json`-Dateien im `user`-Ordner von Bambu Studio).

### `tigertag.save_ui_settings`
Speichert die Einstellungen der Regalansicht (von der Karte verwendet). Optionale Felder: `rack_layout`, `env_sensors`, `rack_prefs`, `rack_style` (`gauge` oder `photo`).

### `tigertag.refresh`
Erzwingt eine sofortige Aktualisierung des Bestands.

```yaml
service: tigertag.refresh
```

### `tigertag.nfc_scan`
Öffnet das Datenblatt einer Spule in den TigerTag-Karten (Ereignis `tigertag_nfc_scan`). Praktisch mit einem
NFC-Aufkleber, der von der Home-Assistant-Companion-App gelesen wird.

```yaml
service: tigertag.nfc_scan
data:
  uid: "1D01FDF60D1080"
```

> Seit v3 **schlagen alle Dienste explizit fehl** (unbekannte UID, gesperrter Platz, Regal außerhalb der Grenzen,
> verweigerter Firestore-Schreibvorgang…), statt den Fehler zu ignorieren: Die Karte zeigt eine Meldung an.

---

## Wichtige Geschäftsregeln

- **Regal ↔ AMS exklusiv**: Das Zuweisen eines Regals löscht den AMS-Slot und umgekehrt
- **Nur eine Spule pro Platz**: Wird eine Spule einem belegten Platz zugewiesen, wird die bisherige Spule automatisch entfernt
- **Firebase hat Vorrang**: Bei Abweichungen gelten beim nächsten Refresh immer die Firestore-Daten
- **Twin Tag**: Alle Regal- und Gewichtsoperationen werden in **einem einzigen atomaren Firestore-Commit** auf beide UIDs übertragen
- **Gesperrte Plätze**: Die in Tiger Studio Manager definierten `lockedSlots` werden beachtet
- **Niemals Neuanlage**: Ein Schreibvorgang auf eine nicht existierende Spule wird abgelehnt (`currentDocument.exists`)

---

## Beispiele für Automatisierungen

### Warnung bei niedrigem Bestand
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

## Lovelace-Karte — tigertag-card

Die Karte ist nach der Installation automatisch verfügbar.

### Funktionen der Karte
- Drei Ansichten: Raster (Produktbild oder farbiges SVG), Tabelle (Ort, Farbe, Änderungsdatum) und Regale
- Farbfilter, Abzeichen Refill / TD / Favoriten, automatisches Öffnen nach einem NFC-Scan
- Spulendetails in der Seitenleiste oder als zentriertes Fenster, mit Schnellschaltflächen für das Gewicht
- Suche nach Marke, Material, Farbe, UID
- Filter nach Regal, AMS, niedrigem Bestand
- Seitenleiste mit allen Details, Gewichtsänderung, Verwaltung des Lagerorts
- Regalauswahl mit Anzeigen 🟢 frei / 🔴 belegt je Ebene (A/B/C) und Position (1/2/3…)
- Automatische Erkennung der Bambu-Lab-Drucker und ihrer AMS-Trays
- Automatische Deduplizierung der Twin Tags
- Differenzielle Aktualisierung der Anzeige (kein Flackern beim Überfahren mit der Maus)

### Regalansicht
- Modi **🎨 Füllstand** oder **🖼️ Fotos**, Ebenen als 3D-Treppe, AMS / EXT. der Bambu-Lab-Drucker (das Ablegen einer Spule öffnet die Auswahl des Filamentprofils)
- Menü **⚙️ Optionen**: Stil, Position des Bereichs „Nicht einsortiert“ (oben, unten, links, rechts), angezeigte Statistiken, ausgeblendete Regale, Sperren von Plätzen
- **Regale verwalten**: Verschieben mit Einrasten, automatisches Neuanordnen ohne Überlappung, Farbe je Regal und Drucker
- **Sensoren & Schwellwerte**: Temperatur und Feuchte je Regal, Reihe, Tiefe, Drucker oder AMS, Schwellwerte Warnung / Alarm und visuelle Effekte
- Diese Einstellungen werden in Home Assistant gespeichert und zwischen Browsern geteilt; die eines Browsers werden automatisch übernommen, falls Home Assistant noch keine hat

### YAML-Konfiguration
```yaml
type: custom:tigertag-card
title: Mon stock de filaments
default_view: racks     # grid (Standard), table oder racks
panel_mode: drawer      # drawer (Seitenleiste) oder modal (zentriertes Fenster)
nfc_selection: true     # öffnet das Datenblatt nach einem NFC-Scan
default_tab: info       # info, weight oder location
tabs:
  info: true
  weight: true
  location: true
```

---

## Fehlersuche

Aktivieren Sie ausführliche Protokolle in `configuration.yaml`:

```yaml
logger:
  default: warning
  logs:
    custom_components.tigertag: debug
```

---

## Beiträge

Beiträge sind willkommen! Eröffnen Sie gern ein Issue oder einen Pull Request.

### Projektstruktur

```
custom_components/tigertag/
├── __init__.py          # Setup, v3-Migration, Frontend-Dateien
├── api.py               # Firebase-REST-Client (Auth, paginiertes Firestore, atomare Commits)
├── services.py          # HA-Dienste (Validierung, explizite Fehler)
├── diagnostics.py       # Diagnose (sensible Daten maskiert)
├── bambu.py             # Übersetzung TigerTag → Bambu-Lab-AMS-Protokoll
├── config_flow.py       # HA-Konfigurationsoberfläche (E-Mail/Passwort oder Token)
├── const.py             # Konstanten
├── live.py             # Firestore live updates
├── coordinator.py       # DataUpdateCoordinator
├── helpers.py           # Gemeinsame Funktionen
├── number.py            # Änderbare Gewichtsentitäten
├── sensor.py            # Sensor-Entitäten + Statistiken
├── storage.py           # Lokale Speicherung (AMS-Slots, Profile, Referenzen)
├── tigertag-card.js     # Eigene Lovelace-Karte
├── tigertag-nfc-card.js # Karte „NFC-Scanner“
├── services.yaml        # Deklaration der Dienste
├── manifest.json        # HACS-Manifest
└── translations/        # Übersetzungen FR/EN/DE/ES/IT/NL/PL/PT/PT-BR/RU/TR/ZH-Hans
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
pytest            # Migration, Config Flow, Dienste, Sicherheit
```

---

## Lizenz

Dieses Projekt steht unter der **MIT**-Lizenz. Siehe [LICENSE](../LICENSE).

---

## Haftungsausschluss

Dieses Projekt ist **unabhängig und nicht mit** TigerTag Project **verbunden**. Die Marken TigerTag, TigerTag+ und TigerTag Studio sind Eigentum ihrer jeweiligen Inhaber. Die Nutzung dieser Integration erfolgt auf eigenes Risiko. Der Autor übernimmt keine Haftung für Datenverlust oder Fehlfunktionen.

Diese Integration nutzt die öffentliche API von TigerTag. Ihre Funktion kann durch API-Änderungen ohne Vorankündigung beeinträchtigt werden.

---

## Danksagungen

- [TigerTag Project](https://tigertag.io) für ihr System zur Filamentverwaltung
- [greghesp/ha-bambulab](https://github.com/greghesp/ha-bambulab) für die Bambu-Lab-Integration
- Die Home-Assistant-Community

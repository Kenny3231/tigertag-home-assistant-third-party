[English](../README.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Español](README.es.md) · [Italiano](README.it.md) · [Nederlands](README.nl.md) · [Polski](README.pl.md) · [Português](README.pt.md) · [Português (Brasil)](README.pt-BR.md) · [Русский](README.ru.md) · [Türkçe](README.tr.md) · [简体中文](README.zh-Hans.md)

🌐 **[Sito web](https://kenny3231.github.io/tigertag-home-assistant-third-party/?lang=it)**

# tigertag-home-assistant-third-party — Integrazione per Home Assistant

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-orange.svg)](https://github.com/hacs/integration)
[![GitHub release](https://img.shields.io/github/release/Kenny3231/tigertag-home-assistant-third-party.svg)](https://github.com/Kenny3231/tigertag-home-assistant-third-party/releases)
![Maintenance](https://img.shields.io/maintenance/yes/2026.svg)

> **⚠️ Avvertenza**: Questa integrazione è un progetto della community **non ufficiale e non affiliato** a TigerTag Project. Utilizza l'API pubblica di TigerTag e non è approvata, supportata né mantenuta da TigerTag Project.

---

## Informazioni

Questa integrazione per Home Assistant consente di sincronizzare il vostro inventario di bobine di filamento [TigerTag](https://tigertag.io) direttamente in Home Assistant.

Comprende:
- Un'**integrazione HA** (sensori, entità number) per ogni bobina
- Una **scheda Lovelace personalizzata** (`tigertag-card`) per gestire visivamente le scorte

---

## Funzionalità

- 📦 **Inventario sincronizzato** — tutte le vostre bobine TigerTag in HA, aggiornate in tempo reale (aggiornamento completo solo se la connessione in tempo reale si interrompe + pulsante manuale)
- ⚖️ **Modifica del peso** — modificate il peso rimanente direttamente dalla scheda o tramite un servizio HA
- 🔗 **Twin Tag** — deduplicazione automatica delle bobine con 2 chip RFID, propagazione scaffale/peso su entrambi gli UID
- 🖼️ **Immagini prodotto** — foto ufficiale per i TigerTag+, SVG colorato dinamico per i TigerTag classici
- 🗄️ **Scaffali di stoccaggio** — assegnate ogni bobina a uno scaffale, a un livello (A, B, C…) e a una posizione (1, 2, 3…)
- 🏭 **Integrazione Bambu Lab** — invio della configurazione del filamento all'AMS della stampante, compresi i vostri profili personalizzati di Bambu Studio, proposti solo sulle stampanti compatibili
- 🧱 **Vista scaffali** — scaffali e AMS visuali, trascinamento, slot bloccabili, sensori di temperatura / umidità con allarmi
- 🔄 **Impostazioni condivise** — la disposizione della vista scaffali è salvata in Home Assistant ed è identica su tutti i dispositivi
- 🏆 **Parte social (opzione)** — missioni, TigerSquad, trofei, amici
- 🧊 **Officina 3D (beta)** — Aggiunge alla barra laterale una vista 3D di scaffali, bobine e stampanti.
- 📊 **Sensore statistiche** — numero di bobine, peso totale, scorte basse, bobine nell'AMS, griglia degli scaffali
- 🌡️ **Parametri di stampa** — temperature ugello/piatto e asciugatura esposte come attributi
- 🗑️ **Pulizia automatica** — le bobine eliminate nell'app TigerTag scompaiono da HA
- 🌍 **Traduzioni** — Français, English, Deutsch, Español, Italiano, Nederlands, Polski, Português, Português (Brasil), Русский, Türkçe, 简体中文
- 🔐 **Sicurezza v3** — password mai memorizzata, scritture Firestore atomiche e validate

---

## Prerequisiti

- Home Assistant 2024.1 o superiore
- Account TigerTag
- [HACS](https://hacs.xyz) installato

### Facoltativo
- Integrazione [ha-bambulab](https://github.com/greghesp/ha-bambulab) per l'invio all'AMS Bambu Lab

---

## Installazione tramite HACS

### Metodo consigliato (HACS)

1. Aprite HACS in Home Assistant
2. Fate clic sul menu ⋮ → **Repository personalizzati**
3. Aggiungete l'URL: `https://github.com/Kenny3231/tigertag-home-assistant-third-party`
4. Categoria: **Integrazione**
5. Fate clic su **TigerTag** → **Scarica**
6. Riavviate Home Assistant

### Installazione manuale

1. Copiate la cartella `custom_components/tigertag/` nella cartella `config/custom_components/`
2. Riavviate Home Assistant

---

## Configurazione

### 1. Aggiungere l'integrazione

**Impostazioni → Dispositivi e servizi → Aggiungi integrazione → TigerTag**

Scegliete la modalità di autenticazione:

#### Modalità e-mail / password
Inserite l'indirizzo e-mail e la password TigerTag. La password serve **unicamente** a ottenere
un token di sessione Firebase: **non viene mai salvata** in Home Assistant (dalla v3).
Se la sessione scade, Home Assistant mostra una notifica «Richiesta nuova autenticazione».

#### Modalità token
Incollate il refresh token Firebase ottenuto con l'applicazione [TigerTag-Token 1.1.0.exe](https://github.com/Kenny3231/tigertag-home-assistant-third-party/releases) (sorgente: [tools/tigertag-token](../tools/tigertag-token)) disponibile su GitHub. In questa modalità l'indirizzo e-mail è facoltativo.

### 2. Opzioni

**Impostazioni → Dispositivi e servizi → TigerTag → Configura**:

| Opzione | Predefinito | Descrizione |
|---------|-------------|-------------|
| Intervallo di aggiornamento | 5 min | Usato solo quando la connessione in tempo reale è interrotta: altrimenti non viene riletto nulla. Minimo 5 min (raccomandazione TigerTag per limitare il carico su Firestore) |
| Soglia di scorta bassa | 250 g | Utilizzata dal sensore statistiche e dalle schede |
| Abilita le funzioni social e di gamification | disattivata | Missioni, TigerSquad, XP, chip, sostegno, trofei, amici, notifiche (dispositivo «TigerTag Social») |
| Mostra l'officina 3D nella barra laterale (beta) | attivata | Aggiunge alla barra laterale una vista 3D di scaffali, bobine e stampanti. Funzione in beta: puoi disattivarla qui in qualsiasi momento. Per mostrarla in una dashboard, usa una scheda pagina web (`iframe`) con l'URL `/tigertag_3d/index.html`. |

### 3. Aggiungere le risorse Lovelace (solo modalità YAML)

I file sono serviti direttamente dall'integrazione. In **modalità YAML**, aggiungete in `configuration.yaml`:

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

In **modalità UI**, la risorsa viene registrata automaticamente.

### 4. Aggiungere le schede alla dashboard

| Scheda | Contenuto |
|--------|-----------|
| `custom:tigertag-card` | Inventario: griglia, tabella, scaffali e AMS |
| `custom:tigertag-nfc-card` | Bobina scansionata tramite NFC |
| `custom:tigertag-quests-card` | Missioni del giorno (opzione social) |
| `custom:tigertag-trophies-card` | Album dei trofei (opzione social) |
| `custom:tigertag-social-card` | Profilo, amici, richieste, notifiche (opzione social) |
| `custom:tigertag-squad-card` | Badge TigerSquad (opzione social) |
| `custom:tigertag-stock-card` | Acquisti e scorte: valore delle scorte, bobine da riordinare, carrello, liste, TigerScale |

```yaml
type: custom:tigertag-card
grid_options:
  columns: 48
  rows: auto
```

---

<!-- Parte mobile nascosta per il momento
## Applicazione mobile TigerHome NFC (Android)

L'app Flutter TigerHome NFC (≥ 1.6.0) è mantenuta in un repository locale privato.

1. Installate l'APK TigerHome NFC 1.6.0 sul telefono.
2. In Home Assistant, aprite la scheda TigerTag → pulsante **QR** (o il pannello *TigerHome NFC*), date un nome al telefono → **Genera QR di abbinamento**.
3. Nell'app: **Configurazione → Scansiona QR** (o codice manuale). È tutto.

In seguito: appoggiate il telefono su una bobina → si apre la scheda (peso, posizione, temperature, TD HueForge,
contenuto del chip decodificato offline) e, se l'opzione è attiva, la scheda TigerTag di Home Assistant mostra la stessa bobina.

### Modello di sicurezza

| Prima (v1/v2) | Ora (v3) |
|---------------|----------|
| Token HA a *lunga durata* (accesso da **amministratore completo** alla casa) inserito nella scheda, memorizzato nel `localStorage` del browser e messo **in chiaro nel QR** | Il QR contiene un **codice monouso valido 10 min**; l'app lo scambia con un **token di dispositivo** |
| Token memorizzato in chiaro nelle preferenze Android | Token nel **Keystore Android** (EncryptedSharedPreferences), backup Android disattivati |
| Il token apriva l'intera API di Home Assistant | Il token apre **solo** `/api/tigertag/mobile/*`: inventario, scansione, peso — nient'altro |
| Nessuna revoca | Elenco dei dispositivi + **revoca** nella scheda / nel pannello |
| Libreria QR caricata da un CDN esterno | Libreria QR incorporata, servita da Home Assistant |
| — | Home Assistant memorizza solo lo **SHA-256** del token; anti-bruteforce (429) + ban IP nativo di HA |
| — | L'app rifiuta di inviare il token in **HTTP fuori dalla rete locale** (HTTPS obbligatorio da remoto) |

API esposta (autenticazione `Authorization: Bearer ttm1.<id>.<secret>`):

| Metodo | Percorso | Ruolo |
|--------|----------|-------|
| POST | `/api/tigertag/mobile/pair` | scambio del codice di abbinamento (senza token) |
| GET / DELETE | `/api/tigertag/mobile/device` | stato / disabbinamento da parte dell'app |
| GET | `/api/tigertag/mobile/inventory` | elenco delle bobine (twin deduplicati) |
| GET | `/api/tigertag/mobile/spool/{uid}` | scheda di una bobina |
| POST | `/api/tigertag/mobile/scan` | scansione NFC (apre la scheda in HA, risolve le etichette del chip) |
| POST | `/api/tigertag/mobile/weight` | aggiornamento del peso (twin incluso) |
| GET | `/api/tigertag/mobile/states[/{entity_id}]` | equivalente filtrato di `/api/states`: **solo** `sensor.tigertag_*` e slot AMS Bambu |
| POST | `/api/tigertag/mobile/services/{service}` | solo servizi TigerTag (peso, tara, scaffale, AMS, scan, refresh) |
| POST | `/api/tigertag/mobile/bambu_profiles` | profili filamento Bambu per una bobina + uno slot AMS |

---

-->

## Entità create

Per ogni bobina TigerTag:

| Entità | Tipo | Descrizione |
|--------|------|-------------|
| `sensor.tigertag_{uid}` | Sensor | Peso disponibile + tutti gli attributi |
| `number.tigertag_{uid}` | Number | Peso modificabile |

### Sensore globale

| Entità | Descrizione |
|--------|-------------|
| `sensor.tigertag_statistiques` | Statistiche globali + dati degli scaffali |
| `sensor.tigertag_a_racheter`, `_valeur_stock` | Riapprovvigionamento e valore delle scorte |
| `sensor.tigertag_listes`, `_panier`, `_favoris`, `_balances` | Liste, carrello, preferiti, TigerScale (non letto per ora) |
| `sensor.tigertag_quetes`, `_tigersquad`, `_xp`, `_puces`, `_puces_certifiees`, `_soutien`, `_trophees`, `_amis`, `_demandes_ami`, `_notifications` | Opzione social |

Eventi per le vostre automazioni (opzione social): `tigertag_new_trophy`, `tigertag_friend_request`.

### Attributi del sensore bobina

| Attributo | Descrizione |
|-----------|-------------|
| `uid` | Identificativo univoco del chip RFID |
| `brand` | Marca |
| `material` | Materiale (PLA, PETG, ABS…) |
| `color_name` | Nome del colore |
| `color_hex` | Colore in esadecimale (#rrggbb) |
| `img_url` | URL dell'immagine del prodotto (TigerTag+) |
| `nozzle_temp_min/max` | Temperature dell'ugello consigliate |
| `bed_temp_min/max` | Temperature del piatto consigliate |
| `dry_temp` | Temperatura di asciugatura |
| `dry_time_hours` | Durata dell'asciugatura |
| `ams_location` | Posizione AMS Bambu Lab (es.: `sensor.p2s_ams_1_emplacement_1`) |
| `rack_id` | Identificativo Firestore dello scaffale |
| `rack_level` | Livello nello scaffale (indice da 0, mostrato come A/B/C nella scheda) |
| `rack_position` | Posizione nel livello (indice da 0, mostrato come 1/2/3 nella scheda) |
| `has_twin` | `true` se la bobina ha 2 chip RFID |
| `twin_uid` | UID del chip gemello |
| `is_plus` | `true` se TigerTag+ / TigerData+ |
| `tier` | `TigerTag`, `TigerTag+`, `TigerTag Init`, `TigerData`, `TigerData+` (terminologia ufficiale) |
| `td` | Transmission Distance HueForge |
| `message` / `emoji` | Messaggio libero del chip |
| `low_stock` | `true` sotto la soglia configurata |
| `container_weight` | Tara ufficiale (g) |
| `link_msds/tds/rohs/reach` | Link alle schede tecniche |

### Attributi del sensore statistiche

| Attributo | Descrizione |
|-----------|-------------|
| `count_unique` | Numero di bobine uniche |
| `total_weight_kg` | Peso totale delle scorte (kg) |
| `count_low_stock` | Bobine sotto la soglia di scorta bassa (opzione, 250 g per impostazione predefinita) |
| `low_stock_uids` | Elenco degli UID con scorta bassa (comodo per le automazioni) |
| `count_digital` | Bobine TigerData (senza chip) |
| `racks` | Griglia completa degli scaffali con la posizione di ogni bobina |
| `ui_settings` | Preferenze condivise della vista scaffali |
| `live` | `true` quando le modifiche TigerTag arrivano in tempo reale |

---

## Servizi disponibili

### `tigertag.update_spool_weight`
Aggiorna il peso di una bobina. Gestisce automaticamente i Twin Tag.

```yaml
service: tigertag.update_spool_weight
data:
  uid: "1D01FDF60D1080"
  weight: 750
  container_weight: 0  # tara già sottratta dalla scheda
```

### `tigertag.set_spool_rack`
Assegna una bobina a uno scaffale, a un livello e a una posizione. Propagato automaticamente al Twin Tag. In caso di conflitto libera l'occupante precedente dello slot.

```yaml
service: tigertag.set_spool_rack
data:
  uid: "1D01FDF60D1080"
  rack_id: "s532byruI7MAwacTHus0"
  level: 0      # 0 = livello A
  position: 2   # da 0
```

Per rimuovere una bobina dallo scaffale:
```yaml
service: tigertag.set_spool_rack
data:
  uid: "1D01FDF60D1080"
  rack_id: null
```

### `tigertag.set_bambu_ams_filament`
Invia la configurazione del filamento a una posizione AMS Bambu Lab. Rimuove automaticamente la bobina dal suo scaffale. Se lo slot è vuoto, le impostazioni vengono inviate non appena la stampante rileva la bobina.

```yaml
service: tigertag.set_bambu_ams_filament
data:
  uid: "1D01FDF60D1080"
  tray_entity_id: "sensor.p2s_ams_1_emplacement_1"
```

### `tigertag.set_printer_slot`
Carica una bobina in uno slot di qualsiasi stampante dichiarata in Tiger Studio (tutte le marche). Rimuove automaticamente la bobina dal suo scaffale; la bobina sostituita torna al suo posto se è libero. Gli identificativi sono nell'attributo `studio_printers` di `sensor.tigertag_statistiques`.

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
Definisce una tara personalizzata (masterspool non ufficiale).

```yaml
service: tigertag.set_spool_tare
data:
  uid: "1D01FDF60D1080"
  tare: 180
```

### `tigertag.set_spool_container`
Cambia il supporto (Masterspool) di una bobina; la tara segue. Campi: `uid`, `container_id` (elenco nell'attributo `containers` di `sensor.tigertag_statistiques`).

### `tigertag.toggle_rack_slot_lock`
Blocca o sblocca uno slot. Campi: `rack_id`, `level` (0 = A), `position` (0 = 1), `depth` (facoltativo, 0 = davanti).

### `tigertag.fetch_bambu_profiles`
Recupera i profili filamento proposti dalla stampante Bambu Lab per una bobina. Campi: `device_id`, `uid`.

### `tigertag.import_bambu_profiles`
Importa i filamenti personalizzati di Bambu Studio (usati dalla scheda) e sostituisce quelli importati in precedenza. Campo: `profiles` (contenuto dei file `.json` della cartella `user` di Bambu Studio).

### `tigertag.save_ui_settings`
Salva le preferenze della vista scaffali (utilizzato dalla scheda). Campi facoltativi: `rack_layout`, `env_sensors`, `rack_prefs`, `rack_style` (`gauge` o `photo`).

### `tigertag.refresh`
Forza un aggiornamento immediato dell'inventario.

```yaml
service: tigertag.refresh
```

### `tigertag.nfc_scan`
Apre la scheda di una bobina nelle schede TigerTag (evento `tigertag_nfc_scan`). Comodo con un'etichetta
NFC letta dall'app companion di Home Assistant.

```yaml
service: tigertag.nfc_scan
data:
  uid: "1D01FDF60D1080"
```

> Dalla v3, tutti i servizi **falliscono in modo esplicito** (UID sconosciuto, slot bloccato, scaffale fuori limite,
> scrittura Firestore rifiutata…) invece di ignorare l'errore: la scheda mostra un messaggio.

---

## Regole di business importanti

- **Scaffale ↔ AMS esclusivi**: assegnare uno scaffale cancella la posizione AMS, e viceversa
- **Un solo occupante per slot**: assegnare una bobina a uno slot occupato espelle automaticamente l'occupante
- **Firebase ha la priorità**: in caso di disallineamento, i dati Firestore hanno sempre ragione al successivo aggiornamento
- **Twin Tag**: tutte le operazioni su scaffale e peso sono propagate a entrambi gli UID in **un unico commit Firestore atomico**
- **Slot bloccati**: i `lockedSlots` definiti in Tiger Studio Manager sono rispettati
- **Nessuna creazione**: una scrittura verso una bobina inesistente viene rifiutata (`currentDocument.exists`)

---

## Esempi di automazioni

### Allarme scorta bassa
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

## Scheda Lovelace — tigertag-card

La scheda è disponibile automaticamente dopo l'installazione.

### Funzionalità della scheda
- Tre viste: griglia (immagine prodotto o SVG colorato), tabella (posizione, colore, data di aggiornamento) e scaffali
- Filtro per colore, badge Ricarica / TD / Preferiti, apertura automatica dopo una scansione NFC
- Dettaglio di una bobina in pannello laterale o finestra centrata, con pulsanti rapidi per il peso
- Ricerca per marca, materiale, colore, UID
- Filtri per scaffale, AMS, scorta bassa
- Pannello laterale con dettaglio completo, modifica del peso, gestione della posizione
- Selezione dello scaffale con indicatori 🟢 libero / 🔴 occupato per livello (A/B/C) e posizione (1/2/3…)
- Rilevamento automatico delle stampanti Bambu Lab e dei relativi vassoi AMS
- Deduplicazione automatica dei Twin Tag
- Aggiornamento differenziale della visualizzazione (nessuno sfarfallio al passaggio del mouse)

### Vista scaffali
- Modalità **🎨 Livello** o **🖼️ Foto**, ripiani a gradinata 3D, AMS / EXT. delle stampanti Bambu Lab (rilasciando una bobina si apre la scelta del profilo filamento)
- Menu **⚙️ Opzioni**: stile, posizione dell'area «Non riposte» (in alto, in basso, a sinistra, a destra), statistiche mostrate, scaffali nascosti, blocco degli slot
- **Gestione scaffali**: spostamento con aggancio, riposizionamento automatico senza sovrapposizioni, colore per scaffale e stampante
- **Sensori e soglie**: temperatura e umidità per scaffale, riga, profondità, stampante o AMS, soglie Attenzione / Allarme ed effetti visivi
- Queste impostazioni sono salvate in Home Assistant e condivise tra browser; quelle di un browser vengono riprese automaticamente se Home Assistant non ne ha ancora

### Configurazione YAML
```yaml
type: custom:tigertag-card
title: Mon stock de filaments
default_view: racks     # grid (predefinito), table o racks
panel_mode: drawer      # drawer (pannello laterale) o modal (finestra centrata)
nfc_selection: true     # apre la scheda dopo una scansione NFC
default_tab: info       # info, weight o location
tabs:
  info: true
  weight: true
  location: true
```

---

## Debug

Attivate i log dettagliati in `configuration.yaml`:

```yaml
logger:
  default: warning
  logs:
    custom_components.tigertag: debug
```

---

## Contributi

I contributi sono i benvenuti! Non esitate ad aprire una issue o una pull request.

### Struttura del progetto

```
custom_components/tigertag/
├── __init__.py          # Setup, migrazione v3, file front-end
├── api.py               # Client Firebase REST (autenticazione, Firestore paginato, commit atomici)
├── services.py          # Servizi HA (validazione, errori espliciti)
├── diagnostics.py       # Diagnostica (dati sensibili mascherati)
├── bambu.py             # Traduzione TigerTag → protocollo AMS Bambu Lab
├── config_flow.py       # Interfaccia di configurazione HA (email/password o token)
├── const.py             # Costanti
├── live.py             # Firestore live updates
├── coordinator.py       # DataUpdateCoordinator
├── helpers.py           # Funzioni condivise
├── number.py            # Entità peso modificabili
├── sensor.py            # Entità sensor + statistiche
├── storage.py           # Persistenza locale (posizioni AMS, profili, riferimenti)
├── tigertag-card.js     # Scheda Lovelace personalizzata
├── tigertag-nfc-card.js # Scheda «scanner NFC»
├── services.yaml        # Dichiarazione dei servizi
├── manifest.json        # Manifest HACS
└── translations/        # Traduzioni FR/EN/DE/ES/IT/NL/PL/PT/PT-BR/RU/TR/ZH-Hans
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

### Test

```bash
pip install pytest-homeassistant-custom-component
pytest            # migrazione, config flow, servizi, sicurezza
```

---

## Licenza

Questo progetto è distribuito con licenza **MIT**. Vedere [LICENSE](../LICENSE).

---

## Esclusione di responsabilità

Questo progetto è **indipendente e non affiliato** a TigerTag Project. I marchi TigerTag, TigerTag+ e TigerTag Studio sono di proprietà dei rispettivi titolari. L'uso di questa integrazione avviene a rischio dell'utente. L'autore declina ogni responsabilità in caso di perdita di dati o malfunzionamento.

Questa integrazione utilizza l'API pubblica di TigerTag. Il suo funzionamento può essere influenzato da modifiche dell'API senza preavviso.

---

## Ringraziamenti

- [TigerTag Project](https://tigertag.io) per il loro sistema di gestione dei filamenti
- [greghesp/ha-bambulab](https://github.com/greghesp/ha-bambulab) per l'integrazione Bambu Lab
- La community di Home Assistant

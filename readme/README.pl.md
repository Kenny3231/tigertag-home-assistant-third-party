[English](../README.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Español](README.es.md) · [Italiano](README.it.md) · [Nederlands](README.nl.md) · [Polski](README.pl.md) · [Português](README.pt.md) · [Português (Brasil)](README.pt-BR.md) · [Русский](README.ru.md) · [Türkçe](README.tr.md) · [简体中文](README.zh-Hans.md)

🌐 **[Strona internetowa](https://kenny3231.github.io/tigertag-home-assistant-third-party/?lang=pl)**

# tigertag-home-assistant-third-party — Integracja z Home Assistant

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-orange.svg)](https://github.com/hacs/integration)
[![GitHub release](https://img.shields.io/github/release/Kenny3231/tigertag-home-assistant-third-party.svg)](https://github.com/Kenny3231/tigertag-home-assistant-third-party/releases)
![Maintenance](https://img.shields.io/maintenance/yes/2026.svg)

> **⚠️ Ostrzeżenie**: Ta integracja to **nieoficjalny projekt społecznościowy, niepowiązany** z TigerTag Project. Korzysta z publicznego API TigerTag i nie jest przez TigerTag Project zatwierdzona, wspierana ani utrzymywana.

---

## O projekcie

Ta integracja z Home Assistant pozwala synchronizować Twój magazyn szpul filamentu [TigerTag](https://tigertag.io) bezpośrednio w Home Assistant.

Obejmuje:
- **Integrację HA** (czujniki, encje number) dla każdej szpuli
- **Własną kartę Lovelace** (`tigertag-card`) do wizualnego zarządzania zapasami

---

## Funkcje

- 📦 **Zsynchronizowany magazyn** — wszystkie Twoje szpule TigerTag w HA, aktualizowane na żywo (pełne odświeżanie tylko po utracie połączenia na żywo + przycisk ręczny)
- ⚖️ **Zmiana wagi** — zmień pozostałą wagę bezpośrednio z karty lub przez usługę HA
- 🔗 **Twin Tag** — automatyczna deduplikacja szpul z 2 chipami RFID, regał/waga przenoszone na oba UID
- 🖼️ **Zdjęcia produktów** — oficjalne zdjęcie dla TigerTag+, dynamiczny kolorowy SVG dla klasycznych TigerTag
- 🗄️ **Regały magazynowe** — przypisz każdą szpulę do regału, poziomu (A, B, C…) i pozycji (1, 2, 3…)
- 🏭 **Integracja z Bambu Lab** — wysyłanie konfiguracji filamentu do AMS Twojej drukarki, w tym Twoich własnych profili Bambu Studio, oferowanych tylko na zgodnych drukarkach
- 🧱 **Widok regałów** — wizualne regały i AMS, przeciągnij i upuść, blokowane sloty, czujniki temperatury / wilgotności z alarmami
- 🔄 **Wspólne ustawienia** — układ widoku regałów jest zapisywany w Home Assistant i identyczny na wszystkich urządzeniach
- 🏆 **Część społecznościowa (opcja)** — zadania, TigerSquad, trofea, znajomi
- 🧊 **Warsztat 3D (beta)** — Dodaje do paska bocznego widok 3D regałów, szpul i drukarek.
- 📊 **Czujnik statystyk** — liczba szpul, łączna waga, niski stan, szpule w AMS, siatka regałów
- 🌡️ **Parametry druku** — temperatury dyszy/stołu i suszenia udostępnione jako atrybuty
- 🗑️ **Automatyczne czyszczenie** — szpule usunięte w aplikacji TigerTag znikają z HA
- 🌍 **Tłumaczenia** — Français, English, Deutsch, Español, Italiano, Nederlands, Polski, Português, Português (Brasil), Русский, Türkçe, 简体中文
- 🔐 **Bezpieczeństwo v3** — hasło nigdy nie jest przechowywane, atomowe i weryfikowane zapisy do Firestore

---

## Wymagania

- Home Assistant 2024.1 lub nowszy
- Konto TigerTag
- Zainstalowany [HACS](https://hacs.xyz)

### Opcjonalnie
- Integracja [ha-bambulab](https://github.com/greghesp/ha-bambulab) do wysyłania do AMS Bambu Lab

---

## Instalacja przez HACS

### Zalecana metoda (HACS)

1. Otwórz HACS w Home Assistant
2. Kliknij menu ⋮ → **Niestandardowe repozytoria**
3. Dodaj adres URL: `https://github.com/Kenny3231/tigertag-home-assistant-third-party`
4. Kategoria: **Integracja**
5. Kliknij **TigerTag** → **Pobierz**
6. Uruchom ponownie Home Assistant

### Instalacja ręczna

1. Skopiuj folder `custom_components/tigertag/` do swojego folderu `config/custom_components/`
2. Uruchom ponownie Home Assistant

---

## Konfiguracja

### 1. Dodaj integrację

**Ustawienia → Urządzenia oraz usługi → Dodaj integrację → TigerTag**

Wybierz tryb uwierzytelniania:

#### Tryb e-mail / hasło
Podaj adres e-mail i hasło TigerTag. Hasło służy **wyłącznie** do uzyskania
tokenu sesji Firebase: **nigdy nie jest zapisywane** w Home Assistant (od v3).
Jeśli sesja wygaśnie, Home Assistant wyświetli powiadomienie „Wymagane ponowne uwierzytelnienie”.

#### Tryb token
Wklej refresh token Firebase uzyskany za pomocą aplikacji [TigerTag-Token 1.1.0.exe](https://github.com/Kenny3231/tigertag-home-assistant-third-party/releases) (źródła: [tools/tigertag-token](../tools/tigertag-token)) dostępnej na GitHubie. W tym trybie adres e-mail jest opcjonalny.

### 2. Opcje

**Ustawienia → Urządzenia oraz usługi → TigerTag → Konfiguruj**:

| Opcja | Domyślnie | Opis |
|-------|-----------|------|
| Częstotliwość odświeżania | 5 min | Używane tylko po utracie połączenia na żywo: w przeciwnym razie nic nie jest odczytywane ponownie. Minimum 5 min (zalecenie TigerTag w celu ograniczenia obciążenia Firestore) |
| Próg niskiego stanu | 250 g | Używany przez czujnik statystyk i karty |
| Włącz funkcje społecznościowe i grywalizację | wyłączone | Zadania, TigerSquad, XP, chipy, wsparcie, trofea, znajomi, powiadomienia (urządzenie „TigerTag Social”) |
| Pokaż warsztat 3D na pasku bocznym (beta) | włączone | Dodaje do paska bocznego widok 3D regałów, szpul i drukarek. Funkcja beta: można ją tutaj wyłączyć w każdej chwili. Aby wyświetlić go w panelu, użyj karty strony internetowej (`iframe`) z adresem URL `/tigertag_3d/index.html`. |

### 3. Dodaj zasoby Lovelace (tylko tryb YAML)

Pliki są serwowane bezpośrednio przez integrację. W **trybie YAML** dodaj do `configuration.yaml`:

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

W **trybie UI** zasób jest rejestrowany automatycznie.

### 4. Dodaj karty do pulpitu

| Karta | Zawartość |
|-------|-----------|
| `custom:tigertag-card` | Magazyn: siatka, tabela, regały i AMS |
| `custom:tigertag-nfc-card` | Szpula zeskanowana przez NFC |
| `custom:tigertag-quests-card` | Zadania dnia (opcja społecznościowa) |
| `custom:tigertag-trophies-card` | Album trofeów (opcja społecznościowa) |
| `custom:tigertag-social-card` | Profil, znajomi, zaproszenia, powiadomienia (opcja społecznościowa) |
| `custom:tigertag-squad-card` | Odznaka TigerSquad (opcja społecznościowa) |
| `custom:tigertag-stock-card` | Zakupy i zapas: wartość zapasu, szpule do zamówienia, koszyk, listy, TigerScale |

```yaml
type: custom:tigertag-card
grid_options:
  columns: 48
  rows: auto
```

---

<!-- Część mobilna na razie ukryta
## Aplikacja mobilna TigerHome NFC (Android)

Aplikacja Flutter TigerHome NFC (≥ 1.6.0) jest utrzymywana w prywatnym lokalnym repozytorium.

1. Zainstaluj APK TigerHome NFC 1.6.0 na telefonie.
2. W Home Assistant otwórz kartę TigerTag → przycisk **QR** (lub panel *TigerHome NFC*), nadaj nazwę telefonowi → **Wygeneruj kod QR parowania**.
3. W aplikacji: **Konfiguracja → Skanuj QR** (lub kod ręczny). To wszystko.

Potem: połóż telefon na szpuli → otworzy się jej karta (waga, lokalizacja, temperatury, TD HueForge,
zawartość chipa dekodowana offline), a jeśli opcja jest włączona, karta TigerTag w Home Assistant pokaże tę samą szpulę.

### Model bezpieczeństwa

| Wcześniej (v1/v2) | Teraz (v3) |
|-------------------|------------|
| *Długoterminowy* token HA (**pełny dostęp administratora** do domu) wpisywany w karcie, przechowywany w `localStorage` przeglądarki i umieszczany **jawnym tekstem w kodzie QR** | Kod QR zawiera **jednorazowy kod ważny 10 min**; aplikacja wymienia go na **token urządzenia** |
| Token przechowywany jawnym tekstem w preferencjach Androida | Token w **Android Keystore** (EncryptedSharedPreferences), kopie zapasowe Androida wyłączone |
| Token otwierał całe API Home Assistant | Token otwiera **tylko** `/api/tigertag/mobile/*`: magazyn, skan, waga — nic więcej |
| Brak unieważniania | Lista urządzeń + **unieważnianie** w karcie / panelu |
| Biblioteka QR ładowana z zewnętrznego CDN | Wbudowana biblioteka QR, serwowana przez Home Assistant |
| — | Home Assistant przechowuje tylko **SHA-256** tokenu; ochrona przed bruteforce (429) + natywne blokowanie IP w HA |
| — | Aplikacja odmawia wysłania tokenu przez **HTTP poza siecią lokalną** (zdalnie wymagany HTTPS) |

Udostępniane API (uwierzytelnianie `Authorization: Bearer ttm1.<id>.<secret>`):

| Metoda | Ścieżka | Rola |
|--------|---------|------|
| POST | `/api/tigertag/mobile/pair` | wymiana kodu parowania (bez tokenu) |
| GET / DELETE | `/api/tigertag/mobile/device` | stan / rozparowanie przez aplikację |
| GET | `/api/tigertag/mobile/inventory` | lista szpul (twins zdeduplikowane) |
| GET | `/api/tigertag/mobile/spool/{uid}` | karta szpuli |
| POST | `/api/tigertag/mobile/scan` | skan NFC (otwiera kartę w HA, rozwiązuje etykiety chipa) |
| POST | `/api/tigertag/mobile/weight` | aktualizacja wagi (wraz z twin) |
| GET | `/api/tigertag/mobile/states[/{entity_id}]` | przefiltrowany odpowiednik `/api/states`: **wyłącznie** `sensor.tigertag_*` i sloty AMS Bambu |
| POST | `/api/tigertag/mobile/services/{service}` | tylko usługi TigerTag (waga, tara, regał, AMS, scan, refresh) |
| POST | `/api/tigertag/mobile/bambu_profiles` | profile filamentu Bambu dla szpuli + slotu AMS |

---

-->

## Tworzone encje

Dla każdej szpuli TigerTag:

| Encja | Typ | Opis |
|-------|-----|------|
| `sensor.tigertag_{uid}` | Sensor | Dostępna waga + wszystkie atrybuty |
| `number.tigertag_{uid}` | Number | Edytowalna waga |

### Czujnik globalny

| Encja | Opis |
|-------|------|
| `sensor.tigertag_statistiques` | Statystyki globalne + dane regałów |
| `sensor.tigertag_a_racheter`, `_valeur_stock` | Uzupełnianie zapasów i wartość magazynu |
| `sensor.tigertag_listes`, `_panier`, `_favoris`, `_balances` | Listy, koszyk, ulubione, TigerScale (na razie nieodczytywane) |
| `sensor.tigertag_quetes`, `_tigersquad`, `_xp`, `_puces`, `_puces_certifiees`, `_soutien`, `_trophees`, `_amis`, `_demandes_ami`, `_notifications` | Opcja społecznościowa |

Zdarzenia dla Twoich automatyzacji (opcja społecznościowa): `tigertag_new_trophy`, `tigertag_friend_request`.

### Atrybuty czujnika szpuli

| Atrybut | Opis |
|---------|------|
| `uid` | Unikalny identyfikator chipa RFID |
| `brand` | Marka |
| `material` | Materiał (PLA, PETG, ABS…) |
| `color_name` | Nazwa koloru |
| `color_hex` | Kolor w zapisie szesnastkowym (#rrggbb) |
| `img_url` | URL zdjęcia produktu (TigerTag+) |
| `nozzle_temp_min/max` | Zalecane temperatury dyszy |
| `bed_temp_min/max` | Zalecane temperatury stołu |
| `dry_temp` | Temperatura suszenia |
| `dry_time_hours` | Czas suszenia |
| `ams_location` | Slot AMS Bambu Lab (np. `sensor.p2s_ams_1_emplacement_1`) |
| `rack_id` | Identyfikator Firestore regału |
| `rack_level` | Poziom w regale (indeks od 0, na karcie jako A/B/C) |
| `rack_position` | Pozycja na poziomie (indeks od 0, na karcie jako 1/2/3) |
| `has_twin` | `true`, jeśli szpula ma 2 chipy RFID |
| `twin_uid` | UID bliźniaczego chipa |
| `is_plus` | `true` dla TigerTag+ / TigerData+ |
| `tier` | `TigerTag`, `TigerTag+`, `TigerTag Init`, `TigerData`, `TigerData+` (oficjalna terminologia) |
| `td` | Transmission Distance HueForge |
| `message` / `emoji` | Dowolna wiadomość z chipa |
| `low_stock` | `true` poniżej skonfigurowanego progu |
| `container_weight` | Oficjalna tara (g) |
| `link_msds/tds/rohs/reach` | Linki do kart technicznych |

### Atrybuty czujnika statystyk

| Atrybut | Opis |
|---------|------|
| `count_unique` | Liczba unikalnych szpul |
| `total_weight_kg` | Łączna waga zapasów (kg) |
| `count_low_stock` | Szpule poniżej progu niskiego stanu (opcja, domyślnie 250 g) |
| `low_stock_uids` | Lista UID z niskim stanem (przydatna w automatyzacjach) |
| `count_digital` | Szpule TigerData (bez chipa) |
| `racks` | Pełna siatka regałów z pozycją każdej szpuli |
| `ui_settings` | Wspólne preferencje widoku regałów |
| `live` | `true`, gdy zmiany TigerTag docierają na żywo |

---

## Dostępne usługi

### `tigertag.update_spool_weight`
Aktualizuje wagę szpuli. Automatycznie obsługuje Twin Tag.

```yaml
service: tigertag.update_spool_weight
data:
  uid: "1D01FDF60D1080"
  weight: 750
  container_weight: 0  # tara już odjęta przez kartę
```

### `tigertag.set_spool_rack`
Przypisuje szpulę do regału, poziomu i pozycji. Automatycznie przenoszone na Twin Tag. W razie konfliktu usuwa ze slotu poprzednią szpulę.

```yaml
service: tigertag.set_spool_rack
data:
  uid: "1D01FDF60D1080"
  rack_id: "s532byruI7MAwacTHus0"
  level: 0      # 0 = poziom A
  position: 2   # od 0
```

Aby zdjąć szpulę z regału:
```yaml
service: tigertag.set_spool_rack
data:
  uid: "1D01FDF60D1080"
  rack_id: null
```

### `tigertag.set_bambu_ams_filament`
Wysyła konfigurację filamentu do slotu AMS Bambu Lab. Automatycznie zdejmuje szpulę z regału. Jeśli miejsce jest puste, ustawienia zostaną wysłane, gdy tylko drukarka wykryje szpulę.

```yaml
service: tigertag.set_bambu_ams_filament
data:
  uid: "1D01FDF60D1080"
  tray_entity_id: "sensor.p2s_ams_1_emplacement_1"
```

### `tigertag.set_printer_slot`
Ładuje szpulę do slotu dowolnej drukarki dodanej w Tiger Studio (wszystkie marki). Automatycznie zdejmuje szpulę z regału; zastąpiona szpula wraca na swoje miejsce w regale, jeśli jest wolne. Identyfikatory znajdują się w atrybucie `studio_printers` czujnika `sensor.tigertag_statistiques`.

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
Ustawia własną tarę (nieoficjalny masterspool).

```yaml
service: tigertag.set_spool_tare
data:
  uid: "1D01FDF60D1080"
  tare: 180
```

### `tigertag.set_spool_container`
Zmienia korpus (Masterspool) szpuli; tara zmienia się razem z nim. Pola: `uid`, `container_id` (lista w atrybucie `containers` czujnika `sensor.tigertag_statistiques`).

### `tigertag.toggle_rack_slot_lock`
Blokuje lub odblokowuje slot. Pola: `rack_id`, `level` (0 = A), `position` (0 = 1), `depth` (opcjonalne, 0 = z przodu).

### `tigertag.fetch_bambu_profiles`
Pobiera profile filamentu proponowane przez drukarkę Bambu Lab dla szpuli. Pola: `device_id`, `uid`.

### `tigertag.import_bambu_profiles`
Importuje własne filamenty z Bambu Studio (używane przez kartę) i zastępuje te zaimportowane wcześniej. Pole: `profiles` (zawartość plików `.json` z folderu `user` Bambu Studio).

### `tigertag.save_ui_settings`
Zapisuje preferencje widoku regałów (używane przez kartę). Pola opcjonalne: `rack_layout`, `env_sensors`, `rack_prefs`, `rack_style` (`gauge` lub `photo`).

### `tigertag.refresh`
Wymusza natychmiastowe odświeżenie magazynu.

```yaml
service: tigertag.refresh
```

### `tigertag.nfc_scan`
Otwiera kartę szpuli w kartach TigerTag (zdarzenie `tigertag_nfc_scan`). Przydatne z naklejką
NFC odczytywaną przez aplikację towarzyszącą Home Assistant.

```yaml
service: tigertag.nfc_scan
data:
  uid: "1D01FDF60D1080"
```

> Od v3 wszystkie usługi **kończą się jawnym błędem** (nieznany UID, zablokowany slot, regał poza zakresem,
> odrzucony zapis do Firestore…) zamiast ignorować błąd: karta wyświetla komunikat.

---

## Ważne reguły biznesowe

- **Regał ↔ AMS wykluczają się**: przypisanie regału czyści slot AMS i odwrotnie
- **Jedna szpula na slot**: przypisanie szpuli do zajętego slotu automatycznie usuwa poprzednią
- **Firebase ma pierwszeństwo**: w razie rozbieżności dane Firestore zawsze wygrywają przy następnym odświeżeniu
- **Twin Tag**: wszystkie operacje na regale i wadze są przenoszone na oba UID w **jednym atomowym commicie Firestore**
- **Zablokowane sloty**: `lockedSlots` zdefiniowane w Tiger Studio Manager są respektowane
- **Nigdy nie tworzy**: zapis do nieistniejącej szpuli jest odrzucany (`currentDocument.exists`)

---

## Przykłady automatyzacji

### Alert niskiego stanu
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

## Karta Lovelace — tigertag-card

Karta jest automatycznie dostępna po instalacji.

### Funkcje karty
- Trzy widoki: siatka (zdjęcie produktu lub kolorowy SVG), tabela (miejsce, kolor, data aktualizacji) i regały
- Filtr kolorów, odznaki Refill / TD / Ulubione, automatyczne otwieranie po skanie NFC
- Szczegóły szpuli w panelu bocznym lub oknie na środku, z przyciskami szybkiej zmiany wagi
- Wyszukiwanie po marce, materiale, kolorze, UID
- Filtry według regału, AMS, niskiego stanu
- Panel boczny z pełnymi szczegółami, zmianą wagi, zarządzaniem lokalizacją
- Wybór regału ze wskaźnikami 🟢 wolny / 🔴 zajęty według poziomu (A/B/C) i pozycji (1/2/3…)
- Automatyczne wykrywanie drukarek Bambu Lab i ich tacek AMS
- Automatyczna deduplikacja Twin Tag
- Różnicowa aktualizacja widoku (bez migotania po najechaniu kursorem)

### Widok regałów
- Tryby **🎨 Poziom** lub **🖼️ Zdjęcia**, półki w układzie schodkowym 3D, AMS / EXT. drukarek Bambu Lab (upuszczenie szpuli otwiera wybór profilu filamentu)
- Menu **⚙️ Opcje**: styl, położenie strefy „Nieodłożone” (góra, dół, lewo, prawo), wyświetlane statystyki, ukryte regały, blokowanie slotów
- **Zarządzaj regałami**: przesuwanie z przyciąganiem, automatyczne układanie bez nakładania, kolor dla regału i drukarki
- **Czujniki i progi**: temperatura i wilgotność dla regału, rzędu, głębokości, drukarki lub AMS, progi Ostrzeżenie / Alarm i efekty wizualne
- Te ustawienia są zapisywane w Home Assistant i współdzielone między przeglądarkami; ustawienia z przeglądarki są przejmowane automatycznie, jeśli Home Assistant jeszcze ich nie ma

### Konfiguracja YAML
```yaml
type: custom:tigertag-card
title: Mon stock de filaments
default_view: racks     # grid (domyślnie), table lub racks
panel_mode: drawer      # drawer (panel boczny) lub modal (okno na środku)
nfc_selection: true     # otwiera kartę po skanie NFC
default_tab: info       # info, weight lub location
tabs:
  info: true
  weight: true
  location: true
```

---

## Debugowanie

Włącz szczegółowe logi w `configuration.yaml`:

```yaml
logger:
  default: warning
  logs:
    custom_components.tigertag: debug
```

---

## Współtworzenie

Wkład w projekt jest mile widziany! Śmiało otwieraj issue lub pull request.

### Struktura projektu

```
custom_components/tigertag/
├── __init__.py          # Setup, migracja v3, pliki front-endu
├── api.py               # Klient Firebase REST (auth, stronicowany Firestore, atomowe commity)
├── services.py          # Usługi HA (walidacja, jawne błędy)
├── diagnostics.py       # Diagnostyka (dane wrażliwe ukryte)
├── bambu.py             # Tłumaczenie TigerTag → protokół AMS Bambu Lab
├── config_flow.py       # Interfejs konfiguracji HA (email/password lub token)
├── const.py             # Stałe
├── live.py             # Firestore live updates
├── coordinator.py       # DataUpdateCoordinator
├── helpers.py           # Funkcje współdzielone
├── number.py            # Encje edytowalnej wagi
├── sensor.py            # Encje czujników + statystyki
├── storage.py           # Lokalne przechowywanie (sloty AMS, profile, referencje)
├── tigertag-card.js     # Własna karta Lovelace
├── tigertag-nfc-card.js # Karta „skaner NFC”
├── services.yaml        # Deklaracja usług
├── manifest.json        # Manifest HACS
└── translations/        # Tłumaczenia FR/EN/DE/ES/IT/NL/PL/PT/PT-BR/RU/TR/ZH-Hans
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

### Testy

```bash
pip install pytest-homeassistant-custom-component
pytest            # migracja, config flow, usługi, bezpieczeństwo
```

---

## Licencja

Ten projekt jest udostępniany na licencji **MIT**. Zobacz [LICENSE](../LICENSE).

---

## Wyłączenie odpowiedzialności

Ten projekt jest **niezależny i niepowiązany** z TigerTag Project. Znaki towarowe TigerTag, TigerTag+ i TigerTag Studio są własnością ich właścicieli. Z tej integracji korzystasz na własne ryzyko. Autor nie ponosi żadnej odpowiedzialności za utratę danych ani nieprawidłowe działanie.

Ta integracja korzysta z publicznego API TigerTag. Na jej działanie mogą wpłynąć zmiany w API wprowadzone bez uprzedzenia.

---

## Podziękowania

- [TigerTag Project](https://tigertag.io) za ich system zarządzania filamentami
- [greghesp/ha-bambulab](https://github.com/greghesp/ha-bambulab) za integrację Bambu Lab
- Społeczność Home Assistant

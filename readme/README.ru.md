[English](../README.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Español](README.es.md) · [Italiano](README.it.md) · [Nederlands](README.nl.md) · [Polski](README.pl.md) · [Português](README.pt.md) · [Português (Brasil)](README.pt-BR.md) · [Русский](README.ru.md) · [Türkçe](README.tr.md) · [简体中文](README.zh-Hans.md)

🌐 **[Сайт](https://kenny3231.github.io/tigertag-home-assistant-third-party/?lang=ru)**

# tigertag-home-assistant-third-party — Интеграция для Home Assistant

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-orange.svg)](https://github.com/hacs/integration)
[![GitHub release](https://img.shields.io/github/release/Kenny3231/tigertag-home-assistant-third-party.svg)](https://github.com/Kenny3231/tigertag-home-assistant-third-party/releases)
![Maintenance](https://img.shields.io/maintenance/yes/2026.svg)

> **⚠️ Предупреждение**: эта интеграция — **неофициальный и не связанный** с TigerTag Project проект сообщества. Она использует публичный API TigerTag и не одобрена, не поддерживается и не сопровождается TigerTag Project.

---

## О проекте

Эта интеграция для Home Assistant позволяет синхронизировать ваш инвентарь катушек филамента [TigerTag](https://tigertag.io) непосредственно в Home Assistant.

Она включает:
- **Интеграцию HA** (датчики, сущности number) для каждой катушки
- **Пользовательскую карточку Lovelace** (`tigertag-card`) для наглядного управления запасами

---

## Возможности

- 📦 **Синхронизированный инвентарь** — все ваши катушки TigerTag в HA, обновляются в реальном времени (полное обновление только при обрыве соединения в реальном времени + кнопка ручного обновления)
- ⚖️ **Изменение веса** — изменяйте остаток веса прямо из карточки или через службу HA
- 🔗 **Twin Tag** — автоматическая дедупликация катушек с 2 RFID-чипами, стеллаж/вес распространяются на оба UID
- 🖼️ **Изображения товаров** — официальное фото для TigerTag+, динамический цветной SVG для классических TigerTag
- 🗄️ **Стеллажи для хранения** — назначайте каждой катушке стеллаж, уровень (A, B, C…) и позицию (1, 2, 3…)
- 🏭 **Интеграция с Bambu Lab** — отправка конфигурации филамента в AMS вашего принтера, включая ваши собственные профили Bambu Studio, которые предлагаются только на совместимых принтерах
- 🧱 **Вид стеллажей** — наглядные стеллажи и AMS, перетаскивание, блокируемые слоты, датчики температуры / влажности с оповещениями
- 🔄 **Общие настройки** — расположение в виде стеллажей сохраняется в Home Assistant и одинаково на всех ваших устройствах
- 🏆 **Социальная часть (опция)** — задания, TigerSquad, трофеи, друзья
- 🧊 **3D-мастерская (beta)** — Добавляет на боковую панель 3D-вид ваших стеллажей, катушек и принтеров.
- 📊 **Датчик статистики** — количество катушек, общий вес, низкий остаток, катушки в AMS, сетка стеллажей
- 🌡️ **Параметры печати** — температуры сопла/стола и сушка доступны как атрибуты
- 🗑️ **Автоматическая очистка** — катушки, удалённые в приложении TigerTag, исчезают из HA
- 🌍 **Переводы** — Français, English, Deutsch, Español, Italiano, Nederlands, Polski, Português, Português (Brasil), Русский, Türkçe, 简体中文
- 🔐 **Безопасность v3** — пароль никогда не сохраняется, атомарные и проверяемые записи в Firestore

---

## Требования

- Home Assistant 2024.1 или новее
- Учётная запись TigerTag
- Установленный [HACS](https://hacs.xyz)

### Необязательно
- Интеграция [ha-bambulab](https://github.com/greghesp/ha-bambulab) для отправки в AMS Bambu Lab

---

## Установка через HACS

### Рекомендуемый способ (HACS)

1. Откройте HACS в Home Assistant
2. Нажмите меню ⋮ → **Пользовательские репозитории**
3. Добавьте URL: `https://github.com/Kenny3231/tigertag-home-assistant-third-party`
4. Категория: **Интеграция**
5. Нажмите **TigerTag** → **Скачать**
6. Перезапустите Home Assistant

### Установка вручную

1. Скопируйте папку `custom_components/tigertag/` в вашу папку `config/custom_components/`
2. Перезапустите Home Assistant

---

## Настройка

### 1. Добавьте интеграцию

**Настройки → Устройства и службы → Добавить интеграцию → TigerTag**

Выберите способ аутентификации:

#### Режим «Эл. почта / пароль»
Укажите адрес электронной почты и пароль TigerTag. Пароль используется **только** для получения
сеансового токена Firebase: он **никогда не сохраняется** в Home Assistant (начиная с v3).
Если сеанс истекает, Home Assistant показывает уведомление «Требуется повторная аутентификация».

#### Режим «Токен»
Вставьте refresh token Firebase, полученный с помощью приложения [TigerTag-Token 1.1.0.exe](https://github.com/Kenny3231/tigertag-home-assistant-third-party/releases) (исходный код: [tools/tigertag-token](../tools/tigertag-token)), доступного на GitHub. Адрес электронной почты в этом режиме необязателен.

### 2. Параметры

**Настройки → Устройства и службы → TigerTag → Настроить**:

| Параметр | По умолчанию | Описание |
|----------|--------------|----------|
| Интервал обновления | 5 мин | Используется только при обрыве соединения в реальном времени: иначе ничего не перечитывается. Минимум 5 мин (рекомендация TigerTag для ограничения нагрузки на Firestore) |
| Порог низкого остатка | 250 г | Используется датчиком статистики и карточками |
| Включить социальные функции и геймификацию | отключено | Задания, TigerSquad, XP, чипы, поддержка, трофеи, друзья, уведомления (устройство «TigerTag Social») |
| Показывать 3D-мастерскую на боковой панели (бета) | включено | Добавляет на боковую панель 3D-вид ваших стеллажей, катушек и принтеров. Бета-функция: её можно отключить здесь в любой момент. Чтобы показать её на дашборде, используйте карточку веб-страницы (`iframe`) с URL `/tigertag_3d/index.html`. |

### 3. Добавьте ресурсы Lovelace (только в режиме YAML)

Файлы отдаются непосредственно интеграцией. В **режиме YAML** добавьте в `configuration.yaml`:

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

В **режиме UI** ресурс регистрируется автоматически.

### 4. Добавьте карточки на панель

| Карточка | Содержимое |
|----------|------------|
| `custom:tigertag-card` | Инвентарь: сетка, таблица, стеллажи и AMS |
| `custom:tigertag-nfc-card` | Катушка, отсканированная по NFC |
| `custom:tigertag-quests-card` | Задания дня (социальная опция) |
| `custom:tigertag-trophies-card` | Альбом трофеев (социальная опция) |
| `custom:tigertag-social-card` | Профиль, друзья, заявки, уведомления (социальная опция) |
| `custom:tigertag-squad-card` | Значок TigerSquad (социальная опция) |
| `custom:tigertag-stock-card` | Покупки и запас: стоимость запаса, катушки к заказу, корзина, списки, TigerScale |

```yaml
type: custom:tigertag-card
grid_options:
  columns: 48
  rows: auto
```

---

<!-- Мобильная часть пока скрыта
## Мобильное приложение TigerHome NFC (Android)

Flutter-приложение TigerHome NFC (≥ 1.6.0) поддерживается в закрытом локальном репозитории.

1. Установите APK TigerHome NFC 1.6.0 на телефон.
2. В Home Assistant откройте карточку TigerTag → кнопка **QR** (или панель *TigerHome NFC*), задайте имя телефону → **Создать QR сопряжения**.
3. В приложении: **Настройка → Сканировать QR** (или ввод кода вручную). Это всё.

Далее: положите телефон на катушку → откроется её карточка (вес, расположение, температуры, TD HueForge,
содержимое чипа, расшифрованное офлайн) и, если опция включена, карточка TigerTag в Home Assistant покажет ту же катушку.

### Модель безопасности

| Раньше (v1/v2) | Теперь (v3) |
|----------------|-------------|
| *Долгосрочный* токен HA (**полный доступ администратора** к дому), вводимый в карточке, хранимый в `localStorage` браузера и помещаемый **в открытом виде в QR** | QR содержит **одноразовый код, действующий 10 мин**; приложение обменивает его на **токен устройства** |
| Токен хранился в открытом виде в настройках Android | Токен в **Android Keystore** (EncryptedSharedPreferences), резервное копирование Android отключено |
| Токен открывал весь API Home Assistant | Токен открывает **только** `/api/tigertag/mobile/*`: инвентарь, сканирование, вес — и ничего больше |
| Отзыва не было | Список устройств + **отзыв** в карточке / на панели |
| Библиотека QR загружалась с внешнего CDN | Встроенная библиотека QR, отдаваемая Home Assistant |
| — | Home Assistant хранит только **SHA-256** токена; защита от перебора (429) + встроенная блокировка IP в HA |
| — | Приложение отказывается отправлять токен по **HTTP вне локальной сети** (удалённо обязателен HTTPS) |

Предоставляемый API (аутентификация `Authorization: Bearer ttm1.<id>.<secret>`):

| Метод | Путь | Назначение |
|-------|------|------------|
| POST | `/api/tigertag/mobile/pair` | обмен кода сопряжения (без токена) |
| GET / DELETE | `/api/tigertag/mobile/device` | состояние / отмена сопряжения из приложения |
| GET | `/api/tigertag/mobile/inventory` | список катушек (twins дедуплицированы) |
| GET | `/api/tigertag/mobile/spool/{uid}` | карточка катушки |
| POST | `/api/tigertag/mobile/scan` | NFC-сканирование (открывает карточку в HA, расшифровывает названия из чипа) |
| POST | `/api/tigertag/mobile/weight` | обновление веса (включая twin) |
| GET | `/api/tigertag/mobile/states[/{entity_id}]` | отфильтрованный аналог `/api/states`: **только** `sensor.tigertag_*` и слоты AMS Bambu |
| POST | `/api/tigertag/mobile/services/{service}` | только службы TigerTag (вес, тара, стеллаж, AMS, scan, refresh) |
| POST | `/api/tigertag/mobile/bambu_profiles` | профили филамента Bambu для катушки + слота AMS |

---

-->

## Создаваемые сущности

Для каждой катушки TigerTag:

| Сущность | Тип | Описание |
|----------|-----|----------|
| `sensor.tigertag_{uid}` | Sensor | Доступный вес + все атрибуты |
| `number.tigertag_{uid}` | Number | Изменяемый вес |

### Общий датчик

| Сущность | Описание |
|----------|----------|
| `sensor.tigertag_statistiques` | Общая статистика + данные стеллажей |
| `sensor.tigertag_a_racheter`, `_valeur_stock` | Пополнение запасов и стоимость склада |
| `sensor.tigertag_listes`, `_panier`, `_favoris`, `_balances` | Списки, корзина, избранное, TigerScale (пока не считывается) |
| `sensor.tigertag_quetes`, `_tigersquad`, `_xp`, `_puces`, `_puces_certifiees`, `_soutien`, `_trophees`, `_amis`, `_demandes_ami`, `_notifications` | Социальная опция |

События для ваших автоматизаций (социальная опция): `tigertag_new_trophy`, `tigertag_friend_request`.

### Атрибуты датчика катушки

| Атрибут | Описание |
|---------|----------|
| `uid` | Уникальный идентификатор RFID-чипа |
| `brand` | Бренд |
| `material` | Материал (PLA, PETG, ABS…) |
| `color_name` | Название цвета |
| `color_hex` | Цвет в шестнадцатеричном виде (#rrggbb) |
| `img_url` | URL изображения товара (TigerTag+) |
| `nozzle_temp_min/max` | Рекомендуемые температуры сопла |
| `bed_temp_min/max` | Рекомендуемые температуры стола |
| `dry_temp` | Температура сушки |
| `dry_time_hours` | Длительность сушки |
| `ams_location` | Слот AMS Bambu Lab (например: `sensor.p2s_ams_1_emplacement_1`) |
| `rack_id` | Идентификатор стеллажа в Firestore |
| `rack_level` | Уровень в стеллаже (индекс с 0, в карточке отображается как A/B/C) |
| `rack_position` | Позиция на уровне (индекс с 0, в карточке отображается как 1/2/3) |
| `has_twin` | `true`, если у катушки 2 RFID-чипа |
| `twin_uid` | UID парного чипа |
| `is_plus` | `true` для TigerTag+ / TigerData+ |
| `tier` | `TigerTag`, `TigerTag+`, `TigerTag Init`, `TigerData`, `TigerData+` (официальная терминология) |
| `td` | Transmission Distance HueForge |
| `message` / `emoji` | Произвольное сообщение из чипа |
| `low_stock` | `true` ниже заданного порога |
| `container_weight` | Официальная тара (г) |
| `link_msds/tds/rohs/reach` | Ссылки на технические паспорта |

### Атрибуты датчика статистики

| Атрибут | Описание |
|---------|----------|
| `count_unique` | Количество уникальных катушек |
| `total_weight_kg` | Общий вес запасов (кг) |
| `count_low_stock` | Катушки ниже порога низкого остатка (параметр, по умолчанию 250 г) |
| `low_stock_uids` | Список UID с низким остатком (удобно для автоматизаций) |
| `count_digital` | Катушки TigerData (без чипа) |
| `racks` | Полная сетка стеллажей с позицией каждой катушки |
| `ui_settings` | Общие настройки вида стеллажей |
| `live` | `true`, когда изменения TigerTag приходят в реальном времени |

---

## Доступные службы

### `tigertag.update_spool_weight`
Обновляет вес катушки. Автоматически учитывает Twin Tag.

```yaml
service: tigertag.update_spool_weight
data:
  uid: "1D01FDF60D1080"
  weight: 750
  container_weight: 0  # тара уже вычтена карточкой
```

### `tigertag.set_spool_rack`
Назначает катушке стеллаж, уровень и позицию. Автоматически распространяется на Twin Tag. При конфликте освобождает слот от прежней катушки.

```yaml
service: tigertag.set_spool_rack
data:
  uid: "1D01FDF60D1080"
  rack_id: "s532byruI7MAwacTHus0"
  level: 0      # 0 = уровень A
  position: 2   # с 0
```

Чтобы убрать катушку со стеллажа:
```yaml
service: tigertag.set_spool_rack
data:
  uid: "1D01FDF60D1080"
  rack_id: null
```

### `tigertag.set_bambu_ams_filament`
Отправляет конфигурацию филамента в слот AMS Bambu Lab. Автоматически убирает катушку со стеллажа. Если слот пуст, настройки отправляются, как только принтер обнаружит катушку.

```yaml
service: tigertag.set_bambu_ams_filament
data:
  uid: "1D01FDF60D1080"
  tray_entity_id: "sensor.p2s_ams_1_emplacement_1"
```

### `tigertag.set_printer_slot`
Загружает катушку в слот любого принтера, добавленного в Tiger Studio (все марки). Автоматически убирает катушку со стеллажа; заменённая катушка возвращается на своё место, если оно свободно. Идентификаторы находятся в атрибуте `studio_printers` датчика `sensor.tigertag_statistiques`.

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
Задаёт пользовательскую тару (неофициальный masterspool).

```yaml
service: tigertag.set_spool_tare
data:
  uid: "1D01FDF60D1080"
  tare: 180
```

### `tigertag.set_spool_container`
Меняет корпус (Masterspool) катушки; тара меняется вместе с ним. Поля: `uid`, `container_id` (список в атрибуте `containers` датчика `sensor.tigertag_statistiques`).

### `tigertag.toggle_rack_slot_lock`
Блокирует или разблокирует слот. Поля: `rack_id`, `level` (0 = A), `position` (0 = 1), `depth` (необязательно, 0 = спереди).

### `tigertag.fetch_bambu_profiles`
Получает профили филамента, предлагаемые принтером Bambu Lab для катушки. Поля: `device_id`, `uid`.

### `tigertag.import_bambu_profiles`
Импортирует пользовательские филаменты из Bambu Studio (используются картой) и заменяет ранее импортированные. Поле: `profiles` (содержимое файлов `.json` из папки `user` Bambu Studio).

### `tigertag.save_ui_settings`
Сохраняет настройки вида стеллажей (используется карточкой). Необязательные поля: `rack_layout`, `env_sensors`, `rack_prefs`, `rack_style` (`gauge` или `photo`).

### `tigertag.refresh`
Принудительно и немедленно обновляет инвентарь.

```yaml
service: tigertag.refresh
```

### `tigertag.nfc_scan`
Открывает карточку катушки в карточках TigerTag (событие `tigertag_nfc_scan`). Удобно с NFC-меткой,
считываемой приложением-компаньоном Home Assistant.

```yaml
service: tigertag.nfc_scan
data:
  uid: "1D01FDF60D1080"
```

> Начиная с v3 все службы **завершаются явной ошибкой** (неизвестный UID, заблокированный слот, стеллаж вне диапазона,
> отклонённая запись в Firestore…), а не игнорируют её: карточка показывает сообщение.

---

## Важные бизнес-правила

- **Стеллаж ↔ AMS взаимоисключающие**: назначение стеллажа очищает слот AMS, и наоборот
- **Одна катушка на слот**: назначение катушки в занятый слот автоматически вытесняет прежнюю
- **Приоритет у Firebase**: при рассинхронизации данные Firestore всегда главнее при следующем обновлении
- **Twin Tag**: все операции со стеллажом и весом распространяются на оба UID **одним атомарным коммитом Firestore**
- **Заблокированные слоты**: `lockedSlots`, заданные в Tiger Studio Manager, соблюдаются
- **Никакого создания**: запись в несуществующую катушку отклоняется (`currentDocument.exists`)

---

## Примеры автоматизаций

### Оповещение о низком остатке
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

## Карточка Lovelace — tigertag-card

Карточка становится доступной автоматически после установки.

### Возможности карточки
- Три вида: сетка (фото товара или цветной SVG), таблица (место, цвет, дата обновления) и стеллажи
- Фильтр по цвету, значки Refill / TD / Избранное, автоматическое открытие после NFC-сканирования
- Подробности катушки в боковой панели или окне по центру, с кнопками быстрого изменения веса
- Поиск по бренду, материалу, цвету, UID
- Фильтры по стеллажу, AMS, низкому остатку
- Боковая панель с полными сведениями, изменением веса, управлением расположением
- Выбор стеллажа с индикаторами 🟢 свободно / 🔴 занято по уровням (A/B/C) и позициям (1/2/3…)
- Автоматическое обнаружение принтеров Bambu Lab и их лотков AMS
- Автоматическая дедупликация Twin Tag
- Дифференциальное обновление отображения (без мерцания при наведении)

### Вид стеллажей
- Режимы **🎨 Уровень** или **🖼️ Фото**, ярусы в виде 3D-лесенки, AMS / EXT. принтеров Bambu Lab (если бросить катушку, откроется выбор профиля филамента)
- Меню **⚙️ Настройки**: стиль, положение зоны «Не размещены» (сверху, снизу, слева, справа), отображаемая статистика, скрытые стеллажи, блокировка слотов
- **Управление стеллажами**: перемещение с примагничиванием, автоматическая расстановка без наложений, цвет для каждого стеллажа и принтера
- **Датчики и пороги**: температура и влажность по стеллажу, ряду, глубине, принтеру или AMS, пороги «Внимание» / «Тревога» и визуальные эффекты
- Эти настройки сохраняются в Home Assistant и общие для всех браузеров; настройки браузера подхватываются автоматически, если в Home Assistant их ещё нет

### Конфигурация YAML
```yaml
type: custom:tigertag-card
title: Mon stock de filaments
default_view: racks     # grid (по умолчанию), table или racks
panel_mode: drawer      # drawer (боковая панель) или modal (окно по центру)
nfc_selection: true     # открывает карточку после NFC-сканирования
default_tab: info       # info, weight или location
tabs:
  info: true
  weight: true
  location: true
```

---

## Отладка

Включите подробные журналы в `configuration.yaml`:

```yaml
logger:
  default: warning
  logs:
    custom_components.tigertag: debug
```

---

## Участие в разработке

Любой вклад приветствуется! Смело открывайте issue или pull request.

### Структура проекта

```
custom_components/tigertag/
├── __init__.py          # Setup, миграция v3, файлы фронтенда
├── api.py               # REST-клиент Firebase (auth, постраничный Firestore, атомарные коммиты)
├── services.py          # Службы HA (проверка, явные ошибки)
├── diagnostics.py       # Диагностика (конфиденциальные данные скрыты)
├── bambu.py             # Преобразование TigerTag → протокол AMS Bambu Lab
├── config_flow.py       # Интерфейс настройки HA (email/password или token)
├── const.py             # Константы
├── live.py             # Firestore live updates
├── coordinator.py       # DataUpdateCoordinator
├── helpers.py           # Общие функции
├── number.py            # Сущности изменяемого веса
├── sensor.py            # Сущности датчиков + статистика
├── storage.py           # Локальное хранение (слоты AMS, профили, справочники)
├── tigertag-card.js     # Пользовательская карточка Lovelace
├── tigertag-nfc-card.js # Карточка «NFC-сканер»
├── services.yaml        # Объявление служб
├── manifest.json        # Манифест HACS
└── translations/        # Переводы FR/EN/DE/ES/IT/NL/PL/PT/PT-BR/RU/TR/ZH-Hans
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

### Тесты

```bash
pip install pytest-homeassistant-custom-component
pytest            # миграция, config flow, службы, безопасность
```

---

## Лицензия

Проект распространяется по лицензии **MIT**. См. [LICENSE](../LICENSE).

---

## Отказ от ответственности

Этот проект **независим и не связан** с TigerTag Project. Товарные знаки TigerTag, TigerTag+ и TigerTag Studio принадлежат их правообладателям. Вы используете эту интеграцию на свой страх и риск. Автор не несёт ответственности за потерю данных или сбои в работе.

Эта интеграция использует публичный API TigerTag. На её работу могут повлиять изменения API без предварительного уведомления.

---

## Благодарности

- [TigerTag Project](https://tigertag.io) за их систему управления филаментом
- [greghesp/ha-bambulab](https://github.com/greghesp/ha-bambulab) за интеграцию Bambu Lab
- Сообществу Home Assistant

[English](../README.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Español](README.es.md) · [Italiano](README.it.md) · [Nederlands](README.nl.md) · [Polski](README.pl.md) · [Português](README.pt.md) · [Português (Brasil)](README.pt-BR.md) · [Русский](README.ru.md) · [Türkçe](README.tr.md) · [简体中文](README.zh-Hans.md)

🌐 **[Sitio web](https://kenny3231.github.io/tigertag-home-assistant-third-party/?lang=es)**

# tigertag-home-assistant-third-party — Integración para Home Assistant

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-orange.svg)](https://github.com/hacs/integration)
[![GitHub release](https://img.shields.io/github/release/Kenny3231/tigertag-home-assistant-third-party.svg)](https://github.com/Kenny3231/tigertag-home-assistant-third-party/releases)
![Maintenance](https://img.shields.io/maintenance/yes/2026.svg)

> **⚠️ Advertencia**: Esta integración es un proyecto comunitario **no oficial y no afiliado** a TigerTag Project. Utiliza la API pública de TigerTag y no está avalada, respaldada ni mantenida por TigerTag Project.

---

## Acerca de

Esta integración de Home Assistant permite sincronizar su inventario de bobinas de filamento [TigerTag](https://tigertag.io) directamente en Home Assistant.

Incluye:
- Una **integración HA** (sensores, entidades number) para cada bobina
- Una **tarjeta Lovelace personalizada** (`tigertag-card`) para gestionar visualmente su stock

---

## Funcionalidades

- 📦 **Inventario sincronizado** — todas sus bobinas TigerTag en HA, actualizadas en directo (actualización completa solo si se corta la conexión en directo + botón manual)
- ⚖️ **Modificación del peso** — modifique el peso restante directamente desde la tarjeta o mediante un servicio HA
- 🔗 **Twin Tag** — deduplicación automática de las bobinas con 2 chips RFID, propagación de estantería/peso a ambos UID
- 🖼️ **Imágenes de producto** — foto oficial para los TigerTag+, SVG coloreado dinámico para los TigerTag clásicos
- 🗄️ **Estanterías de almacenamiento** — asigne cada bobina a una estantería, un nivel (A, B, C…) y una posición (1, 2, 3…)
- 🏭 **Integración Bambu Lab** — envío de la configuración de filamento al AMS de su impresora, incluidos sus perfiles personalizados de Bambu Studio, ofrecidos solo en las impresoras compatibles
- 🧱 **Vista de estanterías** — estanterías y AMS visuales, arrastrar y soltar, huecos bloqueables, sondas de temperatura / humedad con alertas
- 🔄 **Ajustes compartidos** — la disposición de la vista de estanterías se guarda en Home Assistant y es idéntica en todos sus dispositivos
- 🏆 **Parte social (opción)** — misiones, TigerSquad, trofeos, amigos
- 🧊 **Taller 3D (beta)** — Añade a la barra lateral una vista 3D de tus estanterías, bobinas e impresoras.
- 📊 **Sensor de estadísticas** — número de bobinas, peso total, stock bajo, bobinas en el AMS, cuadrícula de estanterías
- 🌡️ **Parámetros de impresión** — temperaturas de boquilla/cama y secado expuestos como atributos
- 🗑️ **Limpieza automática** — las bobinas eliminadas en la app TigerTag desaparecen de HA
- 🌍 **Traducciones** — Français, English, Deutsch, Español, Italiano, Nederlands, Polski, Português, Português (Brasil), Русский, Türkçe, 简体中文
- 🔐 **Seguridad v3** — la contraseña nunca se almacena, escrituras en Firestore atómicas y validadas

---

## Requisitos previos

- Home Assistant 2024.1 o superior
- Cuenta TigerTag
- [HACS](https://hacs.xyz) instalado

### Opcional
- Integración [ha-bambulab](https://github.com/greghesp/ha-bambulab) para el envío al AMS de Bambu Lab

---

## Instalación mediante HACS

### Método recomendado (HACS)

1. Abra HACS en Home Assistant
2. Haga clic en el menú ⋮ → **Repositorios personalizados**
3. Añada la URL: `https://github.com/Kenny3231/tigertag-home-assistant-third-party`
4. Categoría: **Integración**
5. Haga clic en **TigerTag** → **Descargar**
6. Reinicie Home Assistant

### Instalación manual

1. Copie la carpeta `custom_components/tigertag/` en su carpeta `config/custom_components/`
2. Reinicie Home Assistant

---

## Configuración

### 1. Añadir la integración

**Ajustes → Dispositivos y servicios → Añadir integración → TigerTag**

Elija su modo de autenticación:

#### Modo correo / contraseña
Introduzca su dirección de correo y su contraseña de TigerTag. La contraseña sirve **únicamente** para obtener
un token de sesión de Firebase: **nunca se guarda** en Home Assistant (desde la v3).
Si la sesión caduca, Home Assistant muestra una notificación «Se requiere volver a autenticarse».

#### Modo token
Pegue el refresh token de Firebase obtenido con la aplicación [TigerTag-Token 1.1.0.exe](https://github.com/Kenny3231/tigertag-home-assistant-third-party/releases) (código fuente: [tools/tigertag-token](../tools/tigertag-token)) disponible en GitHub. La dirección de correo es opcional en este modo.

### 2. Opciones

**Ajustes → Dispositivos y servicios → TigerTag → Configurar**:

| Opción | Por defecto | Descripción |
|--------|-------------|-------------|
| Intervalo de actualización | 5 min | Solo se usa cuando se corta la conexión en directo: si no, no se vuelve a leer nada. Mínimo 5 min (recomendación de TigerTag para limitar la carga de Firestore) |
| Umbral de stock bajo | 250 g | Utilizado por el sensor de estadísticas y las tarjetas |
| Activar funciones sociales y gamificación | desactivada | Misiones, TigerSquad, XP, chips, apoyo, trofeos, amigos, notificaciones (dispositivo «TigerTag Social») |
| Mostrar el taller 3D en la barra lateral (beta) | activada | Añade a la barra lateral una vista 3D de tus estanterías, bobinas e impresoras. Función en beta: puedes desactivarla aquí en cualquier momento. Para mostrarla en un panel, usa una tarjeta de página web (`iframe`) con la URL `/tigertag_3d/index.html`. |

### 3. Añadir los recursos Lovelace (solo modo YAML)

Los archivos los sirve directamente la integración. En **modo YAML**, añada en `configuration.yaml`:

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

En **modo UI**, el recurso se registra automáticamente.

### 4. Añadir las tarjetas al panel

| Tarjeta | Contenido |
|---------|-----------|
| `custom:tigertag-card` | Inventario: cuadrícula, tabla, estanterías y AMS |
| `custom:tigertag-nfc-card` | Bobina escaneada por NFC |
| `custom:tigertag-quests-card` | Misiones del día (opción social) |
| `custom:tigertag-trophies-card` | Álbum de trofeos (opción social) |
| `custom:tigertag-social-card` | Perfil, amigos, solicitudes, notificaciones (opción social) |
| `custom:tigertag-squad-card` | Insignia TigerSquad (opción social) |
| `custom:tigertag-stock-card` | Compras y stock: valor del stock, bobinas por reponer, carrito, listas, TigerScale |

```yaml
type: custom:tigertag-card
grid_options:
  columns: 48
  rows: auto
```

---

<!-- Parte móvil oculta por el momento
## Aplicación móvil TigerHome NFC (Android)

La app Flutter TigerHome NFC (≥ 1.6.0) se mantiene en un repositorio local privado.

1. Instale el APK TigerHome NFC 1.6.0 en el teléfono.
2. En Home Assistant, abra la tarjeta TigerTag → botón **QR** (o el panel *TigerHome NFC*), dé un nombre al teléfono → **Generar QR de emparejamiento**.
3. En la app: **Configuración → Escanear QR** (o código manual). Eso es todo.

Después: ponga el teléfono sobre una bobina → se abre la ficha (peso, ubicación, temperaturas, TD HueForge,
contenido del chip decodificado sin conexión) y, si la opción está activa, la tarjeta TigerTag de Home Assistant muestra la misma bobina.

### Modelo de seguridad

| Antes (v1/v2) | Ahora (v3) |
|---------------|------------|
| Token HA de *larga duración* (acceso de **administrador completo** a la casa) introducido en la tarjeta, almacenado en el `localStorage` del navegador y puesto **en claro en el QR** | El QR contiene un **código de un solo uso válido 10 min**; la app lo canjea por un **token de dispositivo** |
| Token almacenado en claro en las preferencias de Android | Token en el **Keystore de Android** (EncryptedSharedPreferences), copias de seguridad de Android desactivadas |
| El token abría toda la API de Home Assistant | El token **solo** abre `/api/tigertag/mobile/*`: inventario, escaneo, peso — nada más |
| Sin revocación | Lista de dispositivos + **revocación** en la tarjeta / el panel |
| Biblioteca QR cargada desde un CDN externo | Biblioteca QR incluida, servida por Home Assistant |
| — | Home Assistant solo almacena el **SHA-256** del token; anti fuerza bruta (429) + bloqueo de IP nativo de HA |
| — | La app se niega a enviar el token por **HTTP fuera de la red local** (HTTPS obligatorio en remoto) |

API expuesta (autenticación `Authorization: Bearer ttm1.<id>.<secret>`):

| Método | Ruta | Función |
|--------|------|---------|
| POST | `/api/tigertag/mobile/pair` | canje del código de emparejamiento (sin token) |
| GET / DELETE | `/api/tigertag/mobile/device` | estado / desemparejamiento por la app |
| GET | `/api/tigertag/mobile/inventory` | lista de bobinas (twins deduplicados) |
| GET | `/api/tigertag/mobile/spool/{uid}` | ficha de una bobina |
| POST | `/api/tigertag/mobile/scan` | escaneo NFC (abre la ficha en HA, resuelve las etiquetas del chip) |
| POST | `/api/tigertag/mobile/weight` | actualización del peso (twin incluido) |
| GET | `/api/tigertag/mobile/states[/{entity_id}]` | equivalente filtrado de `/api/states`: **únicamente** `sensor.tigertag_*` y slots AMS de Bambu |
| POST | `/api/tigertag/mobile/services/{service}` | solo servicios TigerTag (peso, tara, estantería, AMS, scan, refresh) |
| POST | `/api/tigertag/mobile/bambu_profiles` | perfiles de filamento Bambu para una bobina + un slot AMS |

---

-->

## Entidades creadas

Para cada bobina TigerTag:

| Entidad | Tipo | Descripción |
|---------|------|-------------|
| `sensor.tigertag_{uid}` | Sensor | Peso disponible + todos los atributos |
| `number.tigertag_{uid}` | Number | Peso modificable |

### Sensor global

| Entidad | Descripción |
|---------|-------------|
| `sensor.tigertag_statistiques` | Estadísticas globales + datos de las estanterías |
| `sensor.tigertag_a_racheter`, `_valeur_stock` | Reabastecimiento y valor del stock |
| `sensor.tigertag_listes`, `_panier`, `_favoris`, `_balances` | Listas, cesta, favoritos, TigerScale (no se lee por ahora) |
| `sensor.tigertag_quetes`, `_tigersquad`, `_xp`, `_puces`, `_puces_certifiees`, `_soutien`, `_trophees`, `_amis`, `_demandes_ami`, `_notifications` | Opción social |

Eventos para sus automatizaciones (opción social): `tigertag_new_trophy`, `tigertag_friend_request`.

### Atributos del sensor de bobina

| Atributo | Descripción |
|----------|-------------|
| `uid` | Identificador único del chip RFID |
| `brand` | Marca |
| `material` | Material (PLA, PETG, ABS…) |
| `color_name` | Nombre del color |
| `color_hex` | Color en hexadecimal (#rrggbb) |
| `img_url` | URL de la imagen del producto (TigerTag+) |
| `nozzle_temp_min/max` | Temperaturas de boquilla recomendadas |
| `bed_temp_min/max` | Temperaturas de cama recomendadas |
| `dry_temp` | Temperatura de secado |
| `dry_time_hours` | Duración del secado |
| `ams_location` | Ubicación en el AMS de Bambu Lab (ej.: `sensor.p2s_ams_1_emplacement_1`) |
| `rack_id` | Identificador Firestore de la estantería |
| `rack_level` | Nivel en la estantería (índice desde 0, mostrado A/B/C en la tarjeta) |
| `rack_position` | Posición en el nivel (índice desde 0, mostrado 1/2/3 en la tarjeta) |
| `has_twin` | `true` si la bobina tiene 2 chips RFID |
| `twin_uid` | UID del chip gemelo |
| `is_plus` | `true` si es TigerTag+ / TigerData+ |
| `tier` | `TigerTag`, `TigerTag+`, `TigerTag Init`, `TigerData`, `TigerData+` (terminología oficial) |
| `td` | Transmission Distance HueForge |
| `message` / `emoji` | Mensaje libre del chip |
| `low_stock` | `true` por debajo del umbral configurado |
| `container_weight` | Tara oficial (g) |
| `link_msds/tds/rohs/reach` | Enlaces a las fichas técnicas |

### Atributos del sensor de estadísticas

| Atributo | Descripción |
|----------|-------------|
| `count_unique` | Número de bobinas únicas |
| `total_weight_kg` | Peso total del stock (kg) |
| `count_low_stock` | Bobinas por debajo del umbral de stock bajo (opción, 250 g por defecto) |
| `low_stock_uids` | Lista de los UID con stock bajo (práctico para automatizaciones) |
| `count_digital` | Bobinas TigerData (sin chip) |
| `racks` | Cuadrícula completa de las estanterías con la posición de cada bobina |
| `ui_settings` | Preferencias compartidas de la vista de estanterías |
| `live` | `true` cuando los cambios de TigerTag llegan en directo |

---

## Servicios disponibles

### `tigertag.update_spool_weight`
Actualiza el peso de una bobina. Gestiona automáticamente los Twin Tags.

```yaml
service: tigertag.update_spool_weight
data:
  uid: "1D01FDF60D1080"
  weight: 750
  container_weight: 0  # tara ya restada por la tarjeta
```

### `tigertag.set_spool_rack`
Asigna una bobina a una estantería, un nivel y una posición. Se propaga automáticamente al Twin Tag. Libera al ocupante anterior del hueco en caso de conflicto.

```yaml
service: tigertag.set_spool_rack
data:
  uid: "1D01FDF60D1080"
  rack_id: "s532byruI7MAwacTHus0"
  level: 0      # 0 = nivel A
  position: 2   # desde 0
```

Para retirar una bobina de la estantería:
```yaml
service: tigertag.set_spool_rack
data:
  uid: "1D01FDF60D1080"
  rack_id: null
```

### `tigertag.set_bambu_ams_filament`
Envía la configuración de filamento a una ubicación del AMS de Bambu Lab. Retira automáticamente la bobina de su estantería. Si la ranura está vacía, los ajustes se envían en cuanto la impresora detecta la bobina.

```yaml
service: tigertag.set_bambu_ams_filament
data:
  uid: "1D01FDF60D1080"
  tray_entity_id: "sensor.p2s_ams_1_emplacement_1"
```

### `tigertag.set_printer_slot`
Carga una bobina en una ranura de cualquier impresora declarada en Tiger Studio (todas las marcas). Retira automáticamente la bobina de su estantería; la bobina sustituida vuelve a su hueco si está libre. Los identificadores están en el atributo `studio_printers` de `sensor.tigertag_statistiques`.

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
Define una tara personalizada (masterspool no oficial).

```yaml
service: tigertag.set_spool_tare
data:
  uid: "1D01FDF60D1080"
  tare: 180
```

### `tigertag.set_spool_container`
Cambia el soporte (Masterspool) de una bobina; la tara le sigue. Campos: `uid`, `container_id` (lista en el atributo `containers` de `sensor.tigertag_statistiques`).

### `tigertag.toggle_rack_slot_lock`
Bloquea o desbloquea un hueco. Campos: `rack_id`, `level` (0 = A), `position` (0 = 1), `depth` (opcional, 0 = delante).

### `tigertag.fetch_bambu_profiles`
Obtiene los perfiles de filamento propuestos por la impresora Bambu Lab para una bobina. Campos: `device_id`, `uid`.

### `tigertag.import_bambu_profiles`
Importa los filamentos personalizados de Bambu Studio (utilizados por la tarjeta) y sustituye los importados anteriormente. Campo: `profiles` (contenido de los archivos `.json` de la carpeta `user` de Bambu Studio).

### `tigertag.save_ui_settings`
Guarda las preferencias de la vista de estanterías (utilizado por la tarjeta). Campos opcionales: `rack_layout`, `env_sensors`, `rack_prefs`, `rack_style` (`gauge` o `photo`).

### `tigertag.refresh`
Fuerza una actualización inmediata del inventario.

```yaml
service: tigertag.refresh
```

### `tigertag.nfc_scan`
Abre la ficha de una bobina en las tarjetas TigerTag (evento `tigertag_nfc_scan`). Práctico con una
etiqueta NFC leída por la aplicación complementaria de Home Assistant.

```yaml
service: tigertag.nfc_scan
data:
  uid: "1D01FDF60D1080"
```

> Desde la v3, todos los servicios **fallan explícitamente** (UID desconocido, hueco bloqueado, estantería fuera de límites,
> escritura en Firestore rechazada…) en lugar de ignorar el error: la tarjeta muestra un mensaje.

---

## Reglas de negocio importantes

- **Estantería ↔ AMS exclusivos**: asignar una estantería borra la ubicación AMS, y viceversa
- **Un solo ocupante por hueco**: asignar una bobina a un hueco ocupado expulsa automáticamente al ocupante
- **Firebase tiene prioridad**: en caso de desincronización, los datos de Firestore siempre prevalecen en la siguiente actualización
- **Twin Tag**: todas las operaciones de estantería y peso se propagan a ambos UID en **un único commit atómico de Firestore**
- **Huecos bloqueados**: se respetan los `lockedSlots` definidos en Tiger Studio Manager
- **Nunca se crea**: una escritura en una bobina inexistente se rechaza (`currentDocument.exists`)

---

## Ejemplos de automatizaciones

### Alerta de stock bajo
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

## Tarjeta Lovelace — tigertag-card

La tarjeta está disponible automáticamente tras la instalación.

### Funcionalidades de la tarjeta
- Tres vistas: cuadrícula (imagen de producto o SVG coloreado), tabla (ubicación, color, fecha de actualización) y estanterías
- Filtro por color, insignias Recambio / TD / Favoritos, apertura automática tras un escaneo NFC
- Detalle de una bobina en panel lateral o ventana centrada, con botones rápidos de peso
- Búsqueda por marca, material, color, UID
- Filtros por estantería, AMS, stock bajo
- Panel lateral con detalle completo, modificación del peso, gestión de la ubicación
- Selección de estantería con indicadores 🟢 libre / 🔴 ocupado por nivel (A/B/C) y posición (1/2/3…)
- Detección automática de las impresoras Bambu Lab y sus bandejas AMS
- Deduplicación automática de los Twin Tags
- Actualización diferencial de la pantalla (sin parpadeo al pasar el cursor)

### Vista de estanterías
- Modos **🎨 Nivel** o **🖼️ Fotos**, niveles en escalera 3D, AMS / EXT. de las impresoras Bambu Lab (al soltar una bobina se abre la elección del perfil de filamento)
- Menú **⚙️ Opciones**: estilo, posición de la zona «Sin ubicar» (arriba, abajo, izquierda, derecha), estadísticas mostradas, estanterías ocultas, bloqueo de huecos
- **Gestionar estanterías**: desplazamiento con imantación, recolocación automática sin solapamiento, color por estantería e impresora
- **Sondas y umbrales**: temperatura y humedad por estantería, fila, profundidad, impresora o AMS, umbrales Atención / Alerta y efectos visuales
- Estos ajustes se guardan en Home Assistant y se comparten entre navegadores; los de un navegador se recuperan automáticamente si Home Assistant todavía no tiene ninguno

### Configuración YAML
```yaml
type: custom:tigertag-card
title: Mon stock de filaments
default_view: racks     # grid (por defecto), table o racks
panel_mode: drawer      # drawer (panel lateral) o modal (ventana centrada)
nfc_selection: true     # abre la ficha tras un escaneo NFC
default_tab: info       # info, weight o location
tabs:
  info: true
  weight: true
  location: true
```

---

## Depuración

Active los registros detallados en `configuration.yaml`:

```yaml
logger:
  default: warning
  logs:
    custom_components.tigertag: debug
```

---

## Contribuciones

¡Las contribuciones son bienvenidas! No dude en abrir una issue o una pull request.

### Estructura del proyecto

```
custom_components/tigertag/
├── __init__.py          # Setup, migración v3, archivos front
├── api.py               # Cliente Firebase REST (autenticación, Firestore paginado, commits atómicos)
├── services.py          # Servicios HA (validación, errores explícitos)
├── diagnostics.py       # Diagnósticos (datos sensibles ocultos)
├── bambu.py             # Traducción TigerTag → protocolo AMS de Bambu Lab
├── config_flow.py       # Interfaz de configuración HA (email/password o token)
├── const.py             # Constantes
├── live.py             # Firestore live updates
├── coordinator.py       # DataUpdateCoordinator
├── helpers.py           # Funciones compartidas
├── number.py            # Entidades de peso modificables
├── sensor.py            # Entidades sensor + estadísticas
├── storage.py           # Persistencia local (ubicaciones AMS, perfiles, referencias)
├── tigertag-card.js     # Tarjeta Lovelace personalizada
├── tigertag-nfc-card.js # Tarjeta «escáner NFC»
├── services.yaml        # Declaración de los servicios
├── manifest.json        # Manifiesto HACS
└── translations/        # Traducciones FR/EN/DE/ES/IT/NL/PL/PT/PT-BR/RU/TR/ZH-Hans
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

### Pruebas

```bash
pip install pytest-homeassistant-custom-component
pytest            # migración, config flow, servicios, seguridad
```

---

## Licencia

Este proyecto está bajo licencia **MIT**. Consulte [LICENSE](../LICENSE).

---

## Descargo de responsabilidad

Este proyecto es **independiente y no está afiliado** a TigerTag Project. Las marcas TigerTag, TigerTag+ y TigerTag Studio son propiedad de sus respectivos titulares. El uso de esta integración es bajo el propio riesgo del usuario. El autor declina toda responsabilidad en caso de pérdida de datos o mal funcionamiento.

Esta integración utiliza la API pública de TigerTag. Su funcionamiento puede verse afectado por cambios de la API sin previo aviso.

---

## Agradecimientos

- [TigerTag Project](https://tigertag.io) por su sistema de gestión de filamentos
- [greghesp/ha-bambulab](https://github.com/greghesp/ha-bambulab) por la integración de Bambu Lab
- La comunidad de Home Assistant

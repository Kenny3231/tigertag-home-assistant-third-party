[English](../README.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Español](README.es.md) · [Italiano](README.it.md) · [Nederlands](README.nl.md) · [Polski](README.pl.md) · [Português](README.pt.md) · [Português (Brasil)](README.pt-BR.md) · [Русский](README.ru.md) · [Türkçe](README.tr.md) · [简体中文](README.zh-Hans.md)

🌐 **[Site de présentation](https://kenny3231.github.io/tigertag-home-assistant-third-party/?lang=fr)**

# tigertag-home-assistant-third-party — Intégration Home Assistant

[![hacs_badge](https://img.shields.io/badge/HACS-Custom-orange.svg)](https://github.com/hacs/integration)
[![GitHub release](https://img.shields.io/github/release/Kenny3231/tigertag-home-assistant-third-party.svg)](https://github.com/Kenny3231/tigertag-home-assistant-third-party/releases)
![Maintenance](https://img.shields.io/maintenance/yes/2026.svg)

> **⚠️ Avertissement** : Cette intégration est un projet communautaire **non officiel et non affilié** à TigerTag Project. Elle utilise l'API publique de TigerTag et n'est pas endorsée, soutenue ou maintenue par TigerTag Project.

---

## À propos

Cette intégration Home Assistant permet de synchroniser votre inventaire de bobines de filament [TigerTag](https://tigertag.io) directement dans Home Assistant.

Elle inclut :
- Une **intégration HA** (sensors, entités number) pour chaque bobine
- Une **carte Lovelace custom** (`tigertag-card`) pour gérer visuellement votre stock

---

## Fonctionnalités

- 📦 **Inventaire synchronisé** — toutes vos bobines TigerTag dans HA, mises à jour en direct (relecture complète seulement si le direct est coupé + bouton manuel)
- ⚖️ **Modification du poids** — modifiez le poids restant directement depuis la carte ou via service HA
- 🔗 **Twin Tag** — déduplication automatique des bobines avec 2 puces RFID, propagation rack/poids sur les deux UIDs
- 🖼️ **Images produit** — photo officielle pour les TigerTag+, SVG coloré dynamique pour les TigerTag classiques
- 🗄️ **Racks de stockage** — assignez chaque bobine à un rack, un niveau (A, B, C…) et une position (1, 2, 3…)
- 🏭 **Intégration Bambu Lab** — envoi de la configuration filament vers l'AMS de votre imprimante, y compris vos profils personnalisés Bambu Studio, proposés seulement sur les imprimantes compatibles
- 🧱 **Vue Racks** — racks et AMS visuels, glisser-déposer, emplacements bloquables, sondes température / humidité avec alertes
- 🔄 **Réglages partagés** — la disposition de la vue Racks est enregistrée dans Home Assistant et identique sur tous vos appareils
- 🏆 **Partie sociale (option)** — quêtes, TigerSquad, trophées, amis
- 🧊 **Atelier 3D (bêta)** — Ajoute à la barre latérale une vue 3D de vos racks, bobines et imprimantes.
- 📊 **Sensor statistiques** — nombre de bobines, poids total, stock faible, bobines dans l'AMS, grille des racks
- 🌡️ **Paramètres d'impression** — températures buse/plateau, séchage exposés comme attributs
- 🗑️ **Nettoyage automatique** — les bobines supprimées dans l'app TigerTag disparaissent de HA
- 🌍 **Traductions** — Français, English, Deutsch, Español, Italiano, Nederlands, Polski, Português, Português (Brasil), Русский, Türkçe, 简体中文
- 🔐 **Sécurité v3** — mot de passe jamais stocké, écritures Firestore atomiques et validées

---

## Prérequis

- Home Assistant 2024.1 ou supérieur
- Compte TigerTag
- [HACS](https://hacs.xyz) installé

### Optionnel
- Intégration [ha-bambulab](https://github.com/greghesp/ha-bambulab) pour l'envoi vers l'AMS Bambu Lab

---

## Installation via HACS

### Méthode recommandée (HACS)

1. Ouvrez HACS dans Home Assistant
2. Cliquez sur le menu ⋮ → **Dépôts personnalisés**
3. Ajoutez l'URL : `https://github.com/Kenny3231/tigertag-home-assistant-third-party`
4. Catégorie : **Intégration**
5. Cliquez sur **TigerTag** → **Télécharger**
6. Redémarrez Home Assistant

### Installation manuelle

1. Copiez le dossier `custom_components/tigertag/` dans votre dossier `config/custom_components/`
2. Redémarrez Home Assistant

---

## Configuration

### 1. Ajouter l'intégration

**Paramètres → Appareils et services → Ajouter une intégration → TigerTag**

Choisissez votre mode d'authentification :

#### Mode Email / Mot de passe
Renseignez votre adresse e-mail et mot de passe TigerTag. Le mot de passe sert **uniquement** à obtenir
un jeton de session Firebase : il n'est **jamais enregistré** dans Home Assistant (depuis la v3).
Si la session expire, Home Assistant affiche une notification « Réauthentification requise ».

#### Mode Token
Collez le refresh token Firebase obtenu via l'application [TigerTag-Token 1.1.0.exe](https://github.com/Kenny3231/tigertag-home-assistant-third-party/releases) (source : [tools/tigertag-token](../tools/tigertag-token)) disponible sur GitHub. L'adresse e-mail est optionnelle dans ce mode.

### 2. Options

**Paramètres → Appareils et services → TigerTag → Configurer** :

| Option | Défaut | Description |
|--------|--------|-------------|
| Intervalle de rafraîchissement | 5 min | Utilisé seulement quand le direct est coupé : sinon, rien n'est relu. Minimum 5 min (recommandation TigerTag pour limiter la charge Firestore) |
| Seuil de stock faible | 250 g | Utilisé par le capteur statistiques et les cartes |
| Activer la partie sociale et gamification | désactivée | Quêtes, TigerSquad, XP, puces, soutien, trophées, amis, notifications (appareil « TigerTag Social ») |
| Afficher l'atelier 3D dans la barre latérale (bêta) | activée | Ajoute à la barre latérale une vue 3D de vos racks, bobines et imprimantes. Fonction en bêta : elle se désactive ici à tout moment. Pour l'afficher dans un dashboard, utilisez une carte « Page web » (`iframe`) avec l'URL `/tigertag_3d/index.html`. |

### 3. Ajouter les ressources Lovelace (mode YAML uniquement)

Les fichiers sont servis directement par l'intégration. En **mode YAML**, ajoutez dans `configuration.yaml` :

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

En **mode UI**, la ressource est enregistrée automatiquement.

### 4. Ajouter les cartes au dashboard

| Carte | Contenu |
|-------|---------|
| `custom:tigertag-card` | Inventaire : grille, tableau, racks et AMS |
| `custom:tigertag-nfc-card` | Bobine scannée par NFC |
| `custom:tigertag-quests-card` | Quêtes du jour (option sociale) |
| `custom:tigertag-trophies-card` | Album des trophées (option sociale) |
| `custom:tigertag-social-card` | Profil, amis, demandes, notifications (option sociale) |
| `custom:tigertag-squad-card` | Badge TigerSquad (option sociale) |
| `custom:tigertag-stock-card` | Achats et stock : valeur du stock, bobines à racheter, panier, listes, TigerScale |

```yaml
type: custom:tigertag-card
grid_options:
  columns: 48
  rows: auto
```

---

<!-- Partie mobile masquée pour le moment
## Application mobile TigerHome NFC (Android)

L'app Flutter TigerHome NFC (≥ 1.6.0) est maintenue dans un dépôt local privé.

1. Installez l'APK TigerHome NFC 1.6.0 sur le téléphone.
2. Dans Home Assistant, ouvrez la carte TigerTag → bouton **QR** (ou le panneau *TigerHome NFC*), donnez un nom au téléphone → **Générer le QR d'appairage**.
3. Dans l'app : **Configuration → Scanner QR** (ou code manuel). C'est tout.

Ensuite : posez le téléphone sur une bobine → la fiche s'ouvre (poids, emplacement, températures, TD HueForge,
contenu de la puce décodé hors-ligne) et, si l'option est active, la carte TigerTag de Home Assistant affiche la même bobine.

### Modèle de sécurité

| Avant (v1/v2) | Maintenant (v3) |
|---------------|-----------------|
| Token HA *longue durée* (accès **administrateur complet** à la maison) saisi dans la carte, stocké dans le `localStorage` du navigateur et mis **en clair dans le QR** | Le QR contient un **code à usage unique valable 10 min** ; l'app l'échange contre un **jeton d'appareil** |
| Token stocké en clair dans les préférences Android | Jeton dans le **Keystore Android** (EncryptedSharedPreferences), sauvegardes Android désactivées |
| Le token ouvrait toute l'API Home Assistant | Le jeton n'ouvre **que** `/api/tigertag/mobile/*` : inventaire, scan, poids — rien d'autre |
| Aucune révocation | Liste des appareils + **révocation** dans la carte / le panneau |
| Lib QR chargée depuis un CDN externe | Lib QR embarquée, servie par Home Assistant |
| — | Home Assistant ne stocke que le **SHA-256** du jeton ; anti-bruteforce (429) + bannissement IP natif HA |
| — | L'app refuse d'envoyer le jeton en **HTTP hors du réseau local** (HTTPS obligatoire à distance) |

API exposée (authentification `Authorization: Bearer ttm1.<id>.<secret>`) :

| Méthode | Chemin | Rôle |
|---------|--------|------|
| POST | `/api/tigertag/mobile/pair` | échange du code d'appairage (sans jeton) |
| GET / DELETE | `/api/tigertag/mobile/device` | état / désappairage par l'app |
| GET | `/api/tigertag/mobile/inventory` | liste des bobines (twins dédupliqués) |
| GET | `/api/tigertag/mobile/spool/{uid}` | fiche d'une bobine |
| POST | `/api/tigertag/mobile/scan` | scan NFC (ouvre la fiche dans HA, résout les libellés de la puce) |
| POST | `/api/tigertag/mobile/weight` | mise à jour du poids (twin inclus) |
| GET | `/api/tigertag/mobile/states[/{entity_id}]` | équivalent filtré de `/api/states` : **uniquement** `sensor.tigertag_*` et slots AMS Bambu |
| POST | `/api/tigertag/mobile/services/{service}` | services TigerTag uniquement (poids, tare, rack, AMS, scan, refresh) |
| POST | `/api/tigertag/mobile/bambu_profiles` | profils filament Bambu pour une bobine + un slot AMS |

---

-->

## Entités créées

Pour chaque bobine TigerTag :

| Entité | Type | Description |
|--------|------|-------------|
| `sensor.tigertag_{uid}` | Sensor | Poids disponible + tous les attributs |
| `number.tigertag_{uid}` | Number | Poids modifiable |

### Sensor global

| Entité | Description |
|--------|-------------|
| `sensor.tigertag_statistiques` | Statistiques globales + données des racks |
| `sensor.tigertag_a_racheter`, `_valeur_stock` | Réapprovisionnement et valeur du stock |
| `sensor.tigertag_listes`, `_panier`, `_favoris`, `_balances` | Listes, panier, favoris, TigerScale (non lu pour le moment) |
| `sensor.tigertag_quetes`, `_tigersquad`, `_xp`, `_puces`, `_puces_certifiees`, `_soutien`, `_trophees`, `_amis`, `_demandes_ami`, `_notifications` | Option sociale |

Événements pour vos automatisations (option sociale) : `tigertag_new_trophy`, `tigertag_friend_request`.

### Attributs du sensor bobine

| Attribut | Description |
|----------|-------------|
| `uid` | Identifiant unique de la puce RFID |
| `brand` | Marque |
| `material` | Matériau (PLA, PETG, ABS…) |
| `color_name` | Nom de la couleur |
| `color_hex` | Couleur en hexadécimal (#rrggbb) |
| `img_url` | URL de l'image produit (TigerTag+) |
| `nozzle_temp_min/max` | Températures de buse recommandées |
| `bed_temp_min/max` | Températures plateau recommandées |
| `dry_temp` | Température de séchage |
| `dry_time_hours` | Durée de séchage |
| `ams_location` | Emplacement AMS Bambu Lab (ex: `sensor.p2s_ams_1_emplacement_1`) |
| `rack_id` | Identifiant Firestore du rack |
| `rack_level` | Niveau dans le rack (index 0-based, affiché A/B/C dans la carte) |
| `rack_position` | Position dans le niveau (index 0-based, affiché 1/2/3 dans la carte) |
| `has_twin` | `true` si la bobine a 2 puces RFID |
| `twin_uid` | UID de la puce jumelle |
| `is_plus` | `true` si TigerTag+ / TigerData+ |
| `tier` | `TigerTag`, `TigerTag+`, `TigerTag Init`, `TigerData`, `TigerData+` (terminologie officielle) |
| `td` | Transmission Distance HueForge |
| `message` / `emoji` | Message libre de la puce |
| `low_stock` | `true` sous le seuil configuré |
| `container_weight` | Tare officielle (g) |
| `link_msds/tds/rohs/reach` | Liens vers les fiches techniques |

### Attributs du sensor statistiques

| Attribut | Description |
|----------|-------------|
| `count_unique` | Nombre de bobines uniques |
| `total_weight_kg` | Poids total du stock (kg) |
| `count_low_stock` | Bobines sous le seuil de stock faible (option, 250 g par défaut) |
| `low_stock_uids` | Liste des UID en stock faible (pratique pour les automatisations) |
| `count_digital` | Bobines TigerData (sans puce) |
| `racks` | Grille complète des racks avec position de chaque bobine |
| `ui_settings` | Préférences partagées de la vue Racks |
| `live` | `true` quand les changements TigerTag arrivent en direct |

---

## Services disponibles

### `tigertag.update_spool_weight`
Met à jour le poids d'une bobine. Gère automatiquement les Twin Tags.

```yaml
service: tigertag.update_spool_weight
data:
  uid: "1D01FDF60D1080"
  weight: 750
  container_weight: 0  # tare déjà soustraite par la carte
```

### `tigertag.set_spool_rack`
Assigne une bobine à un rack, un niveau et une position. Propagé automatiquement au Twin Tag. Libère l'occupant précédent du slot si conflit.

```yaml
service: tigertag.set_spool_rack
data:
  uid: "1D01FDF60D1080"
  rack_id: "s532byruI7MAwacTHus0"
  level: 0      # 0 = niveau A
  position: 2   # 0-based
```

Pour retirer une bobine du rack :
```yaml
service: tigertag.set_spool_rack
data:
  uid: "1D01FDF60D1080"
  rack_id: null
```

### `tigertag.set_bambu_ams_filament`
Envoie la configuration filament vers un emplacement AMS Bambu Lab. Retire automatiquement la bobine de son rack. Si l'emplacement est vide, les réglages partent dès que l'imprimante détecte la bobine.

```yaml
service: tigertag.set_bambu_ams_filament
data:
  uid: "1D01FDF60D1080"
  tray_entity_id: "sensor.p2s_ams_1_emplacement_1"
```

### `tigertag.set_printer_slot`
Charge une bobine dans un emplacement de n'importe quelle imprimante déclarée dans Tiger Studio (toutes marques). Retire automatiquement la bobine de son rack ; la bobine remplacée retourne à sa place de rack si elle est libre. Les identifiants sont dans l'attribut `studio_printers` de `sensor.tigertag_statistiques`.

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
Définit une tare personnalisée (masterspool non officiel).

```yaml
service: tigertag.set_spool_tare
data:
  uid: "1D01FDF60D1080"
  tare: 180
```

### `tigertag.set_spool_container`
Change le support (Masterspool) d'une bobine ; la tare suit. Champs : `uid`, `container_id` (liste dans l'attribut `containers` de `sensor.tigertag_statistiques`).

### `tigertag.toggle_rack_slot_lock`
Bloque ou débloque un emplacement. Champs : `rack_id`, `level` (0 = A), `position` (0 = 1), `depth` (facultatif, 0 = devant).

### `tigertag.fetch_bambu_profiles`
Récupère les profils filament proposés par l'imprimante Bambu Lab pour une bobine. Champs : `device_id`, `uid`.

### `tigertag.import_bambu_profiles`
Importe les filaments personnalisés de Bambu Studio (utilisé par la carte) et remplace ceux importés auparavant. Champ : `profiles` (contenu des fichiers `.json` du dossier `user` de Bambu Studio).

### `tigertag.save_ui_settings`
Enregistre les préférences de la vue Racks (utilisé par la carte). Champs facultatifs : `rack_layout`, `env_sensors`, `rack_prefs`, `rack_style` (`gauge` ou `photo`).

### `tigertag.refresh`
Force un rafraîchissement immédiat de l'inventaire.

```yaml
service: tigertag.refresh
```

### `tigertag.nfc_scan`
Ouvre la fiche d'une bobine dans les cartes TigerTag (événement `tigertag_nfc_scan`). Pratique avec une
étiquette NFC lue par l'app compagnon Home Assistant.

```yaml
service: tigertag.nfc_scan
data:
  uid: "1D01FDF60D1080"
```

> Depuis la v3, tous les services **échouent explicitement** (UID inconnu, slot verrouillé, rack hors limites,
> écriture Firestore refusée…) au lieu d'ignorer l'erreur : la carte affiche un message.

---

## Règles métier importantes

- **Rack ↔ AMS exclusifs** : assigner un rack efface l'emplacement AMS, et vice versa
- **Un seul occupant par slot** : assigner une bobine à un slot occupé éjecte automatiquement l'occupant
- **Firebase prioritaire** : en cas de désynchronisation, les données Firestore ont toujours raison au prochain refresh
- **Twin Tag** : toutes les opérations rack et poids sont propagées aux deux UIDs dans **un seul commit Firestore atomique**
- **Slots verrouillés** : les `lockedSlots` définis dans Tiger Studio Manager sont respectés
- **Jamais de création** : une écriture vers une bobine inexistante est refusée (`currentDocument.exists`)

---

## Exemples d'automatisations

### Alerte stock faible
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

## Carte Lovelace — tigertag-card

La carte est automatiquement disponible après installation.

### Fonctionnalités de la carte
- Trois vues : grille (image produit ou SVG coloré), tableau (lieu, couleur, date de mise à jour) et racks
- Filtre par couleur, badges Refill / TD / Favoris, ouverture automatique après un scan NFC
- Détail d'une bobine en panneau latéral ou fenêtre centrée, avec boutons de poids rapides
- Recherche par marque, matériau, couleur, UID
- Filtres par rack, AMS, stock faible
- Panneau latéral avec détail complet, modification du poids, gestion emplacement
- Sélection rack avec indicateurs 🟢 libre / 🔴 occupé par niveau (A/B/C) et position (1/2/3…)
- Détection automatique des imprimantes Bambu Lab et leurs trays AMS
- Déduplication automatique des Twin Tags
- Mise à jour différentielle de l'affichage (pas de clignotement au survol)

### Vue Racks
- Modes **🎨 Jauge** ou **🖼️ Photos**, racks en escalier 3D, AMS / EXT. des imprimantes Bambu Lab (déposer une bobine ouvre le choix du profil filament)
- Menu **⚙️ Options** : style, position de la zone « Non rangées » (haut, bas, gauche, droite), statistiques affichées, racks masqués, blocage d'emplacements
- **Gestion des racks** : déplacement avec aimantation, replacement automatique sans chevauchement, couleur par rack et imprimante
- **Sondes & Seuils** : température et humidité par rack, rangée, profondeur, imprimante ou AMS, seuils Attention / Alerte et effets visuels
- Ces réglages sont enregistrés dans Home Assistant et partagés entre navigateurs ; ceux d'un navigateur sont repris automatiquement si Home Assistant n'en a pas encore

### Configuration YAML
```yaml
type: custom:tigertag-card
title: Mon stock de filaments
default_view: racks     # grid (défaut), table ou racks
panel_mode: drawer      # drawer (panneau latéral) ou modal (fenêtre centrée)
nfc_selection: true     # ouvre la fiche après un scan NFC
default_tab: info       # info, weight ou location
tabs:
  info: true
  weight: true
  location: true
```

---

## Débogage

Activez les logs détaillés dans `configuration.yaml` :

```yaml
logger:
  default: warning
  logs:
    custom_components.tigertag: debug
```

---

## Contributions

Les contributions sont les bienvenues ! N'hésitez pas à ouvrir une issue ou une pull request.

### Structure du projet

```
custom_components/tigertag/
├── __init__.py          # Setup, migration v3, fichiers front
├── api.py               # Client Firebase REST (auth, Firestore paginé, commits atomiques)
├── services.py          # Services HA (validation, erreurs explicites)
├── diagnostics.py       # Diagnostics (données sensibles masquées)
├── bambu.py             # Traduction TigerTag → protocole AMS Bambu Lab
├── config_flow.py       # Interface de configuration HA (email/password ou token)
├── const.py             # Constantes
├── live.py             # Écoute Firestore en direct
├── coordinator.py       # DataUpdateCoordinator
├── helpers.py           # Fonctions partagées
├── number.py            # Entités poids modifiables
├── sensor.py            # Entités sensors + statistiques
├── storage.py           # Persistance locale (emplacements AMS, profils, références)
├── tigertag-card.js     # Carte Lovelace custom
├── tigertag-nfc-card.js # Carte « scanner NFC »
├── services.yaml        # Déclaration des services
├── manifest.json        # Manifeste HACS
└── translations/        # Traductions FR/EN/DE/ES/IT/NL/PL/PT/PT-BR/RU/TR/ZH-Hans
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
pytest            # migration, config flow, services, sécurité
```

---

## Licence

Ce projet est sous licence **MIT**. Voir [LICENSE](../LICENSE).

---

## Clause de non-responsabilité

Ce projet est **indépendant et non affilié** à TigerTag Project. Les marques TigerTag, TigerTag+ et TigerTag Studio sont la propriété de leurs détenteurs respectifs. L'utilisation de cette intégration se fait aux risques et périls de l'utilisateur. L'auteur décline toute responsabilité en cas de perte de données ou de dysfonctionnement.

Cette intégration utilise l'API publique de TigerTag. Son fonctionnement peut être affecté par des changements de l'API sans préavis.

---

## Remerciements

- [TigerTag Project](https://tigertag.io) pour leur système de gestion de filaments
- [greghesp/ha-bambulab](https://github.com/greghesp/ha-bambulab) pour l'intégration Bambu Lab
- La communauté Home Assistant

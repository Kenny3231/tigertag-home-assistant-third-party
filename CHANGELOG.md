# Changelog

Toutes les modifications notables de ce projet sont documentées dans ce fichier.

Le format est basé sur [Keep a Changelog](https://keepachangelog.com/fr/1.0.0/),
et ce projet suit le [Semantic Versioning](https://semver.org/lang/fr/).

---

## [3.9.7] — 2026-12-30

> **Après la mise à jour :** redémarrez Home Assistant.

### Réactivité
- Toutes les données TigerTag arrivent maintenant en direct : aux bobines, racks et imprimantes s'ajoutent les produits, listes, supports, valeur du stock, trophées, amis, demandes d'ami, notifications, quêtes, XP et TigerSquad.
- Redémarrage de Home Assistant : l'inventaire s'affiche aussitôt depuis une copie locale (`/config/.storage/tigertag_snapshot.json`), puis seuls les changements sont demandés. Tout est relu une fois après une mise à jour de l'intégration, un changement de compte ou de l'option sociale.

### Beaucoup moins de lectures
- Tant que le direct est établi, TigerTag n'est plus relu toutes les 5 minutes. La lecture périodique ne sert plus qu'en cas de coupure, et le bouton « Actualiser » relit l'inventaire à la demande.
- À la reconnexion (environ toutes les heures, à l'expiration du jeton Firebase), seuls les changements sont retransmis au lieu de tout l'inventaire.
- Photos et pseudos des amis : relus une fois par jour, ou à l'ajout d'un ami.

### Fiabilité et sécurité
- Une bobine supprimée pendant une coupure est repérée à la reconnexion : un écart déclenche une seule relecture complète.
- L'écoute se ferme et se rouvre avant l'expiration du jeton de connexion, au lieu de risquer une coupure en cours de route.
- E-mail, nom réel, clés d'accès et secrets des imprimantes sont écartés dès la réception. La copie locale ne contient ni mot de passe ni jeton de connexion, et n'est jamais reprise pour un autre compte.

### À savoir
- Balances TigerScale : elles ne sont plus lues pour le moment ; `sensor.tigertag_balances` est indisponible. Le poids pesé arrive toujours avec la bobine.

---

## [3.9.6] — 2026-12-29

> **Après la mise à jour :** redémarrez Home Assistant, puis rechargez la page (Ctrl+F5) pour charger les nouvelles cartes.

### Corrections
- Vue Racks : une imprimante Bambu Lab injoignable reste affichée, avec la mention « Hors ligne », au lieu de disparaître. Charger une bobine dessus est refusé avec un message, dans la carte comme avec `tigertag.set_bambu_ams_filament`.
- `tigertag.set_printer_slot` sur une Bambu Lab : la bobine remplacée n'apparaît plus à la fois dans l'AMS et dans son rack.
- Le capteur Statistiques se met à jour même si Tiger Studio envoie un numéro d'unité illisible.
- Carte « Achats & Stock » : les photos et les couleurs des bobines se mettent à jour dès qu'elles changent.
- Carte principale : plus d'erreur non gérée dans le navigateur quand Home Assistant refuse l'écoute des scans NFC à un compte non administrateur.

---

## [3.9.5] — 2026-12-29

> **Après la mise à jour :** redémarrez Home Assistant, puis rechargez la page (Ctrl+F5) pour charger les nouvelles cartes.

### Ajouts
- Nouvelle carte `custom:tigertag-stock-card` « Achats & Stock » : valeur du stock, bobines à racheter, panier, listes et balances TigerScale (batterie, version du firmware). Trois affichages dans l'éditeur visuel (« Vue par onglets », « Tout afficher », « Compact (KPIs uniquement) ») et fond coloré en option.
- Nouveau service `tigertag.set_printer_slot` : charge une bobine dans n'importe quelle imprimante déclarée dans Tiger Studio, toutes marques. La bobine quitte son rack, et la bobine remplacée retourne à sa place si elle est libre.
- Nouvel attribut `studio_printers` sur `sensor.tigertag_statistiques` : imprimantes Tiger Studio, unités et bobines chargées. Il n'est pas enregistré dans l'historique.

---

## [3.9.4] — 2026-12-29

> **Après la mise à jour :** redémarrez Home Assistant, puis rechargez la page (Ctrl+F5) pour charger les nouvelles cartes.

### Ajouts
- Alerte « bobine incohérente » : quand l'imprimante voit une autre matière ou une autre couleur que la bobine TigerTag placée dans l'emplacement, la carte principale l'affiche (bandeau et ⚠ sur l'emplacement). Nouvel attribut `slot_mismatch` sur le capteur de la bobine.
- L'alerte propose les bobines en stock de la matière vue par l'imprimante : la bonne couleur d'abord, puis les autres. Rien n'est proposé s'il n'y en a pas.
- Vue Racks : le fond de chaque rack prend la couleur choisie dans Tiger Studio. Elle remplace la couleur réglée dans la carte, qui ne sert plus que pour les racks sans couleur Studio et les imprimantes.
- Vue Racks : numéros de colonne aussi sur les racks profonds.

### Modifications
- Un tiret sépare la rangée et la colonne dans le nom d'un emplacement : `A-18` au lieu de `A18`. L'attribut `rack_slot` change aussi : adaptez vos automatisations si elles le comparent.
- Mêmes mots que Tiger Studio : « Rangée », « Colonne » et « Profondeur » remplacent « Étage / Niveau », « Position » et « Rang ».

### Corrections
- Alerte « bobine incohérente » : elle s'affiche aussi quand l'imprimante change de filament, ou refuse la bobine, dans les 30 secondes qui suivent l'assignation.
- Le navigateur ne garde plus d'anciens fichiers après un nouveau téléchargement de la même version.
- Une bobine remplacée dans l'imprimante retourne à sa place de rack, si elle est libre et non bloquée, au lieu de finir « non rangée ».
- Le premier chargement n'échoue plus quand les imprimantes ne peuvent pas être lues.
- Racks profonds : le fond est décalé vers la droite, comme dans Tiger Studio, et les cases vides ne se mélangent plus.
- Un nom de rangée long ne déborde plus sur la première case.

---

## [3.9.3] — 2026-12-23

> **Après la mise à jour :** redémarrez Home Assistant, puis rechargez la page (Ctrl+F5) pour charger les nouvelles cartes.

### Corrections
- Bobine placée dans un AMS ou un rack : si TigerTag refuse l'écriture, la carte affiche l'erreur et rien ne change. L'assignation ne disparaît plus sans message, et la bobine ne reste plus notée aux deux endroits.
- Bobine déplacée vers une imprimante absente de Tiger Studio : elle ne revient plus à son ancien emplacement.

---

## [3.9.2] — 2026-12-23

> **Après la mise à jour :** redémarrez Home Assistant, puis rechargez la page (Ctrl+F5) pour charger les nouvelles cartes.

### Ajouts
- Mise à jour en direct : une bobine, un rack ou un emplacement d'imprimante modifié dans Tiger Studio ou l'app mobile apparaît presque aussitôt dans Home Assistant. Seuls les éléments modifiés sont reçus. La lecture périodique reste active et prend le relais en cas de coupure ; l'attribut `live` de `sensor.tigertag_statistiques` indique si le direct est établi.
- Profils filament personnalisés : import des filaments Bambu Studio depuis la carte principale (service `tigertag.import_bambu_profiles`). Un profil n'est proposé que sur ses imprimantes compatibles.
- Le dernier profil utilisé est mémorisé par bobine et par imprimante.
- Vue Racks : la place quittée par une bobine chargée dans une imprimante reste visible en fantôme, comme dans Tiger Studio.
- Fiche bobine : bouton « Renvoyer le profil » quand la bobine est déjà dans l'emplacement, et remise à sa place d'origine depuis l'onglet « Retirer ».

### Modifications
- Imprimantes HA et Tiger Studio reliées par numéro de série, plus par leur nom ; les cartes affichent les noms de Tiger Studio (« Garage P2S · AMS 1 · A1 »).
- Assigner une bobine à un emplacement AMS vide est accepté : les réglages partent dès que l'imprimante voit la bobine (attente perdue si HA redémarre).
- Fiche bobine : les emplacements de l'imprimante s'affichent comme dans la vue Racks (photo, couleur, matière). Le bouton « Retirer de l'AMS », en double, est supprimé de la carte principale.

### Corrections
- Assigner à l'AMS une bobine rangée dans un rack n'efface plus aussitôt l'assignation.
- Le capteur « Emplacement actif » n'est plus confondu avec l'emplacement 1 de l'AMS 1.
- Un filament sans puce connu de l'imprimante n'apparaît plus comme « Vide » dans la fiche bobine.
- Les codes de profil internes (`GFSL99_01`…), tronqués par l'imprimante, ne sont plus proposés ; ceux déjà enregistrés sont convertis.
- Vue Racks : les emplacements AMS se mettent à jour, le glisser-déposer n'est plus interrompu et les photos ne sont plus rechargées à chaque changement.
- Une action faite pendant une lecture de TigerTag n'est plus annulée à l'écran jusqu'à la lecture suivante.

---

## [3.9.1] — 2026-12-22

### Corrections
- Fiche bobine : le choix du profil filament Bambu réapparaît dans l'onglet AMS/Imprimante, même si la bobine est rangée dans un rack.

---

## [3.9.0] — 2026-12-22

### Traductions
- Écrans de configuration et d'options disponibles en italien, polonais, portugais (Brésil et Portugal), chinois simplifié, russe et turc.
- Les 7 cartes Lovelace suivent la langue de Home Assistant (12 langues, anglais par défaut).
- Noms et descriptions des services traduits.
- README traduit (dossier `readme/`) et site web disponible dans les 12 langues avec un sélecteur.
- L'application mobile est nommée partout « TigerHome NFC ».

### Corrections
- Carte NFC : le bouton « Assigner » ne provoque plus d'erreur JavaScript.

### Divers
- Les noms des capteurs restent en français (leurs identifiants sont utilisés par les cartes).

---

## [3.8.0] — 2026-12-22

> **Après la mise à jour :** redémarrez Home Assistant, puis rechargez la page (Ctrl+F5) pour charger les nouvelles cartes.

### Synchronisation multi-navigateurs (Home Assistant)
- Les préférences de la vue Racks (positions, couleurs, éléments masqués, sondes & seuils, position de « Non rangées », statistiques affichées et mode Jauge / Photos) sont désormais sauvegardées côté Home Assistant (`/config/.storage/tigertag_ui_settings.json` via le service `tigertag.save_ui_settings`) et partagées en temps réel sur tous tes navigateurs et appareils.
- Migration automatique au premier chargement : tes réglages déjà présents dans le navigateur sont envoyés vers Home Assistant sans rien perdre.

---

## [3.7.1] — 2026-12-22

### Vue Racks
- Bouton « Déplacer les racks » renommé en « Gestion des racks » (et « Verrouiller la gestion »).
- Fenêtre **Sondes & Seuils** réorganisée en 2 colonnes : Température à gauche (sonde, Attention °C, Alerte °C) et Humidité à droite (sonde, Attention %, Alerte %).

---

## [3.7.0] — 2026-12-22

> **Après la mise à jour :** redémarrez Home Assistant, puis rechargez la page (Ctrl+F5) pour charger les nouvelles cartes.

### Vue Racks
- Menu `⚙️ Options` à droite de la barre des filtres : style Jauge / Photos, position des « Non rangées », statistiques, affichage, blocage et déplacement des racks.
- Zone « Non rangées » en haut, en bas, à gauche ou à droite (mémorisé dans le navigateur).
- Les 6 cartes de statistiques s'affichent ou se masquent ensemble ou une par une, avec la même largeur (122 px) ; la ligne disparaît si aucune n'est active.
- Les racks et imprimantes se replacent selon la largeur disponible sans se chevaucher, s'aimantent à 12 px au déplacement, et leurs boutons d'édition flottent au-dessus du cadre (largeur constante).

### Changement de comportement
- Le bouton QR code (appairage de l'app mobile) est désormais masqué par défaut. Pour le retrouver : éditeur de la carte, ou `show_qr: true`.

---

## [3.6.2] — 2026-12-21

### Vue Racks / AMS
- Déposer une bobine sur un AMS ou EXT. ouvre le choix du profil filament Bambu.
- Les emplacements AMS / EXT. ont la taille des emplacements de rack, répartis régulièrement, avec la photo et la jauge de la bobine TigerTag.
- Infobulle et emplacements occupés aux couleurs du thème Home Assistant ; suppression de l'infobulle native en double.

### Corrigé
- Erreurs JavaScript dans l'affichage des emplacements AMS et à l'ouverture de la fenêtre de profil.

---

## [3.6.1] — 2026-12-21

### Corrigé
- Vue Tableau : la colonne « MÀJ » affichait « NaNj » au lieu de l'ancienneté.

---

## [3.6.0] — 2026-12-21

> **Après la mise à jour :** redémarrez Home Assistant, puis rechargez la page (Ctrl+F5) pour charger les nouvelles cartes.

### Cartes
- **Vue `Racks`** (affichée par défaut) : modes `🎨 Jauge` ou `🖼️ Photos`, étages en escalier 3D, imprimantes Bambu Lab AMS / EXT., glisser-déposer, disposition des racks verrouillable, infobulle avec photo et jauge. Chaque rack et imprimante peut être masqué, et reçoit sa couleur (12 couleurs ou sélecteur libre).
- **Sondes température / humidité** par rack, étage, rang, imprimante et AMS (fenêtre « Configurer Rack / Imprimante »), avec trois effets d'alerte animés. Le seuil « Alerte » reste au-dessus du seuil « Attention ». Ces animations restent actives même si le système demande de réduire les animations.
- **Vue Tableau** refondue façon Tiger Studio Manager, avec lieu, couleur et date de mise à jour.
- **Détail d'une bobine** plus compact (onglets, boutons de poids rapides, tare repliable), en panneau latéral ou en fenêtre centrée.
- **Filtre par couleur** (spectre linéaire et barre Blanc / Gris / Noir), badges Studio (Refill, TD, Favoris), ouverture automatique après un scan NFC.
- Coins arrondis à 14 px, taille réglable en vue « Sections », personnalisation complète de la carte TigerSquad.

### Capteurs et services
- `sensor.tigertag_statistiques` : nombre de bobines twin et simples, répartition du poids, capacité et pourcentage de remplissage.
- Service `tigertag.toggle_rack_slot_lock` : bloquer ou débloquer un emplacement de rack, synchronisé avec Tiger Studio.

### Corrigé
- Vue Racks : rafraîchissement immédiat après un déplacement ou un blocage, filtres sur les zones non rangées et AMS, plus de saut de défilement, alignement des étages.
- Retrait de l'attribut `via_device`, déprécié par HA 2026.
- `tools/tigertag-token` : la connexion échouait (configuration Firebase bloquée par CORS) ; elle passe désormais par le serveur local de l'outil. L'exécutable `TigerTag-Token 1.1.0.exe` n'a pas été reconstruit.

---

## [3.5.0] — 2026-12-21

### Optimisé
- **Deux appareils Home Assistant distincts** : **TigerTag Studio** (bobines, stock, rack, balances) et **TigerTag Social** (créé uniquement si l'option sociale est activée et nettoyé automatiquement si désactivée).
- **Catégorie Diagnostic** (`EntityCategory.DIAGNOSTIC`) sur les compteurs techniques (`balances`, `puces`, `puces_certifiees`, `soutien`) pour alléger la liste des capteurs principaux.
- **Noms de bobines distinctifs** : les puces RFID hex utilisent désormais les 6 premiers caractères de l'UID (au lieu des 5 derniers souvent identiques comme `D1080`), permettant de distinguer visuellement chaque tag jumeau sans casser les `entity_id` ni l'app mobile TigerHome NFC.

### Corrigé & Sécurité Firebase
- **Compatibilité schéma Firebase** : prise en charge du champ `twin_uid` (en plus de `twin_tag_uid`) et `capacity` (en plus de `measure_gr`/`measure`), conformément à la doc officielle TigerTag Firebase.
- **Réalignement twin sur le poids** : si un tag jumeau a un `last_update` plus récent (ex. balance externe), son poids est propagé à son jumeau.
- **API mobile** : `set_spool_container` autorisé dans `MOBILE_SERVICES` et `sensor.tigertag_quetes` exclu de l'exposition mobile.
- **`tools/tigertag-token/index.html`** : suppression de la clé Firebase en dur — configuration chargée dynamiquement depuis `https://tigertag-cdn.web.app/__/firebase/init.json`.
- Plus d'appel à `async_get_device` (déprécié par HA 2026) lors du nettoyage du sous-appareil Social.

---

## [3.4.0] — 2026-12-21

### Ajouté
- Capteurs de compte utilitaires (toujours actifs) : listes, panier, favoris, balances TigerScale.
- **Option « Activer la partie sociale et gamification »** (désactivée par défaut dans les options de l'intégration) : active les capteurs Quêtes, TigerSquad, XP, puces, puces certifiées, soutien, trophées, amis, demandes d'ami et notifications, ainsi que les événements `tigertag_new_trophy` et `tigertag_friend_request`.
- Avatars publics (`userProfiles/{uid}`) et badges TigerSquad officiels (MIT, embarqués sous `/tigertag_static/tigersquad/`) affichés dans les cartes `custom:tigertag-social-card` et `custom:tigertag-quests-card`.
- Cartes avec éditeur visuel intégré : `custom:tigertag-squad-card` (badge officiel TigerSquad avec ou sans XP, 3 styles), `custom:tigertag-trophies-card` (album avec filtres obtenus / manquants et barre de progression), `custom:tigertag-social-card` (profil, amis avec avatars, demandes et notifications) et `custom:tigertag-quests-card`.

### Amélioré / Corrigé
- **Charge Firestore réduite & parallélisée** : requêtes `asyncio.gather`, données lentes (`products`, `stats`, `containerOverrides`, `account`, `daily_quest`, `squad`) cadencées à 15 min, marques d'imprimantes refusées en `403` ignorées ensuite.
- **Performance capteurs** : `summaries()` calculé une seule fois par cycle dans le coordinator (au lieu de ×13 dans chaque capteur de compte) ; cache des `trophyEvents`.
- **Authentification** : rafraîchissement automatique du token + nouvel essai sur HTTP `401` (distinction `401` vs `403`).
- Attributs volumineux exclus du recorder (`_unrecorded_attributes`) et `state_class` ajoutés.

---

## [3.3.0] — 2026-12-21

### Ajouté
- Les supports mis en favoris dans Studio sont proposés en premier (★).
- `sensor.tigertag_quetes` et la carte `custom:tigertag-quests-card` : quêtes du jour, série, niveau TigerSquad (lecture seule).

---

## [3.2.0] — 2026-12-21

### Ajouté
- Choix du support (Masterspool) dans les cartes et service `set_spool_container` : la tare suit, avec vos corrections de poids faites dans Studio.

### Corrigé
- Les ressources des cartes sont enregistrées avec `?v=<version>` : plus d'ancienne carte en cache après une mise à jour.

---

## [3.1.0] — 2026-12-21

Alignement avec Tiger Studio Manager 2.66.

### Corrigé
- Les slots verrouillés au format `étage:position:profondeur` étaient ignorés.
- Racks à plusieurs rangs : ranger une bobine libérait toute la colonne et plaçait la bobine devant.

### Ajouté
- `set_spool_rack` accepte `depth` (0 = devant) ; les cartes proposent le rang et affichent les noms de rangées / colonnes.
- Attributs `rack_slot`, `rack_depth`, `loaded_in` (bobine chargée dans une imprimante, lecture seule).
- `sensor.tigertag_a_racheter` (stocks minimum de Studio) et `sensor.tigertag_valeur_stock` (valeur HT calculée par TigerTag).

---

## [3.0.0] — 2026-09-26

> ⚠️ **Changement de sécurité** : à la mise à jour, l'entrée TigerTag est migrée et **le mot de passe
> est supprimé** de Home Assistant. Seul le refresh token est conservé. Les téléphones appairés avec
> l'ancienne app (token HA longue durée) doivent être ré-appairés avec l'app v2 — puis **supprimez
> l'ancien token longue durée** dans votre profil HA (Sécurité → Jetons d'accès longue durée).

### Sécurité
- **Mot de passe jamais stocké** : il ne sert qu'à obtenir un refresh token ; migration v2→v3 qui le retire des entrées existantes.
- **Réauthentification** HA native (`ConfigEntryAuthFailed`) quand la session TigerTag expire.
- **API mobile à portée limitée** (`mobile_api.py`) : appairage par code à usage unique (10 min), jetons d'appareil
  (`ttm1.<id>.<secret>`) dont seul le SHA-256 est stocké, comparaison en temps constant, révocation, limitation
  des échecs par IP (429) + bannissement IP natif HA. Le jeton n'ouvre aucune autre API Home Assistant.
- **Carte** : suppression du token HA dans `localStorage` et dans le QR ; plus aucun script chargé depuis un CDN
  (générateur QR embarqué dans `www/qrcode.mjs`, servi par HA).
- **Firestore** : validation stricte des UID / rack_id (anti injection de chemin), écritures atomiques
  (`documents:commit`) avec `currentDocument.exists` (une écriture ne peut plus créer de document).
- Liens et images limités à `http(s)` ; températures échappées dans la carte ; diagnostics masqués.

### Alignement avec l'écosystème officiel TigerTag
- Lectures paginées bornées (`pageSize` 200 inventaire / 50 racks) — exigence des futures Security Rules.
- `updated_at` horodaté par le serveur à chaque écriture, `last_update` en ms.
- Lecture rack : objet `rack.*` prioritaire, repli sur les anciens champs plats si `rack` est absent.
- `lockedSlots` des racks respectés ; étage / position hors du rack refusés.
- Nouveaux attributs : `tier` (TigerTag / TigerTag+ / TigerTag Init / TigerData / TigerData+), `td`, `message`,
  `emoji`, `id_product`, `link_tips`, `low_stock` ; statistiques `low_stock_uids`, `count_digital`.

### Ajouté
- Options : intervalle de rafraîchissement (≥ 5 min) et seuil de stock faible.
- Service `tigertag.nfc_scan` documenté ; diagnostics HA.
- Carte : fenêtre d'appairage (QR, compte à rebours, code copiable, liste des téléphones, révocation),
  toasts d'erreur, transitions (cascade, panneau glissant, overlay flouté, onglets animés),
  accessibilité clavier (Échap, Entrée, focus visible), `prefers-reduced-motion`.
- Panneau `tigertag-qr-panel` réécrit (servi par l'intégration — il renvoyait 404).
- API mobile compatible avec l'app **TigerHome NFC 1.6.0** (états et services restreints, profils Bambu) ; attribut `rack_name`.
- 27 tests (pytest-homeassistant-custom-component) + tests Flutter.

### Corrigé
- Bobine vide (0 g) affichée à sa capacité pleine (`0 or measure_gr`).
- Éjection de l'occupant d'un slot (régression `level`/`position` vs `spool_level`/`spool_position`).
- Le capteur `sensor.tigertag_statistiques` était supprimé du registre à chaque démarrage.
- `async_timeout` absent de Home Assistant 2026 (remplacé par `asyncio.timeout`).
- Erreurs d'authentification Firebase (HTTP 400) remontées en « impossible de se connecter ».
- Correction automatique des twins relancée à chaque rafraîchissement en tâche orpheline.
- Recherche de bobine en O(n) répétée pour chaque attribut (index par UID).

---

## [2.1.0] — 2026-06-09 (version déployée, non publiée)

- Service `nfc_scan` + carte `tigertag-nfc-card`, panneau QR, tare stockée dans Firestore (`container_weight`),
  exclusion mutuelle rack ↔ AMS.

---

## [2.0.6] — 2026-05-10

### Corrigé
- **Authentification mode Token** : suppression du champ email obligatoire — l'`unique_id` est maintenant dérivé du `firebase_uid` récupéré automatiquement depuis le token ; l'email reste optionnel pour personnaliser le nom de l'entrée
- **`coordinator.py`** : le fallback `authenticate()` en cas d'échec du refresh n'est plus tenté en mode token (pas de mot de passe disponible) — évitait une exception silencieuse
- **`api.py`** : `_oauth_mode` était un attribut booléen figé à la construction du client ; converti en `@property oauth_mode` calculée dynamiquement — corrige les cas où le refresh token est restauré depuis le storage après l'init
- **`__init__.py`** : la détection d'occupant dans `set_spool_rack` comparait les mauvais champs Firestore (`level`/`position` = capacités du rack) au lieu de `spool_level`/`spool_position` — l'éjection automatique de l'occupant ne fonctionnait jamais côté Python

### Modifié
- **Traductions** : libellé "Refresh Token Firebase" renommé en "Token" dans toutes les langues ; description du step token simplifiée avec lien direct vers l'utilitaire [TigerTag-Token](https://github.com/Kenny3231/TigerTag)

---

## [2.0.5] — 2026-05-10

### Corrigé
- **`tigertag-card.js`** : clignotement au survol des bobines en mode grille — `set hass` recréait tout le DOM à chaque update HA ; remplacé par un rendu différentiel (seules les cartes dont le contenu a changé sont remplacées) + guard `_computeDataHash` pour ignorer les updates sans changement réel
- **`tigertag-card.js`** : les tags rack (nom du rack) n'apparaissaient plus sur les cartes bobines après leur déplacement — `_refreshSpoolCard` et `_refreshPanelTags` appelés immédiatement après chaque action locale
- **`tigertag-card.js`** : les racks n'étaient pas inclus dans le hash de données — la grille ne se rerenderait pas quand les racks chargeaient après les bobines

### Ajouté
- **`tigertag-card.js`** : méthode `_refreshSpoolCard(s)` — mise à jour ciblée d'une carte grille sans recréer toute la grille
- **`tigertag-card.js`** : méthode `_getSlotOccupant(rackId, level, position, excludeUid)` — détection locale de l'occupant d'un slot rack
- **`tigertag-card.js`** : indicateurs 🟢 (libre) / 🔴 (occupé) sur chaque position dans le sélecteur rack ; le slot actuel de la bobine est toujours affiché en 🔴
- **`tigertag-card.js`** : bouton "Assigner" devient "⚠️ Assigner (remplacer)" en orange si le slot cible est déjà occupé
- **`tigertag-card.js`** : affichage des niveaux en lettres (A, B, C…) et des positions en chiffres (1, 2, 3…)
- **`tigertag-card.js`** : mise à jour des indicateurs 🟢/🔴 après assignation (ancien slot → vert, nouveau → rouge)

---

## [2.0.4] — 2026-05-09

### Corrigé
- **`api.py`** : `set_spool_rack` écrivait les champs plats `level`/`position` à la racine du document Firestore (= capacités du rack) au lieu de l'objet imbriqué `rack: {id, level, position}` — les modifications de position n'étaient jamais persistées dans Firebase
- **`api.py`** : `get_inventory` lisait `d.get("level")` et `d.get("position")` (capacités du rack) au lieu de `rack.level`/`rack.position` (vraie position de la bobine) — corrigé avec normalisation en `spool_level`/`spool_position`
- **`api.py`** : `rack_id` plat pouvait être `null` dans Firestore même si `rack.id` était renseigné (coexistence des deux formats selon la version de l'app) — `rack.id` est maintenant prioritaire
- **`api.py`** : synchronisation twin rack en mémoire + correction Firestore différée si un tag a son rack et pas son twin

### Modifié
- **`api.py`** : les champs `rack_id`, `_rackId`, `_rackLevel`, `_rackPos` plats sont ignorés en lecture — seul l'objet imbriqué `rack: {id, level, position}` fait foi
- **`sensor.py`** : `rack_name`, `rack_order`, `rack_level_count`, `rack_position_count` retirés des attributs du sensor bobine — ces informations appartiennent au rack, pas à la bobine
- **`sensor.py`** : `StatsSensor` enrichi avec la grille complète des racks (`racks[rack_id].spools`)
- **`tigertag-card.js`** : `rack_name`/`rack_order`/`rack_level_count`/`rack_position_count` résolus dynamiquement depuis `_getRacks()` au lieu des attributs du sensor bobine

---

## [2.0.3] — 2026-05-09

### Corrigé
- **`sensor.py`** : filtre des attributs `extra_state_attributes` — les valeurs `0` et `False` étaient incorrectement exclues (priorité des opérateurs `and`/`or`) ; `rack_level=0` et `rack_position=0` n'étaient jamais exposés
- **`sensor.py`** : `rack_name`, `rack_order`, `rack_level_count`, `rack_position_count` retirés des attributs bobine au profit du `StatsSensor`

### Ajouté
- **`tigertag-card.js`** : règle métier "Firebase prioritaire" dans le mapping spool — si `rack_id` est présent dans Firestore, `ams_entity` est forcé à `null` au refresh
- **`tigertag-card.js`** : éjection locale de l'occupant AMS/rack lors de l'assignation depuis la carte
- **`tigertag-card.js`** : propagation twin dans `_setRack` et `_setAms`

---

## [2.0.2] — 2026-05-08

### Corrigé
- **`config_flow.py`** : `async_step_user` redirigeait directement vers `async_step_password` sans afficher le choix du mode d'authentification — le mode Token était inaccessible depuis l'UI
- **`config_flow.py`** : mode token ne stockait pas `CONF_PASSWORD` dans `entry.data` — `KeyError` possible au rechargement
- **Traductions** (`en/fr/de/es/nl.json`) : fichiers entièrement réécrits — décrivaient un ancien flow avec `api_key` et `locations` inexistants ; HA affichait des clés brutes
- **`manifest.json`** : suppression de la dépendance `mqtt` inutile — bloquait le chargement sans MQTT configuré

### Ajouté
- **`config_flow.py`** : step `user` avec sélecteur de mode (Email/Password ou Token) utilisant les `selector` HA natifs
- **`api.py`** : `set_weight` persiste maintenant `container_weight` dans Firestore (champ ignoré précédemment)
- **Traductions** : ajout DE (Deutsch) et NL (Nederlands)

---

## [2.0.1] — 2026-05-07

### Corrigé
- Erreur d'import `CONF_API_KEY` au démarrage — résidu d'une ancienne version de `const.py`

---

## [2.0.0] — 2026-05-01

### Première version publique

#### Fonctionnalités
- Synchronisation de l'inventaire TigerTag dans Home Assistant via Firebase/Firestore REST
- Authentification Email/Password avec refresh automatique du token toutes les 55 min
- Sensor par bobine avec tous les attributs (poids, couleur, températures, liens)
- Entité number pour modification du poids directement depuis HA
- Gestion des Twin Tags (bobines avec 2 puces RFID) — déduplication automatique
- Image produit officielle pour TigerTag+ ou SVG coloré dynamique pour TigerTag classiques
- Sensor de statistiques globales (count_unique, total_weight_kg, count_low_stock…)
- Tare masterspool personnalisable par bobine
- Intégration Bambu Lab — envoi configuration filament vers AMS via `bambu_lab.set_filament`
- Rafraîchissement automatique (5 min) + service `refresh` pour forçage immédiat
- Nettoyage automatique des bobines supprimées (`deleted: true`) et des entités orphelines
- Carte Lovelace custom `tigertag-card` avec grille, recherche, filtres et panneau détail
- Traductions FR, EN, ES
- Enregistrement automatique de la carte Lovelace (mode UI) ou instruction pour mode YAML

#### Services HA
- `tigertag.update_spool_weight` — mise à jour poids (Twin Tag géré automatiquement)
- `tigertag.set_spool_rack` — assignation rack + niveau + position
- `tigertag.set_spool_tare` — tare custom masterspool
- `tigertag.set_bambu_ams_filament` — envoi vers AMS Bambu Lab
- `tigertag.fetch_bambu_profiles` — récupération profils filament Bambu
- `tigertag.refresh` — rafraîchissement forcé

#### Technique
- Client Firebase REST pur (pas de SDK) — aiohttp + async
- Filtrage `deleted: true` à la source dans l'API
- `entity_id` forcés avec préfixe `tigertag_` indépendamment du nom de l'appareil
- Cache local des tables de référence (24h) avec fallback hors ligne
- Persistance locale des emplacements AMS, tares et tokens entre les redémarrages
- `has_entity_name = False` sur toutes les entités

---

## À venir

- Widget grille 2D visuelle des racks dans la carte Lovelace
- Support multi-imprimantes (A1, X1, P1…)
- Support des bobines multicolores (gradient, conique)
- Packaging HACS officiel

# Changelog

Toutes les modifications notables de ce projet sont documentées dans ce fichier.

Le format est basé sur [Keep a Changelog](https://keepachangelog.com/fr/1.0.0/),
et ce projet suit le [Semantic Versioning](https://semver.org/lang/fr/).

---

## [3.10.0b17] — 2026-12-31 (bêta)

> **Après la mise à jour :** redémarrez Home Assistant.

### Atelier 3D
- Adresse fixe pour les dashboards : `/tigertag_3d/index.html`, à mettre dans une carte « Page web » (`iframe`). Elle mène toujours à la version installée ; il n'y a plus d'adresse à corriger après chaque mise à jour.

---

## [3.10.0b16] — 2026-12-30 (bêta)

> **Après la mise à jour :** redémarrez Home Assistant, puis rechargez la page (Ctrl+F5).

Reprend la version 3.9.7 : toutes les données en direct, beaucoup moins de lectures et redémarrage immédiat. L'Atelier 3D ne change pas.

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

## [3.10.0b15] — 2026-12-30 (bêta)

> **Après la mise à jour :** redémarrez Home Assistant, puis rechargez la page (Ctrl+F5).

### Ajouts
- Atelier 3D : le mur de gauche s'utilise comme le mur du fond, sur toute sa longueur : tables, armoires, racks muraux, cadres, télé, affiche et panneau d'outils. Glissez l'objet d'un mur à l'autre, ou choisissez « Mur » dans sa fiche. L'établi principal reste au fond.
- Atelier 3D : fenêtre simple et fenêtre double, toutes deux de 120 × 125 cm et à 90 cm du sol, en plus de la grande baie vitrée. Elles se déplacent le long du mur de gauche, changent de couleur et se retirent pour un mur plein.
- Atelier 3D : table basse de 55 × 55 × 45 cm, couleur au choix, qui porte imprimante, boîte, cartons et bobines.

### Modifications
- Atelier 3D : les tapis et les objets au sol peuvent aller jusqu'au bout de la pièce.
- Atelier 3D : la vue d'ensemble passe de trois quarts quand le mur de gauche est utilisé.

---

## [3.10.0b14] — 2026-12-29 (bêta)

> **Après la mise à jour :** redémarrez Home Assistant, puis rechargez la page (Ctrl+F5).

Reprend les corrections de la version 3.9.6.

### Modifications
- Atelier 3D : une imprimante n'est plus reliée automatiquement à un autre modèle de la même marque (une K2 à une K2 Plus, par exemple). Une imprimante Tiger Studio dont le nom ne contient pas le modèle n'est reliée que si elle est la seule possible. Sinon, choisissez-la dans « Reliée à ».

### Corrections
- Atelier 3D : le choix « Reliée à » est conservé même si l'identifiant de l'imprimante contient un espace ou d'autres signes.
- Atelier 3D : un message, affiché une seule fois, explique que Home Assistant réserve les scans NFC aux administrateurs.

---

## [3.10.0b13] — 2026-12-29 (bêta)

> **Après la mise à jour :** redémarrez Home Assistant, puis rechargez la page (Ctrl+F5).

Reprend les ajouts de la version 3.9.5.

### Ajouts
- Atelier 3D : un scan NFC amène la caméra sur la bobine et ouvre sa fiche.
- Atelier 3D : filtres par matière du stock, par rack ou imprimante, et « ★ Favoris ». Le seuil de stock faible est celui réglé dans Home Assistant.
- Atelier 3D : un bandeau prévient quand des bobines non rangées ne tiennent plus sur les tables.
- Atelier 3D : réglage « Reliée à » dans la fiche d'une imprimante : automatique, imprimante Home Assistant, imprimante Tiger Studio ou aucune.
- Atelier 3D : les imprimantes d'autres marques reliées à Tiger Studio montrent leurs bobines chargées et acceptent le glisser-déposer. Une bobine chargée dans une imprimante absente de la pièce indique où elle se trouve.
- Atelier 3D : sondes de température et d'humidité des imprimantes et des AMS, avec écrans et alertes. Celles des racks et des imprimantes se règlent aussi depuis « Aménager ».
- Atelier 3D : réglage « Animations » dans « Aménager » → « Pièce », pour garder les effets lumineux même si l'appareil réduit les animations.

### Modifications
- Atelier 3D : un double-clic revient à la vue de l'atelier.
- Atelier 3D : un clic sur un ordinateur portable ou une télé zoome toujours sur l'écran, même éteint.
- Atelier 3D : hors « Aménager », seules les bobines se déplacent.
- Atelier 3D : « Ajouter », « Pièce » et « Mon atelier » ferment la fiche d'objet ouverte.

---

## [3.10.0b12] — 2026-12-29 (bêta)

> **Après la mise à jour :** redémarrez Home Assistant, puis rechargez la page (Ctrl+F5).

Reprend les ajouts de la version 3.9.4.

### Ajouts
- Atelier 3D : les racks s'allument à la couleur choisie dans Tiger Studio et affichent les noms de rangées et de colonnes définis dans Studio.
- Atelier 3D : intensité réglable pour chaque lumière et chaque néon, dans la fiche de l'objet ou dans « Aménager » → « Pièce », et une « Luminosité générale ».
- Atelier 3D : l'alerte « bobine incohérente » apparaît avec les alertes de sondes, avec les bobines en stock à la place.
- Atelier 3D : un ⚠ orange signale au-dessus de l'AMS ou de la bobine externe l'emplacement incohérent.
- Atelier 3D : l'alerte nomme l'imprimante et l'emplacement, montre la couleur vue par l'imprimante, et un clic dessus amène la caméra sur la bobine.
- Atelier 3D : l'alerte et les bobines proposées figurent aussi dans la fiche de la bobine.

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

## [3.10.0b11] — 2026-12-27 (bêta)

> **Après la mise à jour :** redémarrez Home Assistant, puis rechargez la page (Ctrl+F5).

### Ajouts
- Atelier 3D : six imprimantes delta FLSun, à placer dans la pièce : S1, T1, V400, Super Racer (SR), QQ-S Pro et Q5. Le plateau rond reste fixe et les trois chariots suivent la tête. Sur la S1, la bobine est de face dans le compartiment du haut ; sur les autres, au-dessus. Comme les autres marques hors Bambu Lab, elles affichent « Non reliée ».
- Atelier 3D : un rangement assez petit se glisse sous l'établi ou une table, à la souris ou avec « Place » → « Sous : … ». S'il est trop grand, il est refusé. Dans le décor Garage, plus bas, il attend par terre et reprend sa place quand on change de décor.
- Atelier 3D : un écran en option en haut de la FLSun Super Racer, devant la bobine : BIGTREETECH Pad 7 (page façon Klipper) ou Tiger Touch.
- Atelier 3D : un clic sur une imprimante ou un rangement va directement à sa vue, de face. Échap ramène à la vue d'avant. Un clic sur une bobine ouvre toujours sa fiche.

### Modifications
- Atelier 3D : la barre avant des tables est un peu plus fine, pour laisser passer un chariot à deux étages.

---

## [3.10.0b10] — 2026-12-26 (bêta)

> **Après la mise à jour :** redémarrez Home Assistant, puis rechargez la page (Ctrl+F5).

### Ajouts
- Atelier 3D : une imprimante se pose sur une étagère au sol, un chariot ou une armoire sèche, en la glissant ou avec « Posée sur ». Si elle est trop grande, un message le dit.
- Atelier 3D : l'étagère au sol reçoit un dessus dès qu'elle porte quelque chose (imprimante, objet ou rangement) et le perd quand elle est vide.

### Modifications
- Atelier 3D : retirer un rangement qui porte une imprimante demande une confirmation, car l'imprimante part avec lui.

### Corrections
- Atelier 3D : deux imprimantes du même modèle n'échangent plus leur numéro ni leur lien avec Home Assistant quand on les change de meuble. Si vous les aviez déjà déplacées, vérifiez une fois laquelle est la n° 1.

---

## [3.10.0b9] — 2026-12-26 (bêta)

> **Après la mise à jour :** redémarrez Home Assistant, puis rechargez la page (Ctrl+F5).

### Modifications
- Atelier 3D : l'entrée de la barre latérale s'appelle « Atelier 3D », sans la mention « (beta) ».

---

## [3.10.0b8] — 2026-12-26 (bêta)

> **Après la mise à jour :** redémarrez Home Assistant, puis rechargez la page (Ctrl+F5).

### Ajouts
- Atelier 3D : tout le décor s'ajoute, se déplace, se règle et se retire en mode « Aménager » : cartons, plantes, tapis, caissons, servantes, corbeilles, étagères, casiers, PC fixe, étau, boîte à outils, pot de peinture, pneus et horloge.
- Atelier 3D : des textes à accrocher au mur, en affiche, en lettres en relief ou en néon. Texte, police (10 au choix), couleur et taille se règlent, et un clic allume ou éteint le néon.
- Atelier 3D : des objets et jusqu'à trois bobines se posent sur un carton, et les cartons s'empilent. Déplacer un carton emporte ce qu'il porte.
- Atelier 3D : le catalogue a une recherche et des catégories repliables.
- Atelier 3D : le logo TigerSystem est imprimé sur les cartons.

### Modifications
- Atelier 3D : une roue remplace la grande barre du bas. Elle ouvre un menu avec les vues, l'univers, « Aménager » et « Soir », et se referme toute seule. Il reste lisible avec beaucoup de racks et d'imprimantes.
- Atelier 3D : la carte graphique travaille moins. L'image n'est recalculée que lorsque quelque chose bouge, et les ombres comme les bobines sont plus légères à dessiner.

### Corrections
- Atelier 3D : la troisième colonne du catalogue n'est plus coupée.

---

## [3.10.0b7] — 2026-12-24 (bêta)

> **Après la mise à jour :** redémarrez Home Assistant, puis rechargez la page (Ctrl+F5).

### Ajouts
- Atelier 3D : l'écran d'un portable peut montrer les caméras de vos imprimantes Bambu Lab, jusqu'à 4 côte à côte, avec cinq dispositions au choix.
- Atelier 3D : une télé murale à bords très fins, de 19 à 100 pouces, en paysage ou en portrait. Elle affiche la même chose que les portables : tableau de bord, site internet, vidéo YouTube ou caméras.
- Atelier 3D : des bandeaux LED à accrocher au mur. Longueur, sens, couleur, luminosité et cinq effets : fixe, respiration, arc-en-ciel, défilement et clignotement doux.
- Atelier 3D : une LED sous chaque établi et chaque table, dans les trois décors, avec les mêmes réglages.
- Atelier 3D : le panneau d'outils des décors « Bureau maker » et « Garage avec établi » se déplace, se retire et se remet.
- Atelier 3D : toutes les lumières s'allument et s'éteignent, d'un clic sur la lampe, le bandeau ou le PC du décor, ou depuis l'onglet « Pièce », avec « Tout allumer » et « Tout éteindre ». Ces lumières n'existent que dans la vue 3D.

### Modifications
- Atelier 3D : le bandeau bleu du « Bureau maker » est maintenant un bandeau comme les autres : il se règle, se déplace et se retire. Les bandeaux font une lueur sur le mur.

---

## [3.10.0b6] — 2026-12-24 (bêta)

> **Après la mise à jour :** redémarrez Home Assistant, puis rechargez la page (Ctrl+F5).

### Ajouts
- Atelier 3D : la porte d'une imprimante Bambu Lab s'ouvre et se ferme en même temps que la vraie, sur les modèles qui ont un capteur de porte.
- Atelier 3D : un « ! » signale un incident au-dessus de l'imprimante, rouge pour une erreur d'impression, orange pour une alerte. Le message s'affiche au survol et dans la liste. La rubalise est réservée aux imprimantes hors ligne ou hors service.
- Atelier 3D : une bobine posée sur le TigerPOD affiche sa fiche, avec sa photo, sur l'ordinateur de la même table ou, à défaut, sur le plus proche.
- Atelier 3D : le TigerSpool affiche l'imprimante de sa table ou, à défaut, celle dont l'AMS est le plus proche.

### Corrections
- Atelier 3D : à la première ouverture, la pièce contient vos imprimantes et vos AMS Bambu Lab, et non plus ceux de la démo. Un aménagement déjà enregistré ne change pas.
- Atelier 3D : tant que TigerTag n'a pas répondu, la page le dit et reste sans bobine, au lieu de montrer celles de la démo.
- Atelier 3D : sans profil TigerSquad, l'affiche ne montre plus le niveau et l'XP de la démo.
- Atelier 3D : sans imprimante Bambu Lab, la page n'affiche plus « Démo : rien n'est envoyé à Home Assistant », alors que les déplacements étaient bien enregistrés.

---

## [3.10.0b5] — 2026-12-24 (bêta)

> **Après la mise à jour :** redémarrez Home Assistant, puis rechargez la page (Ctrl+F5).

### Ajouts
- Atelier 3D : 10 ordinateurs portables à poser sur les bureaux. MacBook Air 13" et 15", MacBook Pro 14" et 16" (Liquid Retina XDR et PROLED), MacBook Neo ; Asus 17" : ROG Strix G17, TUF Gaming A17 et Vivobook 17.
- Atelier 3D : l'écran d'un portable affiche un de vos tableaux de bord Home Assistant, un site internet ou une vidéo YouTube. Un clic sur le portable place la vue devant l'écran, et la page s'utilise à la souris et au clavier. Deux écrans allumés au plus en même temps.
- Atelier 3D : la barre sous l'écran change ce qu'il affiche, remet le fond d'écran TigerHA ou l'éteint, sans passer par « Aménager ».

### Corrections
- Atelier 3D : le total du stock ne compte plus les bobines de l'AMS inconnues de TigerTag. Elles restent visibles dans l'AMS et dans la liste, avec « ? » à la place du poids.

---

## [3.10.0b4] — 2026-12-24 (bêta)

> **Après la mise à jour :** redémarrez Home Assistant, puis rechargez la page (Ctrl+F5).

### Ajouts
- Atelier 3D : les imprimantes Bambu Lab montrent la vraie pièce en cours, à la vraie couche et aux couleurs des bobines chargées. La pièce est lue dans le fichier d'impression gardé par l'intégration Bambu Lab ; rien n'est envoyé à l'imprimante.
- Atelier 3D : sans ce fichier (certaines impressions lancées depuis le cloud) ou avec une autre marque, 11 modèles au choix pour chaque imprimante : vase, mascotte TigerTag, bateau, cube, fusée, sapin, cactus, pieuvre, engrenage, nœud et tour d'échecs.

### Corrections
- Atelier 3D : un câble restait visible derrière les imprimantes fermées d'autres marques.

---

## [3.10.0b3] — 2026-12-23 (bêta)

> **Après la mise à jour :** redémarrez Home Assistant, puis rechargez la page (Ctrl+F5).

### Ajouts
- Atelier 3D : 41 imprimantes de plus avec leurs modules et leurs logos (Creality, Elegoo, Anycubic, FlashForge, Snapmaker et Prusa), rangées par marque dans le menu « Ajouter ». Les données en direct restent réservées aux imprimantes Bambu Lab ; les autres affichent « Non reliée ».

### Modifications
- Atelier 3D : les prises et les câbles derrière les imprimantes ont disparu.

---

## [3.10.0b2] — 2026-12-23 (bêta)

> **Après la mise à jour :** redémarrez Home Assistant, puis rechargez la page (Ctrl+F5).

### Ajouts
- Atelier 3D : la mascotte TigerTag se pose partout dans la pièce et change de taille. L'affiche TigerSquad montre le tigre quand le compte n'a pas de photo, et les imprimantes portent leur logo.

---

## [3.10.0b1] — 2026-12-23 (bêta)

> **Après la mise à jour :** redémarrez Home Assistant, puis rechargez la page (Ctrl+F5).

### Ajouts
- Atelier 3D (bêta) : une vue 3D de vos racks, bobines, imprimantes et AMS, dans la barre latérale. On y déplace les bobines, on aménage la pièce, et les sondes en alerte et les emplacements bloqués s'y voient.
- Option « Afficher l'atelier 3D dans la barre latérale » dans la configuration de l'intégration, active par défaut dans cette bêta.

---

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

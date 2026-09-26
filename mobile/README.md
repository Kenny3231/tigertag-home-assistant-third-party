# TigerTag NFC — application Android (v2)

Scanner de bobines TigerTag pour Home Assistant : pose le téléphone sur une bobine, sa fiche s'affiche
(poids, emplacement rack / AMS, températures, TD HueForge) et tu peux corriger le poids sur place.
La puce est aussi **décodée hors-ligne** (protocole TigerTag, pages 0x04–0x27) : même sans réseau,
tu vois la matière, les couleurs, les températures, la date de fabrication et le message de la puce.

> La v1 de l'app a été perdue (seul l'APK subsistait) ; la v2 est une réécriture complète,
> installable par-dessus (même identifiant `com.tigertag.nfc`).

## Installation

APK compilés dans `tigertag_nfc/build/app/outputs/flutter-apk/` (copies dans `D:\Projets\TigerTag\`) :

| Fichier | Pour |
|---------|------|
| `app-arm64-v8a-release.apk` (≈ 24 Mo) | tous les téléphones Android récents |
| `app-release.apk` (≈ 65 Mo) | universel (anciens téléphones 32 bits) |

Android 7.0 (API 24) minimum, NFC obligatoire.

## Appairage

1. Home Assistant → carte TigerTag → bouton **QR** (ou panneau *TigerTag NFC*) → **Générer le QR d'appairage**.
2. App → **Scanner le QR d'appairage** (ou *Saisir le code manuellement* avec l'URL et le code affiché sous le QR).

## Sécurité

- Le QR ne contient **aucun token Home Assistant**, seulement un code à usage unique valable 10 minutes.
- L'app reçoit un **jeton d'appareil** limité à l'API TigerTag, stocké dans le **Keystore Android**
  (EncryptedSharedPreferences). Il est révocable depuis Home Assistant.
- Le jeton n'est envoyé qu'en **HTTPS**, ou en HTTP vers une adresse du **réseau local**
  (10.x, 172.16–31.x, 192.168.x, 100.64/10, `.local`, `.lan`, `.home.arpa`) ; aucune redirection n'est suivie.
- Seules les autorités de certification **système** sont acceptées (pas de CA utilisateur).
- `allowBackup=false` + règles d'extraction : rien ne part dans les sauvegardes Google.
- Écran d'appairage protégé (`FLAG_SECURE` : pas de capture ni d'aperçu dans les applis récentes).
- Les anciens secrets en clair de la v1 (`ha_token`, `ha_url`) sont effacés au premier lancement.

## Développement

```bash
cd tigertag_nfc
flutter pub get
flutter test                 # décodeur de puce (exemple officiel Rosa3D), règles réseau, QR
flutter build apk --release --split-per-abi --target-platform android-arm64
```

Signature : sans `android/key.properties`, la release est signée avec la clé *debug* de la machine
(suffisant pour une installation manuelle). Pour une clé dédiée :

```properties
# android/key.properties (ne pas commiter)
storeFile=../tigertag-release.jks
storePassword=…
keyAlias=tigertag
keyPassword=…
```

Structure :

```
lib/
├── main.dart          # démarrage, état global, bascule appairage ↔ accueil
├── api.dart           # client API mobile HA (règles HTTPS/LAN, bascule local/distant)
├── chip.dart          # décodeur hors-ligne du protocole TigerTag
├── nfc.dart           # lecture NFC (UID + pages 0x04–0x27)
├── store.dart         # Keystore + préférences + historique
├── models.dart        # QR d'appairage, bobine, historique
├── theme.dart         # thème sombre TigerTag, transitions de page
├── widgets.dart       # pastille couleur, anneaux NFC, jauge, cascade
└── screens/           # appairage, accueil (scan / inventaire / réglages), fiche bobine
```

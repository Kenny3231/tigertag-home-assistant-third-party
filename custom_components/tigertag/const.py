"""Constantes pour l'intégration TigerTag."""

DOMAIN = "tigertag"

# Config entry (data)
CONF_EMAIL         = "email"
CONF_PASSWORD      = "password"          # utilisé uniquement dans les formulaires, jamais persisté
CONF_FIREBASE_UID  = "firebase_uid"
CONF_REFRESH_TOKEN = "refresh_token"
CONF_AUTH_MODE     = "auth_mode"

# Config entry (options)
CONF_SCAN_INTERVAL       = "scan_interval"        # minutes
CONF_LOW_STOCK_THRESHOLD = "low_stock_threshold"  # grammes
CONF_ENABLE_3D           = "enable_3d"            # vue 3D dans la barre latérale (bêta)
CONF_ENABLE_SOCIAL       = "enable_social"        # quêtes, TigerSquad, trophées, amis, notifications

DEFAULT_SCAN_INTERVAL       = 5    # minutes — minimum recommandé par TigerTag (docs/05-rate-limiting)
MIN_SCAN_INTERVAL           = 5
MAX_SCAN_INTERVAL           = 120
LISTEN_RETRY_MIN            = 5    # secondes avant de rouvrir l'écoute directe
LISTEN_RETRY_MAX            = 300
DEFAULT_LOW_STOCK_THRESHOLD = 250
DEFAULT_ENABLE_3D           = True
DEFAULT_ENABLE_SOCIAL       = False

# Intervalles
REFERENCES_UPDATE_INTERVAL = 86400  # références : 24 heures

# Pagination Firestore — plafonds imposés par les Security Rules cibles TigerTag
INVENTORY_PAGE_SIZE = 200
RACKS_PAGE_SIZE     = 50

# Sous-collections users/{uid}/printers/{marque}/devices connues de Studio
PRINTER_BRANDS = (
    "bambulab", "creality", "elegoo", "flashforge", "snapmaker", "anycubic",
    "prusa", "klipper", "octoprint",
)

# Firebase
FIREBASE_CONFIG_URL   = "https://tigertag-cdn.web.app/__/firebase/init.json"
FIREBASE_AUTH_URL     = "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword"
FIREBASE_REFRESH_URL  = "https://securetoken.googleapis.com/v1/token"
FIRESTORE_BASE_URL    = "https://firestore.googleapis.com/v1"
FIRESTORE_LISTEN_URL  = "https://firestore.googleapis.com/google.firestore.v1.Firestore/Listen/channel"
REFERENCES_BASE_URL   = "https://api.tigertag.io/api:tigertag"

# Catalogue des supports de bobine (Masterspools), publié avec Tiger Studio Manager
CONTAINERS_URL = (
    "https://raw.githubusercontent.com/TigerTag-Project/TigerTag-Studio-Manager/"
    "main/data/container_spool/spools_filament.json"
)

TROPHY_CATALOG_URL = "https://cdn.tigertag.io/trophies/catalog/fr.json"
TROPHY_CARDS_URL   = "https://us-central1-tigertag-connect.cloudfunctions.net/trophyCards"
ACCOUNT_INTERVAL   = 900   # secondes : profil, trophées, social (peu changeants)

EVENT_NEW_TROPHY     = "tigertag_new_trophy"
EVENT_FRIEND_REQUEST = "tigertag_friend_request"

# Services HA
SERVICE_UPDATE_WEIGHT  = "update_spool_weight"
SERVICE_BAMBU_AMS      = "set_bambu_ams_filament"
SERVICE_SET_PRINTER_SLOT = "set_printer_slot"
SERVICE_SET_RACK       = "set_spool_rack"
SERVICE_TOGGLE_LOCK    = "toggle_rack_slot_lock"
SERVICE_SET_TARE       = "set_spool_tare"
SERVICE_SET_CONTAINER  = "set_spool_container"
SERVICE_REFRESH        = "refresh"
SERVICE_FETCH_PROFILES   = "fetch_bambu_profiles"
SERVICE_IMPORT_PROFILES  = "import_bambu_profiles"
SERVICE_NFC_SCAN         = "nfc_scan"
SERVICE_SAVE_UI_SETTINGS = "save_ui_settings"

# Événement émis lors d'un scan NFC (carte Lovelace, automatisations)
EVENT_NFC_SCAN = "tigertag_nfc_scan"

# Fichiers front servis par l'intégration.
# Les URL /local/... sont conservées pour ne pas casser les dashboards existants.
FRONTEND_FILES: tuple[tuple[str, str], ...] = (
    ("/local/tigertag-card.js",     "tigertag-card.js"),
    ("/local/tigertag-nfc-card.js", "tigertag-nfc-card.js"),
    ("/local/tigertag-qr-panel.js", "tigertag-qr-panel.js"),
    ("/local/tigertag-quests-card.js", "tigertag-quests-card.js"),
    ("/local/tigertag-trophies-card.js", "tigertag-trophies-card.js"),
    ("/local/tigertag-social-card.js", "tigertag-social-card.js"),
    ("/local/tigertag-squad-card.js", "tigertag-squad-card.js"),
    ("/local/tigertag-stock-card.js", "tigertag-stock-card.js"),
)
LOVELACE_RESOURCES: tuple[str, ...] = (
    "/local/tigertag-card.js",
    "/local/tigertag-nfc-card.js",
    "/local/tigertag-quests-card.js",
    "/local/tigertag-trophies-card.js",
    "/local/tigertag-social-card.js",
    "/local/tigertag-squad-card.js",
    "/local/tigertag-stock-card.js",
)
STATIC_URL = "/tigertag_static"   # dossier www/ de l'intégration (lib QR et badges TigerSquad)
# Vue 3D (bêta) : l'URL contient la version, les modules JS chargés entre eux ne restent pas en cache après une mise à jour
PANEL_3D_URL_PATH = "tigertag-3d"
PANEL_3D_STATIC_URL = "/tigertag_3d"
PANEL_3D_TITLES = {
    "de": "3D-Werkstatt", "es": "Taller 3D", "fr": "Atelier 3D", "it": "Officina 3D", "nl": "3D-werkplaats",
    "pl": "Warsztat 3D", "pt": "Oficina 3D", "ru": "3D-мастерская", "tr": "3D atölye", "zh": "3D 工作室",
}
SQUAD_BADGES_URL = f"{STATIC_URL}/tigersquad"

# Bambu Lab — sécurité
BAMBU_VALID_TRAY_TYPES = frozenset({
    "PLA","PETG","ABS","ASA","TPU","PA","PC","PVA","HIPS",
})
BAMBU_TRAY_INFO_IDX: dict[str, str] = {
    "PLA":"GFA00","PETG":"GFG00","ABS":"GFB00","ASA":"GFB01",
    "TPU":"GFU00","PA":"GFN00","PC":"GFC00","PVA":"GFS00","HIPS":"GFB02",
}

DEFAULT_NOZZLE_TEMP_MIN = 190
DEFAULT_NOZZLE_TEMP_MAX = 240

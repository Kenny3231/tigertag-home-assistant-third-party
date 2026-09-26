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

DEFAULT_SCAN_INTERVAL       = 5    # minutes — minimum recommandé par TigerTag (docs/05-rate-limiting)
MIN_SCAN_INTERVAL           = 5
MAX_SCAN_INTERVAL           = 120
DEFAULT_LOW_STOCK_THRESHOLD = 250

# Intervalles
REFERENCES_UPDATE_INTERVAL = 86400  # références : 24 heures

# Pagination Firestore — plafonds imposés par les Security Rules cibles TigerTag
INVENTORY_PAGE_SIZE = 200
RACKS_PAGE_SIZE     = 50

# Firebase
FIREBASE_CONFIG_URL   = "https://tigertag-cdn.web.app/__/firebase/init.json"
FIREBASE_AUTH_URL     = "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword"
FIREBASE_REFRESH_URL  = "https://securetoken.googleapis.com/v1/token"
FIRESTORE_BASE_URL    = "https://firestore.googleapis.com/v1"
REFERENCES_BASE_URL   = "https://api.tigertag.io/api:tigertag"

# Services HA
SERVICE_UPDATE_WEIGHT  = "update_spool_weight"
SERVICE_BAMBU_AMS      = "set_bambu_ams_filament"
SERVICE_SET_RACK       = "set_spool_rack"
SERVICE_SET_TARE       = "set_spool_tare"
SERVICE_REFRESH        = "refresh"
SERVICE_FETCH_PROFILES = "fetch_bambu_profiles"
SERVICE_NFC_SCAN       = "nfc_scan"

# Événement émis lors d'un scan NFC (carte Lovelace, automatisations)
EVENT_NFC_SCAN = "tigertag_nfc_scan"

# Fichiers front servis par l'intégration.
# Les URL /local/... sont conservées pour ne pas casser les dashboards existants.
FRONTEND_FILES: tuple[tuple[str, str], ...] = (
    ("/local/tigertag-card.js",     "tigertag-card.js"),
    ("/local/tigertag-nfc-card.js", "tigertag-nfc-card.js"),
    ("/local/tigertag-qr-panel.js", "tigertag-qr-panel.js"),
)
LOVELACE_RESOURCES: tuple[str, ...] = (
    "/local/tigertag-card.js",
    "/local/tigertag-nfc-card.js",
)
STATIC_URL = "/tigertag_static"   # dossier www/ de l'intégration (lib QR embarquée)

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

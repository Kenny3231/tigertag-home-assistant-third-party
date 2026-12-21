const { app, BrowserWindow, ipcMain, session, shell } = require('electron');
const path = require('path');
const fs   = require('fs');
const http = require('http');
const https = require('https');

// Seuls les fichiers d'interface sont servis (jamais main.js / preload.js / package.json).
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css':  'text/css',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.svg':  'image/svg+xml',
  '.ico':  'image/x-icon',
};

const FIREBASE_INIT_PATH = '/__/firebase/init.json';

// Configuration publique Firebase, relayée par le serveur local : le CDN n'envoie pas
// d'en-tête CORS, la page ne peut donc pas la télécharger elle-même.
function relayFirebaseConfig(res) {
  const fail = () => { if (!res.headersSent) res.writeHead(502); res.end(); };
  https.get(`https://tigertag-cdn.web.app${FIREBASE_INIT_PATH}`, { timeout: 10000 }, (up) => {
    if (up.statusCode !== 200) { up.resume(); fail(); return; }
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    up.pipe(res);
  }).on('timeout', function () { this.destroy(new Error('timeout')); }).on('error', fail);
}

// Domaines autorisés pour la fenêtre de connexion Google (Firebase Auth popup)
const AUTH_HOSTS = new Set([
  'accounts.google.com',
  'tigertag-connect.firebaseapp.com',
]);

let mainWindow;
let serverPort = 0;

/**
 * Mini-serveur local (localhost, port aléatoire) — sécurisé :
 * - pas de traversée de répertoire : le chemin résolu doit rester dans `dir`
 *   et seules les extensions connues sont servies ;
 * - anti DNS-rebinding : l'en-tête Host doit être 127.0.0.1/localhost:port ;
 * - en-têtes : nosniff, no-referrer, no-store (le token n'est jamais mis en cache).
 */
function startServer(dir) {
  const root = path.resolve(dir);
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const host = String(req.headers.host || '');
      if (host !== `127.0.0.1:${serverPort}` && host !== `localhost:${serverPort}`) {
        res.writeHead(403); res.end(); return;
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405); res.end(); return;
      }

      let p;
      try { p = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname); }
      catch { res.writeHead(400); res.end(); return; }
      if (p === FIREBASE_INIT_PATH) { relayFirebaseConfig(res); return; }
      if (p === '/' || p === '') p = '/index.html';

      const filePath = path.resolve(root, '.' + p);
      const ext = path.extname(filePath).toLowerCase();
      if (!filePath.startsWith(root + path.sep) || !MIME[ext] || filePath.includes(`${path.sep}node_modules${path.sep}`)) {
        res.writeHead(404); res.end(); return;
      }

      fs.readFile(filePath, (err, data) => {
        if (err) { res.writeHead(404); res.end(); return; }
        res.writeHead(200, {
          'Content-Type': MIME[ext],
          'X-Content-Type-Options': 'nosniff',
          'Referrer-Policy': 'no-referrer',
          'Cache-Control': 'no-store',
        });
        res.end(req.method === 'HEAD' ? undefined : data);
      });
    });
    server.listen(0, 'localhost', () => {
      serverPort = server.address().port;
      resolve(serverPort);
    });
  });
}

function createWindow(port) {
  // « localhost » (et non 127.0.0.1) : seul domaine local autorisé par défaut par Firebase Auth
  const origin = `http://localhost:${port}`;
  mainWindow = new BrowserWindow({
    width:          440,
    height:         680,
    resizable:      false,
    maximizable:    false,
    fullscreenable: false,
    center:         true,
    show:           false,
    backgroundColor: '#06090f',
    webPreferences: {
      nodeIntegration:  false,
      contextIsolation: true,
      sandbox:          true,
      webviewTag:       false,
      preload: path.join(__dirname, 'preload.js'), // ← pont IPC minimal
    },
  });

  // Popups : uniquement la connexion Google ; les autres liens s'ouvrent dans le navigateur.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    try {
      const u = new URL(url);
      if (u.protocol === 'https:' && AUTH_HOSTS.has(u.hostname)) {
        return { action: 'allow', overrideBrowserWindowOptions: { webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true } } };
      }
      if (u.protocol === 'https:') shell.openExternal(url);
    } catch { /* URL invalide : refusée */ }
    return { action: 'deny' };
  });

  // La fenêtre principale ne quitte jamais l'appli locale.
  mainWindow.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith(origin + '/')) e.preventDefault();
  });

  mainWindow.setMenuBarVisibility(false);
  mainWindow.loadURL(`${origin}/index.html`);
  mainWindow.once('ready-to-show', () => mainWindow.show());
}

// ── IPC : vide cookies + cache + storage (bouton « Effacer ») ────────────────
ipcMain.handle('clear-cache', async (event) => {
  if (event.senderFrame?.url && !event.senderFrame.url.startsWith(`http://localhost:${serverPort}/`)) return 'denied';
  const ses = session.defaultSession;
  await ses.clearCache();
  await ses.clearStorageData({
    storages: ['cookies', 'localstorage', 'sessionstorage', 'indexdb', 'cachestorage'],
  });
  return 'ok';
});

app.whenReady().then(async () => {
  // Aucune permission navigateur (caméra, micro, notifications…) n'est nécessaire.
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
  // Repart d'une session vierge : aucun token d'une utilisation précédente ne subsiste.
  await session.defaultSession.clearStorageData().catch(() => {});
  const port = await startServer(__dirname);
  createWindow(port);
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow(port);
  });
});

// Efface la session à la fermeture : le refresh token ne reste pas sur le disque.
app.on('before-quit', async () => {
  try {
    await session.defaultSession.clearStorageData();
  } catch { /* ignore */ }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

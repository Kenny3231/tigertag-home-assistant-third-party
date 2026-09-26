/**
 * TigerTag QR Panel
 * Panel Lovelace pour générer un QR code de configuration
 * à scanner depuis l'app Android TigerTag NFC.
 *
 * Ajouter dans configuration.yaml :
 *   panel_custom:
 *     - name: tigertag-qr-panel
 *       sidebar_title: TigerTag QR
 *       sidebar_icon: mdi:qrcode
 *       url_path: tigertag-qr
 *       module_url: /local/tigertag-qr-panel.js
 */

// QR code library chargée dynamiquement
const QR_LIB = 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js';

class TigerTagQrPanel extends HTMLElement {
  connectedCallback() {
    this._hass = null;
    this._rendered = false;
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._rendered) { this._render(); this._rendered = true; }
  }

  async _render() {
    this.innerHTML = `
      <style>
        :host { display:block; }
        .qr-page {
          max-width: 480px; margin: 40px auto; padding: 0 20px;
          font-family: var(--primary-font-family, sans-serif);
        }
        h2 { font-size:20px; font-weight:600; margin-bottom:6px; color:var(--primary-text-color); }
        .sub { font-size:13px; color:var(--secondary-text-color); margin-bottom:24px; line-height:1.6; }
        .card {
          background:var(--card-background-color); border-radius:14px;
          padding:24px; box-shadow:var(--ha-card-box-shadow, 0 2px 8px rgba(0,0,0,.15));
          margin-bottom:16px;
        }
        .card-title { font-size:13px; font-weight:600; color:var(--secondary-text-color);
          text-transform:uppercase; letter-spacing:.07em; margin-bottom:14px; }

        /* Token input */
        .field { margin-bottom:12px; }
        .field label { display:block; font-size:11px; font-weight:600;
          color:var(--secondary-text-color); margin-bottom:5px;
          text-transform:uppercase; letter-spacing:.07em; }
        .field input {
          width:100%; padding:9px 12px; border-radius:8px;
          border:1px solid var(--divider-color);
          background:var(--secondary-background-color);
          color:var(--primary-text-color); font-size:13px; outline:none;
          font-family:monospace;
        }
        .field input:focus { border-color:#1D9E75; }

        /* URLs affichées */
        .url-row { display:flex; align-items:center; gap:10px; margin-bottom:8px; }
        .url-badge { font-size:10px; padding:2px 7px; border-radius:10px; font-weight:600;
          white-space:nowrap; }
        .url-badge-local  { background:rgba(29,158,117,.12); color:#1D9E75; }
        .url-badge-remote { background:rgba(24,95,165,.12);  color:#185FA5; }
        .url-val { font-size:12px; color:var(--primary-text-color); font-family:monospace;
          word-break:break-all; }
        .url-missing { font-size:12px; color:var(--secondary-text-color); font-style:italic; }

        /* Bouton */
        .btn-gen {
          width:100%; padding:12px; margin-top:14px;
          background:#1D9E75; color:#fff; border:none; border-radius:10px;
          font-size:14px; font-weight:600; cursor:pointer; transition:opacity .15s;
        }
        .btn-gen:hover  { opacity:.88; }
        .btn-gen:disabled { opacity:.45; cursor:not-allowed; }

        /* QR */
        .qr-wrap {
          display:flex; flex-direction:column; align-items:center;
          gap:14px; padding-top:8px;
        }
        #qr-container { background:#fff; padding:14px; border-radius:10px; display:inline-block; }
        #qr-container canvas, #qr-container img { display:block; }

        .qr-instructions {
          background:rgba(29,158,117,.07); border:1px solid rgba(29,158,117,.2);
          border-radius:10px; padding:14px 16px; font-size:12px; line-height:1.7;
          color:var(--primary-text-color); width:100%;
        }
        .qr-instructions strong { color:#1D9E75; }
        .qr-instructions ol { padding-left:18px; margin-top:6px; }

        .warn { background:rgba(249,115,22,.08); border:1px solid rgba(249,115,22,.25);
          border-radius:8px; padding:10px 13px; font-size:12px; color:#f97316;
          margin-top:10px; }
      </style>

      <div class="qr-page">
        <h2>📱 TigerTag NFC — Config QR</h2>
        <p class="sub">
          Génère un QR code à scanner depuis l'app Android TigerTag NFC
          pour configurer l'accès à Home Assistant en quelques secondes.
        </p>

        <div class="card">
          <div class="card-title">URLs Home Assistant</div>
          <div id="urls-display"></div>
        </div>

        <div class="card">
          <div class="card-title">Token d'accès</div>
          <div class="field">
            <label>Long-Lived Access Token</label>
            <input type="password" id="token-input" placeholder="Colle ton token ici…"/>
          </div>
          <div class="warn">
            ⚠️ Ce token donne accès à ton HA. Ne partage jamais ce QR code publiquement.
          </div>
          <button class="btn-gen" id="btn-gen" disabled>Générer le QR code</button>
        </div>

        <div class="card" id="qr-card" style="display:none">
          <div class="card-title">QR Code à scanner</div>
          <div class="qr-wrap">
            <div id="qr-container"></div>
            <div class="qr-instructions">
              <strong>Comment utiliser :</strong>
              <ol>
                <li>Ouvre l'app <strong>TigerTag NFC</strong> sur ton téléphone Android</li>
                <li>Appuie sur <strong>⚙ Configurer Home Assistant</strong></li>
                <li>Appuie sur <strong>Scanner QR</strong></li>
                <li>Pointe la caméra vers ce QR code</li>
                <li>La config est importée automatiquement ✓</li>
              </ol>
            </div>
          </div>
        </div>
      </div>`;

    // Récupérer les URLs depuis /api/config
    let internalUrl = '', externalUrl = '';
    try {
      const r = await this._hass.connection.sendMessagePromise({ type: 'get_config' });
      internalUrl = (r.internal_url || '').replace(/\/$/, '');
      externalUrl = (r.external_url || '').replace(/\/$/, '');
    } catch (_) {
      // Fallback : essayer /api/config via REST
      try {
        const r2 = await fetch('/api/config', { headers: { Authorization: `Bearer ${this._hass.auth.data.access_token}` } });
        if (r2.ok) {
          const d = await r2.json();
          internalUrl = (d.internal_url || '').replace(/\/$/, '');
          externalUrl = (d.external_url || '').replace(/\/$/, '');
        }
      } catch (_) {}
    }

    // Afficher les URLs
    const urlsDiv = this.querySelector('#urls-display');
    urlsDiv.innerHTML = `
      <div class="url-row">
        <span class="url-badge url-badge-local">Local</span>
        ${internalUrl
          ? `<span class="url-val">${internalUrl}</span>`
          : `<span class="url-missing">Non définie dans HA (Paramètres → Système → Réseau)</span>`}
      </div>
      <div class="url-row">
        <span class="url-badge url-badge-remote">Distant</span>
        ${externalUrl
          ? `<span class="url-val">${externalUrl}</span>`
          : `<span class="url-missing">Non définie dans HA (Paramètres → Système → Réseau)</span>`}
      </div>`;

    // Activer le bouton dès qu'il y a un token
    const tokenInput = this.querySelector('#token-input');
    const btnGen = this.querySelector('#btn-gen');
    tokenInput.addEventListener('input', () => {
      btnGen.disabled = !tokenInput.value.trim();
    });

    btnGen.addEventListener('click', () => this._generateQr(tokenInput.value.trim(), internalUrl, externalUrl));
  }

  async _generateQr(token, urlLocal, urlRemote) {
    if (!token) return;
    const qrCard = this.querySelector('#qr-card');
    const qrContainer = this.querySelector('#qr-container');
    qrContainer.innerHTML = '';
    qrCard.style.display = '';

    // Payload JSON : format attendu par l'app Android
    const payload = JSON.stringify({
      token,
      url_local:  urlLocal  || '',
      url_remote: urlRemote || '',
    });

    // Charger la lib QR dynamiquement
    if (!window.QRCode) {
      await new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = QR_LIB; s.onload = resolve; s.onerror = reject;
        document.head.appendChild(s);
      });
    }

    new window.QRCode(qrContainer, {
      text: payload,
      width:  240,
      height: 240,
      colorDark:  '#000000',
      colorLight: '#ffffff',
      correctLevel: window.QRCode.CorrectLevel.M,
    });

    qrCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

customElements.define('tigertag-qr-panel', TigerTagQrPanel);
console.info('%c TigerTag QR Panel %c v1.0 ',
  'background:#1D9E75;color:#fff;font-weight:500;padding:2px 6px;border-radius:3px 0 0 3px',
  'background:#eee;color:#333;padding:2px 6px;border-radius:0 3px 3px 0');

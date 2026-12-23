// Bobines : 1 unité = 100 mm, axe de rotation = X.
import * as THREE from 'three';
import * as T from './textures.js';
import { glassMeshes } from './parts.js';
import { body, mountFor, flange } from './bodies.js';

export const R_OUT = 1.0, R_CORE = 0.495, R_FULL = 0.93, HALF = 0.29;
const phys = o => new THREE.MeshPhysicalMaterial(o);

export const radiusFor = w => Math.sqrt(R_CORE ** 2 + Math.max(0, Math.min(1, w / 1000)) * (R_FULL ** 2 - R_CORE ** 2));

// hauteur du centre d'une bobine posée sur deux barres écartées de 2 × half
export const liftOn = (radius, half, bar) => Math.sqrt((radius + bar) ** 2 - half ** 2);

const coreMat = phys({ map: T.kraftMap, roughness: 0.9, side: THREE.DoubleSide });
const strapMat = phys({ color: 0x0d0d0e, roughness: 0.55 });
// Puce TigerTag : pastille ronde de 25 mm, noire, avec le logo officiel
const logo = await T.image('assets/logo_tigertag.svg');
const tagMat = phys({ roughness: 0.32, clearcoat: 0.4, clearcoatRoughness: 0.2, map: T.label(512, 512, c => {
  c.fillStyle = '#0b0b0d'; c.fillRect(0, 0, 512, 512); c.strokeStyle = '#2a2b2f'; c.lineWidth = 10; c.beginPath(); c.arc(256, 256, 249, 0, 7); c.stroke();
  if (logo) { const w = 392, h = w * logo.height / logo.width; c.drawImage(logo, 256 - w / 2, 262 - h / 2, w, h); }
}) });
const dimMat = phys({ color: 0x8b8f8e, roughness: 0.95, side: THREE.DoubleSide }), dimClear = phys({ color: 0x8b8f8e, roughness: 0.9, transparent: true, opacity: 0.18, depthWrite: false }); // bobine grisée
const TAG_R = 0.125, tagGeo = new THREE.CircleGeometry(TAG_R, 56), tabGeo = new THREE.BoxGeometry(0.008, 0.29, 0.28);

// ── Bobinage ────────────────────────────────────────────────────────────────
function winding(r, colors) {
  const pos = [], nor = [], uv = [], col = [], idx = [], N = 128, cs = (colors || ['#ffffff']).map(c => new THREE.Color(c)), k = new THREE.Color();
  const shade = t => { const x = ((t % 1) + 1) % 1 * cs.length, i = Math.floor(x); return k.copy(cs[i]).lerp(cs[(i + 1) % cs.length], x - i); };
  function grid(M, f) {
    const o = pos.length / 3;
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
      const a = i / N * Math.PI * 2, [x, rr, nx, nr, v, t] = f(j / M, i / N), cy = Math.cos(a), sz = Math.sin(a);
      pos.push(x, cy * rr, sz * rr); nor.push(nx, cy * nr, sz * nr); uv.push(i / N, v); shade(t); col.push(k.r, k.g, k.b, 1);
    }
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const a = o + j * (N + 1) + i, b = a + N + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  const c = 0.02;
  // la dernière couche n'est jamais parfaitement plate
  const wob = (s, u) => 0.006 * Math.sin(s * 9 + u * 6.283) + 0.004 * Math.sin(s * 23 - u * 12.566);
  grid(24, (s, u) => { const x = (s * 2 - 1) * (HALF - c); return [x, r + wob(s, u) - 0.006, 0, 1, x / 0.6, s * 0.9 + u * 0.1]; });
  for (const g of [-1, 1]) {
    grid(5, (s, u) => { const A = g < 0 ? 1 - s : s, ang = A * Math.PI / 2; return [g * (HALF - c + Math.sin(ang) * c), r - 0.006 - c + Math.cos(ang) * c + wob(g < 0 ? 0 : 1, u) * (1 - A), g * Math.sin(ang), Math.cos(ang), g * (HALF + ang * c) / 0.6, r * 1.7 + u * 0.1]; });
    grid(8, (s, u) => { const rr = g < 0 ? R_CORE + s * (r - c - 0.006 - R_CORE) : r - c - 0.006 - s * (r - c - 0.006 - R_CORE); return [g * HALF, rr, g, 0, rr / 0.6, rr * 1.7 + u * 0.1]; });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx);
  return g;
}
function filamentMat(d) {
  const silk = /silk/i.test(d.material), petg = d.material === 'PETG', asa = d.material === 'ASA';
  return phys({
    color: d.colors ? 0xffffff : d.color, vertexColors: true, map: T.strandMap, normalMap: T.strandNormal, side: THREE.DoubleSide,
    normalScale: new THREE.Vector2(0.9, 0.9), roughness: silk ? 0.24 : petg ? 0.2 : asa ? 0.5 : 0.34, metalness: silk ? 0.45 : 0,
    clearcoat: silk ? 0.5 : petg ? 0.6 : 0.12, clearcoatRoughness: 0.22,
  });
}
function strapGeo(r) { // collier noir autour d'une recharge
  const s = new THREE.Shape(), o = (p, x, y, e) => { p.moveTo(-x, y[0]); p.lineTo(x, y[0]); p.lineTo(x, y[1] - e); p.quadraticCurveTo(x, y[1], x - e, y[1]); p.lineTo(-x + e, y[1]); p.quadraticCurveTo(-x, y[1], -x, y[1] - e); p.closePath(); };
  o(s, HALF + 0.022, [R_CORE - 0.055, r + 0.02], 0.05);
  const h = new THREE.Path(); o(h, HALF + 0.004, [R_CORE - 0.035, r + 0.003], 0.03); s.holes.push(h);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.13, bevelEnabled: false, curveSegments: 6 }); g.translate(0, 0, -0.065);
  return g;
}
const tube = (r, w, mat) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 80, 1, true).rotateZ(Math.PI / 2), mat); m.userData.own = true; m.castShadow = m.receiveShadow = true; return m; };
const rimGeo = new THREE.RingGeometry(R_CORE - 0.04, R_CORE, 80).rotateY(Math.PI / 2);

export class Spool {
  constructor(data) {
    this.data = { ...data };
    this.group = new THREE.Group();     // position dans l'atelier
    this.body = new THREE.Group();      // tourne autour de l'axe
    this.body.rotation.x = T.rnd() * 6.28;
    this.group.add(this.body);
    this.mat = filamentMat(this.data);
    this.proxy = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 0.7, 20).rotateZ(Math.PI / 2)); // cible de clic, jamais dessinée
    this.proxy.visible = false; this.proxy.userData.spool = this;
    this.group.add(this.proxy);
    this.build();
  }
  // une recharge n'entre dans l'AMS que montée sur ses disques Masterspool
  get flanged() { return !body(this.data.body).refill || this.data.slot.startsWith('ams'); }
  get radius() { return this.flanged ? R_OUT : radiusFor(this.data.weight); }
  build() {
    this.body.traverse(m => { if (m.userData.own) m.geometry.dispose(); const k = glassMeshes.indexOf(m); if (k >= 0) glassMeshes.splice(k, 1); });
    this.body.clear(); this.halves = [];
    const put = (p, g, m, own) => { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; q.userData.own = own; p.add(q); return q; };
    const r = radiusFor(this.data.weight), b = body(this.data.body), f = this.flanged && flange(b.refill ? mountFor(this.data.brand).id : b.id), wide = HALF * 2 + 0.02, kraft = !f || f.kraft || b.refill;
    if (this.data.weight > 5) put(this.body, winding(r, this.data.colors), this.mat, true);
    if (kraft) { // noyau en carton : recharge, bobine en carton ou masterspool
      this.body.add(tube(R_CORE, wide, coreMat), tube(R_CORE - 0.04, wide, coreMat));
      for (const s of [-1, 1]) put(this.body, rimGeo, coreMat).position.x = s * (HALF + 0.01);
    }
    if (f) {
      const see = m => { if (f.clear) { m.castShadow = false; m.renderOrder = 2; glassMeshes.push(m); } return m; };
      for (const s of [-1, 1]) { // deux moitiés, comme un vrai masterspool
        const h = new THREE.Group(); this.body.add(h); this.halves.push(h);
        for (const [g, m] of f.parts) { const q = see(put(h, g, m)); q.position.x = s * (HALF + 0.03); if (s < 0) q.rotation.y = Math.PI; }
        for (const [rad, mat] of [[f.hub, b.type === 'cardboard' || f.carton ? coreMat : f.plain], ...(kraft ? [] : [[R_CORE, f.plain]])]) { const t = see(tube(rad, HALF + 0.025, mat)); t.userData.own = true; t.position.x = s * (HALF + 0.025) / 2; h.add(t); }
      }
    } else {
      for (let i = 0; i < 4; i++) { const p = new THREE.Group(); p.rotation.x = (i + 0.5) * Math.PI / 2; put(p, strapGeo(r), strapMat, true); this.body.add(p); }
    }
    this.tag(f); if (this.dimmed) { this.dimmed = false; this.dim(true); }
  }
  dim(on) { // grise la bobine, ou lui rend ses couleurs
    if (on === !!this.dimmed) return; this.dimmed = on;
    this.body.traverse(m => { if (!m.isMesh) return; if (on) { m.userData.mat = m.material; m.material = m.material.transparent ? dimClear : dimMat; } else if (m.userData.mat) { m.material = m.userData.mat; delete m.userData.mat; } });
  }
  // une puce par face quand la bobine est jumelée ; sur une recharge nue, sur la languette du support carton glissé dans le noyau
  tag(f) {
    [1, -1].slice(0, this.data.tags).forEach(s => {
      const g = new THREE.Group(), r = f ? f.hub + TAG_R + 0.015 : R_CORE - 0.18, a = f ? f.tagAt : Math.PI / 2, x = HALF + (f ? 0.051 : 0.021);
      if (!f) { const t = new THREE.Mesh(tabGeo, coreMat); t.position.set(s * (HALF + 0.014), r, 0); t.castShadow = true; g.add(t); }
      const q = new THREE.Mesh(tagGeo, tagMat); q.position.set(s * x, Math.sin(a) * r, -s * Math.cos(a) * r); q.rotation.y = s * Math.PI / 2; q.receiveShadow = true; g.add(q); (f ? this.halves[s > 0 ? 1 : 0] : this.body).add(g);
    });
  }
  // nouvelles données lues dans HA ; redessine seulement si l'aspect change
  update(d) {
    const look = o => JSON.stringify([o.color, o.colors, o.weight, o.body, o.tags, o.brand, String(o.slot).startsWith('ams')]), old = look(this.data); Object.assign(this.data, d);
    if (look(this.data) === old) return false; this.mat.dispose(); this.mat = filamentMat(this.data); this.build(); return true;
  }
  open(k) { this.halves.forEach((h, i) => { h.position.x = (i ? 1 : -1) * k; }); } // écarte les deux moitiés
}

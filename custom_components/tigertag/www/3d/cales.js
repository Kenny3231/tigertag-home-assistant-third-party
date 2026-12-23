// Emplacement bloqué : une cale rayée de la taille d'une bobine, posée sur les barres et fermée par un cadenas.
import * as THREE from 'three';
import * as T from './textures.js';
import { M, ROD, phys, reg, box } from './parts.js';
import { liftOn } from './spool.js';

const R = 0.84, HW = 0.25, INK = '#17181a', SUN = '#f5b915';
const profile = [[0.3, -HW], [R - 0.07, -HW], [R, -HW + 0.06], [R, HW - 0.06], [R - 0.07, HW], [0.3, HW]].map(p => new THREE.Vector2(...p));
const TURNS = 11, stripes = T.label(160, 168, (c, w, h) => { c.fillStyle = SUN; c.fillRect(0, 0, w, h); c.fillStyle = INK; for (const x of [-w, 0, w]) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + w / 2, h); c.lineTo(x + w * 1.5, 0); c.lineTo(x + w, 0); c.fill(); } }); // une rayure par motif, raccord parfait
stripes.wrapS = THREE.RepeatWrapping; stripes.repeat.x = TURNS;
const face = T.label(512, 512, (c, w) => { // flanc : disque sombre cerclé de jaune, cadenas au centre
  const m = w / 2; c.fillStyle = INK; c.fillRect(0, 0, w, w); c.strokeStyle = SUN; c.lineWidth = 30; c.beginPath(); c.arc(m, m, m * 0.84, 0, 7); c.stroke();
  c.lineWidth = 34; c.beginPath(); c.arc(m, m - 42, 62, Math.PI, 0); c.lineTo(m + 62, m); c.moveTo(m - 62, m - 42); c.lineTo(m - 62, m); c.stroke(); c.fillStyle = SUN; c.beginPath(); c.roundRect(m - 105, m - 12, 210, 160, 22); c.fill(); c.fillStyle = INK; c.beginPath(); c.arc(m, m + 52, 24, 0, 7); c.fill(); c.fillRect(m - 9, m + 55, 18, 54);
});
const tread = phys({ map: stripes, roughness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.4 }), side = phys({ map: face, roughness: 0.5 }), brass = phys({ color: 0xd9a53a, metalness: 1, roughness: 0.28 });
export function buildBlock(half) { // origine : milieu des deux barres ; l'avant regarde +z
  const g = new THREE.Group(), y = liftOn(R, half, ROD), add = (geo, mat, x, py, z) => { const m = reg(new THREE.Mesh(geo, mat)); m.position.set(x, py, z); g.add(m); return m; };
  add(new THREE.LatheGeometry(profile, 56).rotateZ(-Math.PI / 2), tread, 0, y, 0);
  for (const s of [-1, 1]) add(new THREE.CircleGeometry(R - 0.07, 48), side, s * (HW + 0.002), y, 0).rotation.y = s * Math.PI / 2;
  const z = R + 0.09, lock = box(g, brass, 0.36, 0.3, 0.15, 0, y - 0.1, z, 0.045); lock.name = 'cadenas'; // face à la pièce, là où l'on voit la tranche des bobines
  add(new THREE.TorusGeometry(0.115, 0.032, 12, 28, Math.PI), M.steel, 0, y + 0.11, z); for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.032, 0.032, 0.09, 12), M.steel, s * 0.115, y + 0.07, z);
  add(new THREE.CylinderGeometry(0.036, 0.036, 0.01, 20).rotateX(Math.PI / 2), M.black, 0, y - 0.075, z + 0.074); box(g, M.black, 0.026, 0.09, 0.01, 0, y - 0.13, z + 0.074, 0);
  return g;
}

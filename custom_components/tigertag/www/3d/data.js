// Jeu d'essai, affiché hors de Home Assistant. Dans HA, ha.js le remplace par les vrais racks et les vraies bobines (lecture seule).
// Aménagement de départ, modifiable avec « Aménager ». printer et ams : clés de printers.js et ams.js ; mount : 'cote' ou 'etagere' ; ext : support de bobine externe
// racks : type = une famille de racks.js ; levels / positions / depths : les mêmes champs que TigerTag
// on : 'sol', l'id d'un meuble (posé dessus, ou au mur au-dessus pour un mural) ou l'id d'un autre rangement (empilé)
export const LAYOUT = { furniture: [{ id: 'principal', type: 'etabli' }, { id: 'f1', type: 'table' }], printers: [{ id: 'm1', on: 'principal', printer: 'p2s', ams: ['ams2'], mount: 'cote', ext: true }, { id: 'm2', on: 'f1', printer: 'a1', ams: [], mount: 'cote', ext: true }], racks: [
  { id: 'bureau', name: 'Bureau', type: 'mural', levels: 1, positions: 20, depths: 1, locked: ['0:17:0'], on: 'principal' },
  { id: 'box2', name: 'Box2', type: 'boite', levels: 1, positions: 5, depths: 1, temp: 13.8, hum: 33, on: 'principal' },
  { id: 'box1', name: 'Box1', type: 'armoire', levels: 3, positions: 5, depths: 3, temp: 13.8, hum: 26, on: 'sol' },
], order: ['box1', 'f1'],
  // appareils : x depuis le milieu du meuble, z vers l'avant ; turn en degrés ; 'mur' : x et y sur le mur
  blue: true, gear: [
    { id: 'g20', type: 'led', on: 'mur', only: 'maker', x: 0, y: 17.2, w: 17, led: { color: '#23c8ff', fx: 'fixe', k: 0.5 } },
    { id: 'g1', type: 'scale', on: 'principal', x: 2, z: 1.3, turn: -35 }, { id: 'g2', type: 'podmini', on: 'principal', x: 8.1, z: 1.7, turn: -45 }, { id: 'g3', type: 'spool', on: 'principal', x: -0.3, z: 1.6, turn: -20 },
    { id: 'g4', type: 'touch', on: 'principal', x: 4.4, z: 2.3, turn: -15 }, { id: 'g5', type: 'nuancier', on: 'mur', x: 0, y: 21.6, w: 9 }, { id: 'g6', type: 'lampe', on: 'f1', x: 4.6, z: -2.6, turn: 0 }, { id: 'g7', type: 'tapis', on: 'f1', x: 3.4, z: 1.5, turn: 0 }, { id: 'g8', type: 'benchy', on: 'f1', x: 1.4, z: 2.2, turn: -30 },
  ] };

const R = (rack, position, level = 0, depth = 0) => `${rack}:${level}:${position}:${depth}`;
// tags : puces TigerTag posées, 2 (jumelles, une par face), 1 ou 0
// body : support de bobine, identifiant du catalogue TigerTag (container_id dans l'intégration)
export const SPOOLS = [
  { id: 's1',  tags: 2, name: 'Emerald Green', brand: 'Rosa3D', material: 'PLA',      color: '#0b6b52', weight: 1000, body: 'custom_no_masterspool', slot: R('bureau', 2),  nozzle: '195–225', bed: '45–65' },
  { id: 's2',  tags: 2, name: 'White',         brand: 'Rosa3D', material: 'PETG',     color: '#e9eaea', weight: 750,  body: 'rosa3d_masterspool_white',   slot: R('bureau', 3),  nozzle: '220–250', bed: '70–85' },
  { id: 's3',  tags: 1, name: 'Test',          brand: 'Rosa3D', material: 'PLA',      color: '#d8261c', weight: 339,  body: 'anycubic_black',   slot: R('bureau', 5),  nozzle: '195–225', bed: '45–65' },
  { id: 's4',  tags: 2, name: 'White',         brand: 'Rosa3D', material: 'PLA',      color: '#f0f0ec', weight: 1000, body: 'custom_no_masterspool', slot: R('bureau', 7),  nozzle: '195–225', bed: '45–65' },
  { id: 's5',  tags: 2, name: 'Karmin Red',    brand: 'Rosa3D', material: 'PLA',      color: '#a80d1c', weight: 587,  body: 'rosa3d_masterspool_white',   slot: R('bureau', 10), nozzle: '195–225', bed: '45–65' },
  { id: 's6',  tags: 2, name: 'Aurora',        brand: 'Rosa3D', material: 'PLA Silk', color: '#1fa37c', colors: ['#12a079', '#2b5fae', '#a3216b'], weight: 750, body: 'custom_no_masterspool', slot: R('bureau', 12), nozzle: '205–235', bed: '50–65' },
  { id: 's7',  tags: 2, name: 'Karmin Red',    brand: 'Rosa3D', material: 'PLA',      color: '#a80d1c', weight: 770,  body: 'custom_no_masterspool', slot: 'ams:m2:ext:0',    nozzle: '195–225', bed: '45–65' },
  { id: 's8',  tags: 2, name: 'Black',         brand: 'Rosa3D', material: 'PLA',      color: '#17181a', weight: 750,  body: 'rosa3d_masterspool_white',   slot: R('box2', 4),    nozzle: '195–225', bed: '45–65' },
  { id: 's9',  tags: 2, name: 'Gold',          brand: 'Rosa3D', material: 'PLA Silk', color: '#c08a1c', weight: 616,  body: 'custom_no_masterspool', slot: R('box1', 0, 0, 0), nozzle: '205–235', bed: '50–65' },
  { id: 's10', tags: 1, name: 'White',         brand: 'eSun',   material: 'PLA',      color: '#efefef', weight: 1000, body: 'esun_epla_carton', slot: R('box1', 3, 0, 2), nozzle: '205–225', bed: '45–60' },
  { id: 's11', tags: 2, name: 'Black',         brand: 'Rosa3D', material: 'ASA',      color: '#121315', weight: 1000, body: 'custom_no_masterspool', slot: R('box1', 2, 1, 0), nozzle: '230–260', bed: '70–110' },
  { id: 's12', tags: 2, name: 'Winter White',  brand: 'Rosa3D', material: 'PLA',      color: '#e4ecf0', weight: 324,  body: 'rosa3d_masterspool_white',   slot: 'table:g1',      nozzle: '195–225', bed: '45–65' },
  { id: 's13', tags: 0, name: 'White',         brand: 'Rosa3D', material: 'PLA',      color: '#f0f0ec', weight: 1000, body: 'custom_no_masterspool', slot: 'table:principal:0:0',       nozzle: '195–225', bed: '45–65' },
  // L'AMS de la capture contient quatre bobines sans TigerTag : poids inventés pour la démo.
  { id: 'a1',  tags: 0, name: 'Blanc jade',    brand: 'Bambu Lab', material: 'PLA',   color: '#f4f4f2', weight: 640,  body: 'bambu_grey',  slot: 'ams:m1:0:0', nozzle: '190–230', bed: '35–60', fake: true },
  { id: 'a2',  tags: 0, name: 'Gris',          brand: 'Bambu Lab', material: 'PETG',  color: '#a9abad', weight: 820,  body: 'bambu_grey',  slot: 'ams:m1:0:1', nozzle: '230–260', bed: '65–75', fake: true },
  { id: 'a3',  tags: 0, name: 'Blanc',         brand: 'Bambu Lab', material: 'PETG',  color: '#ffffff', weight: 410,  body: 'bambu_grey',  slot: 'ams:m1:0:2', nozzle: '230–260', bed: '65–75', fake: true },
  { id: 'a4',  tags: 0, name: 'Blanc cassé',   brand: 'Bambu Lab', material: 'PLA',   color: '#f3ead6', weight: 930,  body: 'bambu_grey',  slot: 'ams:m1:0:3', nozzle: '190–230', bed: '35–60', fake: true },
];
export const CAPACITY = 1000, LOW_STOCK = 350;

// Profil TigerSquad fictif. tier : bronze, silver, gold ou platinum ; photo : fichier ou adresse, null pour l'initiale du pseudo
export const SQUAD = { name: 'Demo', tier: 'gold', xp: 1280, photo: 'assets/profil-demo.webp' };

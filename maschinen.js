// Verbindet code/druckerei.js (animierte Maschinen) mit dem Spiel. scene.js fragt window.Maschinen ab.
// Lädt das Modul nicht (alter Browser, kein Netz), zeichnet scene.js einfache eigene Modelle.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { FdmPrinter, ResinPrinter, RobotArm, Conveyor } from './code/druckerei.js';

const TAU = Math.PI * 2, SEG = 168, LAYER = .0025;   // wie in druckerei.js
const klemm = (x, a, b) => Math.min(b, Math.max(a, x));

// Gedruckt werden die Produkte des Spiels. teil: { mesh, h, rx, rz, runden } in Maßen des Modells
function werkstueck(teil, schichten) {
  const item = new THREE.Group(), f = teil.runden / schichten; item.add(teil.mesh);
  item.userData = { name: teil.name, layers: schichten, total: schichten * SEG, reveal() {}, pt: (l, s) => { const a = (l + s / SEG) * f * TAU; return [teil.rx * Math.cos(a), teil.rz * Math.sin(a)]; } };
  return item;
}
// Das Netz des Produkts gehört scene.js und wird nicht freigegeben, nur das Filament-Knäuel
function leere(m) {
  if (m.item) { m.item.removeFromParent(); if (m.mess) m.mess.mesh.geometry.dispose(); }
  m.item = m.mess = null; m.state = 'idle';
}

class Fdm extends FdmPrinter {
  clear() { leere(this); }
  start(teil) {
    this.clear(); this.item = werkstueck(teil, Math.max(4, Math.round(teil.h / LAYER)));
    this.item.position.set(this.cx, this.kit.bedTop, this.cz); this.part.bed.add(this.item); this.p = 0; this.state = 'approach'; return this;
  }
  // Führt die Maschine zum Druckfortschritt des Spiels (fort 0 bis 1) und nutzt dafür ihr eigenes Tempo
  folge(fort, fehl, dt) {
    if (!this.item) return;
    const u = this.item.userData; this.speed = 5;
    if (fehl && (this.state === 'approach' || this.state === 'print')) { this.p = fort * u.total; this.state = 'print'; this.fail(); }
    if (this.state === 'print') this.speed = klemm((fort * u.total - this.p) / (SEG * .45 * dt), 0, u.layers * 2.6);
    this.update(dt);
  }
  // Oberkante der fertigen Schichten über dem Boden, in Maßen des Modells
  get bettHoehe() { return this.kit.bedTop - this.kit.floor; }
  get ablageort() { return new THREE.Vector3(this.home.bed.x + .085 + this.cx, this.bettHoehe, this.cz); }
}

class Harz extends ResinPrinter {
  clear() { leere(this); }
  start(teil) {
    this.clear(); this.h = teil.h; this.item = werkstueck(teil, teil.stufen);
    this.item.rotation.x = Math.PI; this.item.position.set(this.kit.cx, this.kit.plate, 0); this.part.lift.add(this.item); this.p = 0; this.state = 'down'; return this;
  }
  depth() { const n = this.item.userData.layers; return this.kit.tank + .005 + Math.min(n, Math.floor(this.p) + 1) / n * this.h - this.kit.plate; }
  folge(fort, fehl, dt) {
    if (fehl) return;
    this.speed = 5;
    if (this.item && this.state === 'print') this.speed = klemm((fort * this.item.userData.layers - this.p) / (.8 * dt), 0, this.item.userData.layers * 1.5);
    this.update(dt);
  }
  get bettHoehe() { return this.kit.tank + .02 - this.kit.floor; }
  get ablageort() { return new THREE.Vector3(this.kit.cx, this.kit.plate - this.kit.floor, 0); }
}

const M = window.Maschinen = {
  version: 0, fein: false, modelle: {}, stoffe: [],
  drucker(art, fein, farbe) { const n = { mini: 'fdm_drucker', harz: 'resin_drucker' }[art]; return new ({ mini: Fdm, harz: Harz }[art])(M.modelle[fein && M.fein ? n : n + '_leicht'], art === 'mini' ? { color: farbe } : { color: '#b9a7d6' }); },
  arm: fein => new RobotArm(M.modelle[fein && M.fein ? 'roboterarm' : 'roboterarm_leicht']),
  band: () => new Conveyor(),
  licht(hell) { for (const m of M.stoffe) m.envMapIntensity = hell; },
};

// Metall braucht eine Umgebung zum Spiegeln. Nur für diese Modelle, der Rest des Spiels behält sein Licht.
M.umgebung = ren => { const p = new THREE.PMREMGenerator(ren), t = p.fromScene(new RoomEnvironment(ren), .04).texture; for (const m of M.stoffe) { m.envMap = t; m.needsUpdate = true; } M.env = t; p.dispose(); };

const lader = new GLTFLoader();
// Texturen als <img> laden: klappt auch dort, wo fetch auf blob: gesperrt ist
lader.register(parser => { parser.textureLoader = new THREE.TextureLoader(parser.options.manager); return { name: 'druckerei_bilder' }; });
const hole = namen => Promise.all(namen.map(async n => {
  const g = (await lader.loadAsync(`modelle/${n}.glb`)).scene;
  g.traverse(o => { if (o.isMesh && !M.stoffe.includes(o.material)) { if (M.env) o.material.envMap = M.env; M.stoffe.push(o.material); } });
  M.modelle[n] = g;
}));
const NAMEN = ['fdm_drucker', 'resin_drucker', 'roboterarm'];
try {
  await hole(NAMEN.map(n => n + '_leicht')); M.version = 1;
  // Volle Modelle nur am Computer, und scene.js nutzt sie nur bei wenigen Maschinen
  if (!matchMedia('(pointer: coarse)').matches && innerWidth > 900) { await hole(NAMEN); M.fein = true; M.version = 2; }
} catch (e) { console.warn('Maschinenmodelle nicht geladen', e); }

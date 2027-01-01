// Druckerei-Baukasten für Three.js: FDM-Drucker, Resin-Drucker, Roboterarm, Förderband.
// Jede Maschine hat .object (in die Szene hängen) und .update(dt) (jeden Frame aufrufen, dt in Sekunden).
// Boden ist y = 0, Vorderseite zeigt nach +x. Maße: ein Drucker ist rund 1 Einheit hoch.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
// Profil aus Stützpunkten [Höhe 0..1, Radius]
const profile = (pts) => (a, t) => {
  let i = 0; while (i < pts.length - 2 && t > pts[i + 1][0]) i++;
  const [t0, r0] = pts[i], [t1, r1] = pts[i + 1];
  return r0 + (r1 - r0) * clamp((t - t0) / (t1 - t0));
};

/* ------------------------------------------------------------------ Druckobjekte
   h = Höhe, r(a, t) = Radius bei Winkel a und relativer Höhe t, open = innen hohl,
   grip = relative Höhe, an der der Roboter zugreift. Neue Objekte einfach ergänzen. */
export const OBJEKTE = {
  Vase: { h: .125, open: true, grip: .45, r: (a, t) => (.03 + .017 * Math.sin(t * 3.6 + .35) + .008 * t * t) * (1 + .09 * Math.cos(6 * (a + t * 1.5))) },
  Rakete: { h: .15, grip: .52, r: (a, t) => {
    const b = t < .62 ? .021 + .006 * Math.sin(t / .62 * Math.PI) : .021 * Math.sqrt(Math.max(.004, 1 - ((t - .62) / .38) ** 2));
    const d = Math.abs(((a / TAU * 3) % 1 + 1) % 1 - .5) * 2;
    return b + .03 * (1 - smooth(.08, .42, t)) * (d < .12 ? 1 : 0); } },
  Zahnrad: { h: .045, grip: .6, r: (a) => .043 + .008 * smooth(-.35, .35, Math.cos(14 * a)) },
  Dame: { h: .135, grip: .5, r: profile([[0, .034], [.07, .034], [.1, .027], [.14, .029], [.2, .018], [.55, .011], [.64, .012], [.66, .021], [.69, .021], [.71, .013], [.86, .022], [.88, .017], [.93, .009], [.97, .009], [1, .003]]) },
  Turm: { h: .11, grip: .48, r: (a, t) => t > .9 && Math.cos(6 * a) < -.3 ? .017 : profile([[0, .034], [.09, .034], [.13, .026], [.18, .028], [.25, .019], [.66, .016], [.7, .024], [.9, .025], [1, .025]])(a, t) },
  Kristall: { h: .12, grip: .42, r: (a, t) => { const s = TAU / 6, k = Math.cos(s / 2) / Math.cos((((a + t * .5) % s) + s) % s - s / 2); return k * profile([[0, .018], [.45, .037], [.7, .03], [1, .002]])(a, t); } },
};

const SEG = 168, LAYER = .0025, IDX = 15;      // Segmente je Schicht, Schichthöhe, Eckpunkte je Segment
const cache = {};
function printGeometry(name) {
  if (!cache[name]) {
    const o = OBJEKTE[name], layers = Math.round(o.h / LAYER), v = [];
    const pt = (l, s) => { const a = s / SEG * TAU, r = o.r(a, (l + .5) / layers); return [r * Math.cos(a), r * Math.sin(a)]; };
    const quad = (...p) => v.push(...p[0], ...p[1], ...p[2], ...p[2], ...p[1], ...p[3]);
    for (let l = 0; l < layers; l++) for (let s = 0, y = l * LAYER, i = .965; s < SEG; s++) {
      const [a, b] = pt(l, s), [c, d] = pt(l, s + 1), m = y + LAYER / 2, t = y + LAYER, k = o.open && l > 1 ? .9 : 0;
      quad([a * i, y, b * i], [a, m, b], [c * i, y, d * i], [c, m, d]);
      quad([a, m, b], [a * i, t, b * i], [c, m, d], [c * i, t, d * i]);
      v.push(a * i, t, b * i, a * k, t, b * k, c * i, t, d * i);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
    cache[name] = { geometry: g, layers, pt };
  }
  return cache[name];
}
// Ein Druckobjekt. userData: name, grip (Griffhöhe), gripRadius
function makeItem(name, material) {
  const { geometry, layers, pt } = printGeometry(name), o = OBJEKTE[name], g = new THREE.BufferGeometry();
  for (const k in geometry.attributes) g.setAttribute(k, geometry.attributes[k]);   // Daten werden geteilt
  const mesh = new THREE.Mesh(g, material), item = new THREE.Group();
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; item.add(mesh);
  let r = 0; for (let i = 0; i < 48; i++) r = Math.max(r, o.r(i / 48 * TAU, o.grip));
  item.userData = { name, grip: o.grip * o.h, gripRadius: r, layers, pt, total: layers * SEG, reveal: (n) => g.setDrawRange(0, Math.floor(n) * IDX) };
  item.userData.reveal(0); return item;
}
function instance(source) {
  const model = source.clone(true), part = {}; let kit;
  model.traverse((o) => { if (o.userData.kit) kit = o.userData.kit; if (o.name) part[o.name] = o; if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  const object = new THREE.Group(); model.position.y = -kit.floor; object.add(model);
  return { object, model, part, kit };
}
const dispose = (o) => { o.removeFromParent(); o.traverse((m) => m.geometry?.dispose()); };

/* ------------------------------------------------------------------ FDM-Drucker
   state: idle | approach | print | fail | failed | park | ready */
export class FdmPrinter {
  constructor(gltfScene, { color = '#ff7a12', speed = 1 } = {}) {
    Object.assign(this, instance(gltfScene)); this.speed = speed; this.state = 'idle'; this.p = 0; this.item = null;
    this.onFinish = this.onFail = null;
    const { part: P, kit: K } = this; this.home = {}; for (const n of ['gantry', 'head', 'bed']) this.home[n] = P[n].position.clone();
    this.material = new THREE.MeshStandardMaterial({ color, roughness: .42, side: THREE.DoubleSide });
    this.tip = new THREE.Vector3(...K.tip); this.foot = new THREE.Vector3(...K.foot);
    this.cx = .015; this.cz = .003; this.pos = { x: .085, y: .05, z: .15 };
    this.glow = new THREE.Mesh(new THREE.SphereGeometry(.0034, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffd27a' })); this.glow.position.copy(this.tip); P.head.add(this.glow);
    this.filament = new THREE.Mesh(new THREE.BufferGeometry(), this.material); this.filament.frustumCulled = false; this.filament.castShadow = true; this.model.add(this.filament);
    this.pose();
  }
  get progress() { return this.item ? this.p / this.item.userData.total : 0; }
  start(name = 'Vase') {
    this.clear(); this.item = makeItem(name, this.material); this.item.position.set(this.cx, this.kit.bedTop, this.cz);
    this.part.bed.add(this.item); this.p = 0; this.state = 'approach'; return this;
  }
  clear() { if (this.item) dispose(this.item); this.item = null; this.state = 'idle'; }
  // Fertiges Objekt übergeben. Der Aufrufer hängt es mit parent.attach(item) um.
  take() { const i = this.item; this.item = null; this.state = 'idle'; return i; }
  // Fehldruck auslösen: ab hier entsteht Filament-Spaghetti
  fail() {
    if (this.state !== 'print') return false;
    const h = Math.max(.012, this.layer * LAYER), pts = []; let a = Math.random() * TAU, r = .02;
    for (let i = 0; i < 260; i++) { a += .5 + Math.random() * 1.3; r = clamp(r + (Math.random() - .45) * .03, .004, .075); pts.push(new THREE.Vector3(r * Math.cos(a), .003 + h * (1 - r / .085) * (.25 + Math.random() * .95) + Math.random() * .02, r * Math.sin(a))); }
    this.mess = { pts, n: 0 }; const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 1560, .0022, 5);
    this.mess.mesh = new THREE.Mesh(g, this.material); this.mess.mesh.castShadow = true; g.setDrawRange(0, 0); this.item.add(this.mess.mesh); this.state = 'fail'; return true;
  }
  get layer() { return this.item ? Math.min(this.item.userData.layers, Math.floor(this.p / SEG) + 1) : 0; }
  target(x, z, y) { const hz = this.cz + z - this.tip.z; return { y: this.kit.bedTop + y - this.tip.y, z: hz, x: this.tip.x + this.kit.skew * hz - this.cx - x }; }
  nozzle() {
    const u = this.item.userData, l = Math.min(u.layers - 1, Math.floor(this.p / SEG)), s = this.p - l * SEG, i = Math.min(SEG - 1, Math.floor(s)), f = Math.min(1, s - i), [a, b] = u.pt(l, i), [c, d] = u.pt(l, i + 1);
    return this.target(a + (c - a) * f, b + (d - b) * f, (l + 1) * LAYER);
  }
  ease(t, dt) { const k = 1 - Math.exp(-dt * 5); let d = 0; for (const a in this.pos) { this.pos[a] += (t[a] - this.pos[a]) * k; d += Math.abs(t[a] - this.pos[a]); } return d < .004; }
  update(dt) {
    const v = this.speed, soft = dt * Math.max(1, v / 2);
    if (this.state === 'approach') { if (this.ease(this.nozzle(), soft)) this.state = 'print'; }
    else if (this.state === 'print') {
      const n = Math.min(this.item.userData.total, this.p + v * SEG * .45 * dt); this.part.spool.rotation.z -= (n - this.p) * .0011; this.p = n; Object.assign(this.pos, this.nozzle());
      if (n >= this.item.userData.total) this.state = 'park';
    } else if (this.state === 'fail') {
      const m = this.mess; m.n = Math.min(259, m.n + dt * 34 * Math.max(1, v / 2)); const q = m.pts[Math.floor(m.n)];
      m.mesh.geometry.setDrawRange(0, Math.floor(m.n / 259 * 1560) * 30); this.ease(this.target(q.x, q.z, this.layer * LAYER + .02), dt * 3); this.part.spool.rotation.z -= dt * 1.5;
      if (m.n >= 259) { this.state = 'failed'; this.onFail?.(this); }
    } else if (this.state === 'park' || this.state === 'failed') {
      const h = this.item.userData.layers * LAYER;
      if (this.ease({ x: .085, y: Math.min(.1, this.kit.bedTop + h + .07 - this.tip.y), z: .15 }, soft) && this.state === 'park') { this.state = 'ready'; this.onFinish?.(this); }
    }
    this.pose();
  }
  pose() {
    const { gantry, head, bed, spool } = this.part, H = this.home, q = this.pos;
    gantry.position.y = H.gantry.y + q.y; head.position.set(H.head.x + this.kit.skew * q.z, H.head.y, H.head.z + q.z); bed.position.x = H.bed.x + q.x;
    this.item?.userData.reveal(this.p); this.glow.visible = this.state === 'print' || this.state === 'fail';
    const e = new THREE.Vector3().copy(this.foot).add(head.position).add(gantry.position), s = spool.position, a = new THREE.Vector3(s.x + this.kit.R * .985, s.y, 0);
    const c = new THREE.CubicBezierCurve3(a, new THREE.Vector3(a.x + .01, a.y - .12, e.z * .1), new THREE.Vector3(e.x, e.y + .12, e.z), new THREE.Vector3(e.x, e.y - .012, e.z));
    this.filament.geometry.dispose(); this.filament.geometry = new THREE.TubeGeometry(c, 24, .0042, 7);
  }
}

/* ------------------------------------------------------------------ Resin-Drucker
   Objekt wächst kopfüber aus dem Harz. state: idle | down | print | up | ready */
export class ResinPrinter {
  constructor(gltfScene, { color = '#c9d3da', speed = 1, light = false, hood = true } = {}) {
    Object.assign(this, instance(gltfScene)); this.speed = speed; this.state = 'idle'; this.p = 0; this.item = null; this.y = 0; this.open = 0; this.hanging = true; this.onFinish = null;
    const M = this.model, K = this.kit;
    this.material = new THREE.MeshStandardMaterial({ color, roughness: .25, side: THREE.DoubleSide });
    const flat = (mat, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(.345, .485), mat); m.rotation.x = -Math.PI / 2; m.position.set(.038, y, 0); M.add(m); return m; };
    this.uv = flat(new THREE.MeshBasicMaterial({ color: '#8a5bff', transparent: true, opacity: 0, depthWrite: false }), K.tank + .003);
    flat(new THREE.MeshStandardMaterial({ color, transparent: true, opacity: .5, roughness: .05, depthWrite: false }), K.tank + .02).renderOrder = 1;
    if (light) { this.lamp = new THREE.PointLight('#8a5bff', 0, .9, 1.5); this.lamp.position.set(.04, K.tank + .07, 0); M.add(this.lamp); }
    if (hood) {
      const g = new THREE.BoxGeometry(.53, .67, .62), m = new THREE.MeshStandardMaterial({ color: '#ff8a1f', emissive: '#ff7a10', emissiveIntensity: .45, transparent: true, opacity: .26, roughness: .08, side: THREE.DoubleSide, depthWrite: false });
      this.hood = new THREE.Mesh(g, [m, m, m, new THREE.MeshBasicMaterial({ visible: false }), m, m]); this.hood.renderOrder = 2; this.hood.position.set(-.02, .185, 0);
      const edge = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: '#ffb469', transparent: true, opacity: .6 })); this.hood.add(edge); this.hoodParts = [m, edge.material]; M.add(this.hood);
    }
    this.pose();
  }
  get progress() { return this.item ? this.p / this.item.userData.layers : 0; }
  get layer() { return this.item ? Math.min(this.item.userData.layers, Math.floor(this.p) + 1) : 0; }
  start(name = 'Dame') {
    this.clear(); this.item = makeItem(name, this.material); this.item.rotation.x = Math.PI; this.item.position.set(this.kit.cx, this.kit.plate, 0);
    this.part.lift.add(this.item); this.p = 0; this.state = 'down'; return this;
  }
  clear() { if (this.item) dispose(this.item); this.item = null; this.state = 'idle'; }
  take() { const i = this.item; this.item = null; this.state = 'idle'; return i; }
  depth() { return this.kit.tank + .005 + Math.min(this.item.userData.layers, Math.floor(this.p) + 1) * LAYER - this.kit.plate; }
  update(dt) {
    const v = this.speed, go = (t, s) => { const d = t - this.y, m = s * dt * Math.max(1, v / 2); this.y += clamp(d, -m, m); return Math.abs(d) <= m; };
    this.open += clamp((this.state === 'ready' || this.state === 'idle' ? 1 : 0) - this.open, -dt * 1.6, dt * 1.6); this.expose = 0;
    if (this.state === 'down') { if (this.open <= 0 && go(this.depth(), .28)) this.state = 'print'; }
    else if (this.state === 'print') {
      this.p += dt * v * .8; const f = this.p % 1;
      if (this.p >= this.item.userData.layers) { this.p = this.item.userData.layers; this.state = 'up'; }
      else { this.expose = f < .6 ? 1 : 0; this.y = this.depth() + (f < .6 ? 0 : Math.sin((f - .6) / .4 * Math.PI) * .03 / Math.max(1, v / 2)); }
    } else if (this.state === 'up' && go(0, .28)) { this.state = 'ready'; this.onFinish?.(this); }
    this.pose();
  }
  pose() {
    this.part.lift.position.y = this.y; this.item?.userData.reveal((this.state === 'print' ? Math.floor(this.p) + 1 : this.p) * SEG);
    this.uv.material.opacity = (this.expose || 0) * .9; if (this.lamp) this.lamp.intensity = (this.expose || 0) * .5;
    if (this.hood) { const o = smooth(0, 1, this.open); this.hood.visible = o < .99; this.hood.position.y = .185 + o * .4; this.hoodParts[0].opacity = .26 * (1 - o); this.hoodParts[1].opacity = .6 * (1 - o); }
  }
}

/* ------------------------------------------------------------------ Roboterarm
   Fährt per inverser Kinematik. transfer() holt ein Objekt ab und legt es am Ziel ab. */
export class RobotArm {
  constructor(gltfScene, { scale = 1.7, speed = 1 } = {}) {
    Object.assign(this, instance(gltfScene)); this.scale = scale; this.object.scale.setScalar(scale); this.speed = speed; this.queue = []; this.busy = false;
    const q = this.kit.pivots, V = (a) => new THREE.Vector2(a[0], a[1]); this.J1 = V(q.link1); const l1 = V(q.link2).sub(this.J1), l2 = V(q.hand).sub(V(q.link2));
    this.L1 = l1.length(); this.L2 = l2.length(); this.a1 = l1.angle(); this.a2 = l2.angle(); this.T = V(this.kit.tcp).sub(V(q.hand));
    this.tcp = new THREE.Group(); this.tcp.position.set(0, this.kit.tcp[1] - q.gripper[1], 0); this.part.gripper.add(this.tcp);
    this.homePose = { yaw: 0, r: .62, h: .8, pitch: .1, roll: 0, grip: .05 }; this.q = { ...this.homePose }; this.pose();
  }
  // r = Abstand, h = Höhe (Szeneneinheiten), pitch: 0 = Greifer waagerecht, Pi/2 = nach oben
  pose() {
    const q = this.q, P = this.part, s = this.scale, d = q.pitch - Math.PI / 2, c = Math.cos(d), n = Math.sin(d);
    const x = q.r / s - (this.T.x * c - this.T.y * n) - this.J1.x, y = q.h / s + this.kit.floor - (this.T.x * n + this.T.y * c) - this.J1.y;
    const D = clamp(Math.hypot(x, y), Math.abs(this.L1 - this.L2) + .01, this.L1 + this.L2 - .001), dir = Math.atan2(y, x);
    const A1 = dir + Math.acos(clamp((this.L1 ** 2 + D * D - this.L2 ** 2) / (2 * this.L1 * D), -1, 1));
    const A2 = Math.atan2(D * Math.sin(dir) - this.L1 * Math.sin(A1), D * Math.cos(dir) - this.L1 * Math.cos(A1)), j1 = A1 - this.a1, j2 = A2 - this.a2;
    P.turntable.rotation.y = q.yaw; P.link1.rotation.z = j1; P.link2.rotation.z = j2 - j1; P.hand.rotation.z = d - j2; P.gripper.rotation.y = q.roll;
    const f = Math.asin(clamp((q.grip / s - .0235) / .09, -.2, .9)); P.fingerA.rotation.x = f; P.fingerB.rotation.x = -f;
  }
  move(to, time, then) { this.queue.push({ to, time, then }); return this; }
  local(v) { const p = this.object.worldToLocal(v.clone()).multiplyScalar(this.scale); return { yaw: Math.atan2(-p.z, p.x), r: Math.hypot(p.x, p.z), h: p.y }; }
  // printer: FdmPrinter oder ResinPrinter im Zustand "ready". to: Weltposition der Ablage (oder Funktion). onRelease(item) übernimmt das Objekt.
  transfer(printer, to, onRelease) {
    this.busy = true; const item = printer.item, u = item.userData, hang = !!printer.hanging, pitch = hang ? 0 : -.6, open = u.gripRadius + .035, hold = u.gripRadius * .97;
    item.updateWorldMatrix(true, false); const A = this.local(item.localToWorld(new THREE.Vector3(0, u.grip, 0))), B = this.local(to.clone()); B.h += u.grip + .002;
    const off = (p, d) => ({ ...p, r: p.r - d * Math.cos(pitch), h: p.h - d * Math.sin(pitch) }), roll = hang ? Math.PI : 0, far = off(B, .2);
    this.move({ ...off(A, .24), pitch, grip: open, roll: 0 }, 1.3).move(A, .6)
      .move({ grip: hold }, .35, () => { printer.take(); this.tcp.attach(item); })
      .move({ h: A.h + (hang ? -.03 : .03) }, .3).move(off(A, .26), .6)
      .move({ yaw: B.yaw, r: B.r - .06, h: B.h + .17, roll }, 1.3).move(B, .55)
      .move({ grip: open }, .3, () => onRelease(item)).move(far, .5).move(this.homePose, .9, () => { this.busy = false; });
    return this;
  }
  update(dt) {
    let s = this.queue[0]; if (!s) return;
    if (!s.from) { s.from = { ...this.q }; s.t = 0; s.to = { ...s.to }; if ('yaw' in s.to) s.to.yaw = s.from.yaw + Math.atan2(Math.sin(s.to.yaw - s.from.yaw), Math.cos(s.to.yaw - s.from.yaw)); }
    s.t = Math.min(1, s.t + dt * this.speed / s.time); const k = smooth(0, 1, s.t);
    for (const a in s.to) this.q[a] = s.from[a] + (s.to[a] - s.from[a]) * k;
    this.pose(); if (s.t >= 1) { this.queue.shift(); this.object.updateWorldMatrix(true, true); s.then?.(); }
  }
}

/* ------------------------------------------------------------------ Förderband
   Läuft in +x. put(item) legt ein Objekt auf, am Ende fällt es in die Kiste: onDelivered(name) */
export class Conveyor {
  constructor({ length = 1.2, width = .26, height = .25, speed = .16 } = {}) {
    Object.assign(this, { length, height, speed, items: [], onDelivered: null }); const G = this.object = new THREE.Group();
    const dark = new THREE.MeshStandardMaterial({ color: '#2b2d2f', roughness: .6, metalness: .3 }), hot = new THREE.MeshStandardMaterial({ color: '#f57f17', roughness: .5 });
    const box = (x, y, z, px, py, pz, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(x, y, z), m); b.position.set(px, py, pz); b.castShadow = b.receiveShadow = true; G.add(b); };
    for (const s of [-1, 1]) { box(length, .05, .018, 0, height - .018, s * (width / 2 + .01), dark); for (const e of [-1, 1]) { box(.04, height - .03, .03, e * (length / 2 - .1), (height - .03) / 2, s * (width / 2 + .005), dark); box(.06, .06, .024, e * (length / 2 - .03), height - .018, s * (width / 2 + .012), hot); } }
    const c = document.createElement('canvas'); c.width = 64; c.height = 32; const x = c.getContext('2d'); x.fillStyle = '#3a3d40'; x.fillRect(0, 0, 64, 32); x.fillStyle = '#24272a'; x.fillRect(0, 0, 8, 32);
    this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.wrapS = this.tex.wrapT = THREE.RepeatWrapping; this.tex.repeat.set(length / .08, 1);
    const belt = new THREE.Mesh(new THREE.BoxGeometry(length - .01, .03, width), new THREE.MeshStandardMaterial({ map: this.tex, roughness: .8 })); belt.position.y = height - .015; belt.receiveShadow = true; G.add(belt);
    const bx = length / 2 + .15, W = .25, H = .15; box(W, .015, W, bx, .01, 0, hot); for (const s of [-1, 1]) { box(W, H, .012, bx, H / 2, s * W / 2, hot); box(.012, H, W, bx + s * W / 2, H / 2, 0, hot); }
  }
  // Weltposition der Ablagestelle
  dropPoint(target = new THREE.Vector3()) { this.object.updateWorldMatrix(true, false); return this.object.localToWorld(target.set(-this.length / 2 + .2, this.height, 0)); }
  put(item) { this.object.attach(item); this.items.push({ item, fall: 0 }); }
  update(dt) {
    this.tex.offset.x -= dt * this.speed / .08;
    for (const e of [...this.items]) {
      const p = e.item.position; if (p.x < this.length / 2 + .15) p.x += dt * this.speed * (p.x > this.length / 2 ? 2 : 1);
      if (p.x > this.length / 2 + .03) { e.fall += dt * 1.6; p.y = Math.max(.03, p.y - e.fall * dt); if (e.fall > 1.2) e.item.scale.multiplyScalar(Math.exp(-dt * 7)); if (e.fall > 2) { const n = e.item.userData.name; dispose(e.item); this.items.splice(this.items.indexOf(e), 1); this.onDelivered?.(n); } }
    }
  }
}

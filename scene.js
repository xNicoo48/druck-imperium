// 3D-Welt: baut alles aus einfachen Formen und liest nur den Stand aus Sim.
(function () {
  const T = THREE, W = {};
  const F = { band: 0x2b86c9, bandNacht: 0x123a63, gold: 0xd9a441, goldD: 0xb98327, weiss: 0xf4f1ea, tinte: 0x1c2b3f, grau: 0x7d8a99, hell: 0xcfd6dd, heiss: 0xff5a1f, holz: 0xc98d55, rot: 0xd93a3a, gelb: 0xffc53d, blau: 0x2f6fd6, lila: 0x8a4fd0, tuerkis: 0x1fb5a8, rosa: 0xf27ba5 };
  const SPULEN = [F.heiss, F.gelb, F.tuerkis, F.rosa, F.blau, F.weiss, F.lila, F.rot];
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let ren, sz, cam, sonne, himmel, lampe, raum, platte, portal, boden, uhr = 0;
  const drucker = new Map(), team = new Map();
  let felder = [], gewaehlt = null, wahlRing;

  // ---- Material mit sichtbaren Druckschichten
  function schichten(m, dichte) {
    m.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
        .replace('#include <color_fragment>', `#include <color_fragment>
        float ly=vW.y*${dichte.toFixed(1)}; float lw=fwidth(ly);
        diffuseColor.rgb*=1.-.2*(1.-smoothstep(.15,.7,lw))*smoothstep(.55,1.,abs(fract(ly)*2.-1.));`);
    };
    m.customProgramCacheKey = () => 's' + dichte;
    return m;
  }
  const matte = schichten(new T.MeshStandardMaterial({ vertexColors: true, roughness: .72 }), 14);
  const glas = new T.MeshStandardMaterial({ color: 0xff8a2a, transparent: true, opacity: .42, roughness: .2, depthWrite: false });
  const scheibe = new T.MeshStandardMaterial({ color: 0xbfe4ff, transparent: true, opacity: .25, roughness: .1, depthWrite: false });
  const glut = new T.MeshBasicMaterial({ color: 0xffb35c });
  const glutM = new T.MeshBasicMaterial({ color: 0x9fdcff });

  // ---- Formen
  const box = (w, h, d) => new T.BoxGeometry(w, h, d), zyl = (r, h, s = 20, r2 = r) => new T.CylinderGeometry(r2, r, h, s);
  const kugel = r => new T.SphereGeometry(r, 18, 12), dreh = (pts, s = 28) => new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), s);
  const ring = (r, t) => new T.TorusGeometry(r, t, 10, 28);
  // teil: [Form, Farbe, x, y, z, rx, ry, rz]; alles wird zu einem einzigen Netz verschmolzen
  function form(teile) {
    const pos = [], nor = [], col = [], c = new T.Color(), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
    for (const [g0, farbe, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0] of teile) {
      const g = g0.index ? g0.toNonIndexed() : g0.clone();
      g.applyMatrix4(m.compose(new T.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new T.Vector3(1, 1, 1)));
      c.set(farbe);
      const p = g.attributes.position.array, n = g.attributes.normal.array;
      for (let i = 0; i < p.length; i++) { pos.push(p[i]); nor.push(n[i]); }
      const s = g.attributes.schatten;   // eingebackene Schatten in Vertiefungen, falls vorhanden
      for (let i = 0; i < p.length / 3; i++) { const h = s ? s.array[i] / 255 : 1; col.push(c.r * h, c.g * h, c.b * h); }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    return g;
  }
  function netz(g, m = matte, schatten = true) { const n = new T.Mesh(g, m); n.castShadow = schatten; n.receiveShadow = true; return n; }
  const spule = (farbe, x, y, z, achse = 'x', r = .24) => {
    const a = achse === 'x' ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0], v = achse === 'x' ? [.09, 0] : [0, .09];
    return [[zyl(r * .82, .17), farbe, x, y, z, ...a], [zyl(r, .03), F.tinte, x - v[0], y, z - v[1], ...a], [zyl(r, .03), F.tinte, x + v[0], y, z + v[1], ...a]];
  };

  // ---- Produkte, je etwa 0,5 hoch, Unterkante bei y = 0
  const PF = { anhaenger: F.heiss, knopf: 0x3b5b8c, haken: 0xf0a63a, ausstecher: 0xe86a8a, vogelhaus: 0x63a88a, topf: 0xe0704a, drache: F.tuerkis, lampe: F.gelb, helm: 0x3f77d9, ring: 0xf0b93a, drohne: 0x3a4657, gelenk: 0xc9d3dc, figur: 0xb9a7d6, schiene: 0xe8f3f7, zahnrad: 0xeef0f2, prothese: 0xdfe5ea, vase: 0x2f9c95, rakete: 0xe5484d, dame: 0xf4f1ea, turm: 0x4a5568, kristall: 0x7cc4ff, turbine: 0xa9b6c4, duese: 0xc08a5a };
  const zaehne = (n, r, w, h, d, f, y) => Array.from({ length: n }, (_, i) => { const a = i / n * 2 * Math.PI; return [box(w, h, d), f, Math.cos(a) * r, y, Math.sin(a) * r, 0, -a, 0]; });
  // Drehkörper mit Radius r(Winkel, Höhe), Maße und Formeln wie in code/druckerei.js, auf etwa 0,5 Höhe gebracht
  function drehform(h, r, offen, mass = 3.6, seg = 60, n = 26) {
    const p = [], idx = []; const ecke = (a, t, k = 1) => { const q = r(a, t) * mass * k; p.push(Math.cos(a) * q, t * h * mass, Math.sin(a) * q); };
    for (let y = 0; y <= n; y++) for (let i = 0; i <= seg; i++) ecke(i / seg * 2 * Math.PI, y / n);
    if (offen) for (let y = n; y >= 2; y--) for (let i = 0; i <= seg; i++) ecke(i / seg * 2 * Math.PI, y / n, .86);
    const z = p.length / 3 / (seg + 1); for (let y = 0; y < z - 1; y++) for (let i = 0; i < seg; i++) { const a = y * (seg + 1) + i, b = a + seg + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  const profil = l => (a, t) => { let i = 0; while (i < l.length - 2 && t > l[i + 1][0]) i++; const [u, x] = l[i], [v, y] = l[i + 1]; return x + (y - x) * Math.min(1, Math.max(0, (t - u) / (v - u))); };
  const turmR = profil([[0, .034], [.09, .034], [.13, .026], [.18, .028], [.25, .019], [.66, .016], [.7, .024], [.9, .025], [1, .025]]), steinR = profil([[0, .018], [.45, .037], [.7, .03], [1, .002]]);
  // Fertiges Modell aus modelle/spielfigur.js
  let ritter = null;
  function spielfigur() {
    if (ritter || !window.SPIELFIGUR) return ritter;
    const { v, i, mass, d } = window.SPIELFIGUR, b = Uint8Array.from(atob(d), c => c.charCodeAt(0)).buffer, g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(Float32Array.from(new Int16Array(b, 0, v * 3), x => x / 32767 * mass), 3));
    g.setIndex(new T.BufferAttribute(new Uint16Array(b, v * 6, i), 1));
    g.setAttribute('normal', new T.BufferAttribute(Float32Array.from(new Int8Array(b, v * 6 + i * 2, v * 3), x => x / 127), 3));
    g.setAttribute('schatten', new T.BufferAttribute(new Uint8Array(b, v * 9 + i * 2, v), 1));
    return ritter = g;
  }
  const BAU = {
    vase: f => [[drehform(.125, (a, t) => (.03 + .017 * Math.sin(t * 3.6 + .35) + .008 * t * t) * (1 + .09 * Math.cos(6 * (a + t * 1.5))), true), f], [zyl(.13, .03), f, 0, .05]],
    rakete: f => [[drehform(.15, (a, t) => t < .62 ? .021 + .006 * Math.sin(t / .62 * Math.PI) : .021 * Math.sqrt(Math.max(.004, 1 - Math.pow((t - .62) / .38, 2)))), f], ...[0, 1, 2].map(i => { const a = i / 3 * 2 * Math.PI; return [box(.13, .16, .03), F.gelb, Math.cos(a) * .12, .08, Math.sin(a) * .12, 0, -a, -.25]; }), [zyl(.035, .03, 16), F.hell, 0, .33, .085, Math.PI / 2]],
    dame: f => [[drehform(.135, profil([[0, .034], [.07, .034], [.1, .027], [.14, .029], [.2, .018], [.55, .011], [.64, .012], [.66, .021], [.69, .021], [.71, .013], [.86, .022], [.88, .017], [.93, .009], [.97, .009], [1, .003]]), false, 3.8, 32, 50), f]],
    turm: f => [[drehform(.11, (a, t) => t > .9 && Math.cos(6 * a) < -.3 ? .017 : turmR(a, t), false, 4.2, 60, 40), f]],
    kristall: f => [[drehform(.12, (a, t) => { const s = Math.PI / 3, k = Math.cos(s / 2) / Math.cos(((a + t * .5) % s + s) % s - s / 2); return k * steinR(a, t); }, false, 4), f]],
    anhaenger: f => [[box(.34, .1, .24), f, .03, .05, 0], [zyl(.12, .1), f, -.14, .05, 0], [ring(.09, .025), F.grau, -.3, .06, 0, Math.PI / 2], [box(.2, .05, .05), F.weiss, .05, .11, 0]],
    knopf: f => [[zyl(.21, .07, 28), f, 0, .035], [zyl(.15, .17, 24, .13), f, 0, .15], [box(.045, .03, .2), F.weiss, 0, .245, .05]],
    haken: f => [[box(.2, .38, .05), f, 0, .24, -.06], [zyl(.035, .2, 12), f, 0, .17, .05, Math.PI / 2], [zyl(.035, .15, 12), f, 0, .23, .15], [kugel(.05), f, 0, .32, .15], ...[.13, .36].map(y => [zyl(.022, .02, 10), F.hell, 0, y + .02, -.03, Math.PI / 2])],
    ausstecher: f => { const stern = (r, q, K) => { const s = new K(); for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * Math.PI + Math.PI / 2, w = i % 2 ? q : r; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * w, Math.sin(a) * w); } s.closePath(); return s; };
      const ring = (a, b) => { const s = stern(a, a * .56, T.Shape); s.holes.push(stern(b, b * .56, T.Path)); return s; };
      return [[new T.ExtrudeGeometry(ring(.28, .235), { depth: .17, bevelEnabled: false }), f, 0, 0, 0, -Math.PI / 2], [new T.ExtrudeGeometry(ring(.33, .235), { depth: .025, bevelEnabled: false }), f, 0, .16, 0, -Math.PI / 2]]; },
    vogelhaus: f => [[box(.34, .3, .28), f, 0, .17], [box(.03, .2, .2), f, 0, .36, 0, 0, 0, .785], [box(.34, .035, .38), F.rot, -.115, .4, 0, 0, 0, .72], [box(.34, .035, .38), F.rot, .115, .4, 0, 0, 0, -.72], [zyl(.06, .02, 20), F.tinte, 0, .22, .14, Math.PI / 2], [zyl(.014, .1, 8), F.holz, 0, .11, .18, Math.PI / 2], [box(.4, .03, .34), F.holz, 0, .015]],
    topf: f => [[dreh([[0, 0], [.16, 0], [.25, .36], [.29, .36], [.29, .45], [.24, .45], [.2, .1], [0, .1]]), f]],
    drache: f => [...[0, 1, 2, 3, 4, 5].map(i => [kugel(.13 - i * .014), f, Math.sin(i * 1.1) * .13, .1, .27 - i * .12]), [box(.16, .12, .2), f, .02, .2, .32], [new T.ConeGeometry(.035, .13, 8), F.gelb, -.03, .31, .27, -.4], [new T.ConeGeometry(.035, .13, 8), F.gelb, .07, .31, .27, -.4],
      [box(.3, .02, .16), F.gelb, -.18, .22, .1, 0, .3, -.5], [box(.3, .02, .16), F.gelb, .24, .22, .1, 0, -.3, .5]],
    lampe: f => [[dreh([[.12, 0], [.3, .08], [.2, .2], [.31, .32], [.17, .5], [.13, .5], [.27, .32], [.16, .2], [.26, .08], [.1, .02]], 9), f]],
    huelle: f => [[box(.3, .56, .05), f, 0, .3, 0, -.12], [box(.24, .48, .02), F.tinte, 0, .31, .03, -.12], [box(.12, .12, .03), F.tinte, -.07, .48, -.055, -.12], [kugel(.025), F.hell, -.09, .5, -.075], [kugel(.025), F.hell, -.045, .46, -.07], [box(.28, .04, .2), f, 0, .02, 0]],
    halter: f => [[box(.52, .07, .34), f, 0, .035], [box(.44, .36, .08), f, 0, .22, -.1], [zyl(.17, .1, 24), f, 0, .4, -.1, Math.PI / 2], [zyl(.1, .12, 20), F.hell, 0, .4, -.1, Math.PI / 2], ...[-.19, .19].flatMap(x => [[box(.05, .26, .22), f, x, .16, .02, .5], [zyl(.035, .09, 10), F.hell, x, .05, .11]])],
    greifer: f => [[zyl(.12, .14, 20), F.tinte, 0, .07], [box(.42, .1, .16), f, 0, .18], ...[-1, 1].flatMap(a => [[box(.07, .24, .14), f, a * .19, .32, 0, 0, 0, a * .15], [box(.07, .2, .14), f, a * .15, .49, 0, 0, 0, -a * .5], [zyl(.045, .16, 12), F.heiss, a * .2, .2, 0, Math.PI / 2], [box(.03, .1, .12), F.tinte, a * .08, .54, 0, 0, 0, -a * .5]])],
    pumpe: f => [[zyl(.28, .05, 30), f, 0, .03], [zyl(.08, .24, 18), f, 0, .14], [zyl(.045, .26, 14), F.tinte, 0, .14], ...Array.from({ length: 7 }, (_, i) => { const a = i / 7 * 2 * Math.PI; return [box(.19, .13, .03), f, Math.cos(a) * .16, .11, Math.sin(a) * .16, 0, -a + .55]; }), [ring(.28, .02), F.hell, 0, .05, 0, Math.PI / 2]],
    helm: f => [[new T.SphereGeometry(.26, 22, 14, 0, 2 * Math.PI, 0, 1.7), f, 0, .27], [zyl(.26, .2, 22, .23), f, 0, .14], [box(.36, .09, .1), F.tinte, 0, .27, .2], [box(.05, .2, .06), F.gelb, 0, .13, .25], [box(.05, .1, .46), F.gelb, 0, .51, -.02]],
    ring: f => [[ring(.18, .045), f, 0, .2], [new T.OctahedronGeometry(.13), F.rosa, 0, .46, 0], [zyl(.1, .06, 8, .06), f, 0, .39]],
    drohne: f => [[box(.2, .09, .28), f, 0, .1], ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([a, b]) => [[box(.32, .045, .06), f, a * .15, .11, b * .15, 0, -a * b * .785], [ring(.12, .02), F.heiss, a * .25, .15, b * .25, Math.PI / 2], [zyl(.03, .1, 10), F.hell, a * .25, .13, b * .25]]), [box(.12, .06, .06), F.hell, 0, .12, .16]],
    gelenk: f => [[kugel(.13), F.hell, .13, .5], [zyl(.05, .16, 12), f, .07, .41, 0, 0, 0, -.7], [zyl(.09, .42, 14, .04), f, 0, .2, 0, 0, 0, Math.PI], [new T.SphereGeometry(.18, 18, 10, 0, 6.29, 0, 1.4), f, .16, .5, 0, 0, 0, -.6]],
    figur: f => spielfigur() ? [[spielfigur(), f]] : [[zyl(.17, .05), f, 0, .025], [zyl(.12, .24, 12, .07), f, 0, .17], [kugel(.09), f, 0, .36], [new T.ConeGeometry(.1, .18, 12), f, 0, .48], [zyl(.015, .5, 8), f, .16, .28, .04], [kugel(.035), F.rosa, .16, .54, .04], [box(.12, .04, .04), f, .1, .25, .03]],
    schiene: f => Array.from({ length: 11 }, (_, i) => { const a = i / 10 * Math.PI; return [box(.075, .13, .1), f, Math.cos(a) * .21, .08, -Math.sin(a) * .27 + .12, 0, a, 0]; }).concat([[new T.TorusGeometry(.22, .035, 8, 20, Math.PI), F.hell, 0, .03, .1, -Math.PI / 2]]),
    zahnrad: f => [[zyl(.24, .16), f, 0, .08], ...zaehne(12, .26, .09, .16, .07, f, .08), [zyl(.1, .24), F.hell, 0, .12]],
    prothese: f => [[box(.22, .24, .1), f, 0, .2], [zyl(.08, .12), F.heiss, 0, .05], ...[-.085, -.028, .028, .085].map((x, i) => [box(.045, [.17, .22, .21, .15][i], .055), i % 2 ? F.heiss : f, x, .33 + [.08, .1, .1, .07][i], 0]), [box(.05, .16, .055), F.heiss, .15, .25, .02, 0, 0, -.6]],
    turbine: f => [[zyl(.1, .22, 16, .07), f, 0, .11], ...Array.from({ length: 14 }, (_, i) => { const a = i / 14 * 2 * Math.PI; return [box(.22, .14, .02), f, Math.cos(a) * .19, .11, Math.sin(a) * .19, .7, -a, 0]; }), [ring(.3, .02), F.hell, 0, .11, 0, Math.PI / 2]],
    duese: f => [[dreh([[.29, 0], [.24, .14], [.12, .3], [.09, .36], [.16, .46], [.16, .56], [.12, .56], [.06, .36], [.2, .13], [.26, 0]]), f], [ring(.25, .018), F.grau, 0, .13, 0, Math.PI / 2], [ring(.17, .018), F.grau, 0, .25, 0, Math.PI / 2]],
  };
  const produktForm = {}; for (const p in BAU) produktForm[p] = form(BAU[p](PF[p]));

  // Eingefärbte Fassung, einmal gebaut und dann gemerkt
  const farbForm = {};
  // Bunt: vier Farben in Bändern von unten nach oben
  function buntForm(p) {
    const g = produktForm[p].clone(), q = g.attributes.position, c = g.attributes.color.clone(), k = new T.Color(); g.computeBoundingBox(); const h = g.boundingBox.max.y;
    for (let i = 0; i < q.count; i += 3) { const y = (q.getY(i) + q.getY(i + 1) + q.getY(i + 2)) / 3; k.set([F.tuerkis, F.gelb, F.heiss, F.lila][Math.min(3, Math.floor(y / h * 4))]); for (let j = 0; j < 3; j++) c.setXYZ(i + j, k.r, k.g, k.b); }
    g.setAttribute('color', c); return g;
  }
  const inFarbe = (p, f) => f === 'bunt' ? farbForm[p + f] || (farbForm[p + f] = buntForm(p)) : f ? farbForm[p + f] || (farbForm[p + f] = form(BAU[p](Sim.FARBEN[f] ? Sim.FARBEN[f].f : Sim.FILAMENTE[f].teil || Sim.FILAMENTE[f].farbe))) : produktForm[p];
  // Ohne gewählte Farbe zeigt das Teil die Naturfarbe seines Filaments
  const ton = (f, m, bunt) => bunt ? 'bunt' : f || (m && m !== 'pla' ? m : '');

  // ---- Sammelfiguren, etwa 0,6 hoch
  const auge = (x, y, z, r = .045) => [[kugel(r), F.weiss, -x, y, z], [kugel(r), F.weiss, x, y, z], [kugel(r * .5), F.tinte, -x, y, z + r * .75], [kugel(r * .5), F.tinte, x, y, z + r * .75]];
  const ei = (r, sx, sy, sz) => new T.SphereGeometry(r, 18, 12).scale(sx, sy, sz), kegel = (r, h, s = 14) => new T.ConeGeometry(r, h, s);
  const FIGUR = {
    frosch: () => [[ei(.2, 1.1, .8, 1.1), 0x4caf5e, 0, .17], [ei(.16, 1.15, .75, 1), 0x4caf5e, 0, .36, .08], ...auge(.09, .48, .12, .06), [box(.16, .015, .02), F.tinte, 0, .33, .235], [ei(.09, 1, .6, 1.6), 0x3f9d57, -.2, .06, .08], [ei(.09, 1, .6, 1.6), 0x3f9d57, .2, .06, .08]],
    pinguin: () => [[ei(.19, 1, 1.4, .95), F.tinte, 0, .28], [ei(.15, .9, 1.4, .6), F.weiss, 0, .25, .1], ...auge(.06, .43, .13, .035), [kegel(.04, .1), F.gelb, 0, .38, .21, Math.PI / 2], [ei(.07, .4, 1.8, 1), F.tinte, -.2, .28, 0, 0, 0, -.3], [ei(.07, .4, 1.8, 1), F.tinte, .2, .28, 0, 0, 0, .3], [ei(.06, 1, .4, 1.5), F.gelb, -.08, .02, .08], [ei(.06, 1, .4, 1.5), F.gelb, .08, .02, .08]],
    fuchs: () => [[ei(.16, .9, 1.2, 1), F.heiss, 0, .2], [ei(.15, 1.1, .9, 1), F.heiss, 0, .45, .05], [kegel(.07, .16), F.weiss, 0, .42, .2, Math.PI / 2], [kugel(.022), F.tinte, 0, .42, .28], [kegel(.055, .14, 4), F.heiss, -.1, .6, .03], [kegel(.055, .14, 4), F.heiss, .1, .6, .03], [kugel(.02), F.tinte, -.06, .48, .19], [kugel(.02), F.tinte, .06, .48, .19], [ei(.09, .9, 2.2, .9), F.heiss, .2, .25, -.12, 0, 0, -.5], [kugel(.07), F.weiss, .29, .41, -.12]],
    einhorn: () => [[ei(.17, .9, .85, 1.4), F.weiss, 0, .28], ...[[-.09, -.13], [.09, -.13], [-.09, .13], [.09, .13]].map(([x, z]) => [zyl(.04, .24, 10), F.weiss, x, .12, z]), [zyl(.08, .26, 12), F.weiss, 0, .44, .2, .5], [ei(.09, .9, .9, 1.4), F.weiss, 0, .57, .3], [kegel(.03, .24, 8), F.gold, 0, .74, .33, .3], ...[0, 1, 2, 3].map(i => [kugel(.06), [F.rosa, F.lila, F.tuerkis, F.gelb][i], 0, .66 - i * .09, .19 - i * .06]), [ei(.05, 1, 1, 2.6), F.rosa, 0, .3, -.32, .6], [kugel(.016), F.tinte, -.075, .6, .33], [kugel(.016), F.tinte, .075, .6, .33]],
    lok: () => [[box(.3, .08, .66), F.tinte, 0, .13], [zyl(.13, .4, 18), F.rot, 0, .3, .1, Math.PI / 2], [box(.28, .34, .22), F.rot, 0, .34, -.2], [box(.34, .04, .28), F.tinte, 0, .53, -.2], [zyl(.045, .18, 12, .07), F.tinte, 0, .48, .2], [zyl(.05, .04, 14), F.gold, 0, .3, .31, Math.PI / 2], ...[-.2, .02, .22].flatMap(z => [-.17, .17].map(x => [zyl(.09, .04, 16), F.gold, x, .09, z, 0, 0, Math.PI / 2]))],
    uboot: () => [[ei(.2, .9, .85, 1.7), F.gelb, 0, .24], [zyl(.09, .18, 16), F.gelb, 0, .46], [zyl(.018, .2, 8), F.tinte, 0, .62], [box(.03, .03, .08), F.tinte, 0, .71, .03], ...[-.16, .02, .2].map(z => [zyl(.05, .37, 14), 0x9fd4ee, 0, .27, z, 0, 0, Math.PI / 2]), [box(.03, .24, .06), F.heiss, 0, .24, -.37], [box(.24, .03, .06), F.heiss, 0, .24, -.37]],
    renner: () => [[ei(.18, .8, .45, 2), F.blau, 0, .15], [ei(.08, 1, .9, 1.2), F.tinte, 0, .25, -.02], [box(.34, .03, .1), F.gelb, 0, .32, -.32], [box(.03, .14, .05), F.gelb, 0, .24, -.32], [box(.38, .025, .1), F.gelb, 0, .08, .34], ...[[-.19, -.2], [.19, -.2], [-.18, .22], [.18, .22]].map(([x, z]) => [zyl(.09, .09, 18), F.tinte, x, .09, z, 0, 0, Math.PI / 2]), [zyl(.06, .02, 14), F.weiss, 0, .24, .14]],
    zeppelin: () => [[ei(.2, 1, 1, 2), F.lila, 0, .46], ...[-.2, 0, .2].map(z => [ring(.2 * Math.sqrt(1 - z * z / .16), .012), F.gold, 0, .46, z]), [box(.12, .08, .26), F.gold, 0, .21], [box(.32, .02, .12), F.gelb, 0, .46, -.36], [box(.02, .32, .12), F.gelb, 0, .46, -.36], [zyl(.02, .18, 8), F.tinte, 0, .1], [zyl(.14, .03, 18), F.tinte, 0, .015]],
    rakete: () => [[dreh([[0, .1], [.1, .1], [.15, .3], [.11, .5], [0, .68]]), F.weiss], [dreh([[.115, .49], [.1, .53], [0, .69]]), F.rot], [kugel(.05), 0x9fd4ee, 0, .38, .12], ...[0, 1, 2].map(i => { const a = i * 2.094 + .5; return [box(.16, .2, .025), F.rot, Math.cos(a) * .15, .15, Math.sin(a) * .15, 0, -a]; })],
    rover: () => [[box(.36, .1, .42), F.weiss, 0, .2], [box(.34, .02, .24), F.blau, 0, .34, -.06, .2], [zyl(.015, .26, 8), F.hell, .12, .38, .14], [box(.1, .07, .07), F.tinte, .12, .52, .15], ...[-.17, 0, .17].flatMap(z => [-.22, .22].map(x => [zyl(.07, .07, 14), F.grau, x, .07, z, 0, 0, Math.PI / 2])), [dreh([[0, 0], [.09, .04], [.1, .06], [0, .02]]), F.gold, -.1, .36, .16, .6]],
    ufo: () => [[ei(.3, 1, .28, 1), F.grau, 0, .32], [ei(.15, 1, .9, 1), 0x7fe9ff, 0, .39], ...Array.from({ length: 8 }, (_, i) => [kugel(.03), i % 2 ? F.gelb : F.rosa, Math.cos(i * .785) * .27, .32, Math.sin(i * .785) * .27]), [zyl(.17, .26, 18, .06), 0xfff0a8, 0, .13]],
    planet: () => [[kugel(.2), 0xe8a04c, 0, .42], [new T.TorusGeometry(.2, .012, 8, 30), 0xc4712e, 0, .42, 0, Math.PI / 2 + .35], [new T.TorusGeometry(.31, .035, 6, 36).scale(1, 1, .3), F.gold, 0, .42, 0, Math.PI / 2 + .35], [zyl(.02, .2, 8), F.tinte, 0, .12], [zyl(.13, .03, 18), F.tinte, 0, .015], [kugel(.05), F.hell, .33, .56, .1]],
  };
  const figurForm = {}, dieFigur = id => figurForm[id] || (figurForm[id] = form(FIGUR[id]()));

  // ---- Drucker: fester Körper plus bewegliche Teile
  const kopfForm = form([[box(.2, .2, .18), F.tinte, 0, .14, 0], [box(.12, .12, .02), F.heiss, 0, .15, .1], [new T.ConeGeometry(.05, .09, 10), F.gold, 0, 0, 0, Math.PI]]);
  const tisch = f => [[box(1.5, .08, 1.3), f, 0, .72, 0], ...[[-.65, -.55], [.65, -.55], [-.65, .55], [.65, .55]].map(([x, z]) => [box(.08, .7, .08), F.tinte, x, .35, z])];
  const saeulen = (w, h, d, y, f) => [[-w, -d], [w, -d], [-w, d], [w, d]].map(([x, z]) => [box(.08, h, .08), f, x, y, z]);
  const rahmen = (w, d, y, f) => [[box(2 * w + .08, .08, .08), f, 0, y, -d], [box(2 * w + .08, .08, .08), f, 0, y, d], [box(.08, .08, 2 * d), f, -w, y, 0], [box(.08, .08, 2 * d), f, w, y, 0]];
  // Kasten mit gefasten Kanten, wirkt gedruckt statt gewürfelt
  function kasten(b, h, d, f = .05) {
    const s = new T.Shape(), x = b / 2 - f, y = h / 2 - f;
    s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath();
    return new T.ExtrudeGeometry(s, { depth: d - 2 * f, bevelEnabled: true, bevelThickness: f, bevelSize: f, bevelSegments: 2, curveSegments: 1 }).translate(0, 0, -(d / 2 - f));
  }
  const fuesse = (b, t, f = F.grau) => [[-b, -t], [b, -t], [-b, t], [b, t]].map(([x, z]) => [zyl(.09, .08, 12), f, x, .04, z]);
  const griff = (x, y, z, h = .4, f = F.grau) => [[box(.04, h, .04), f, x, y, z + .06], [box(.04, .04, .07), f, x, y + h / 2 - .03, z + .02], [box(.04, .04, .07), f, x, y - h / 2 + .03, z + .02]];
  const schirm = (x, y, z, b = .34, h = .2, f = 0x3fd0ff, kipp = -.25) => [[kasten(b + .08, h + .08, .06, .02), F.tinte, x, y, z, kipp], [box(b, h, .02), f, x, y + .008, z + .03, kipp], [box(b * .6, .025, .01), F.weiss, x - b * .12, y + .05, z + .042, kipp], [box(b * .4, .025, .01), F.gelb, x - b * .22, y - .02, z + .047, kipp]];
  const luefter = (x, y, z, r = .16, achse = 'z') => { const a = achse === 'z' ? [Math.PI / 2, 0, 0] : [0, 0, Math.PI / 2]; return [[zyl(r + .03, .05, 24), F.tinte, x, y, z, ...a], [zyl(r, .06, 24), F.grau, x, y, z, ...a], [zyl(r * .35, .075, 12), F.tinte, x, y, z, ...a]]; };
  const rippen = (x, y, z, b, n, f = F.grau) => Array.from({ length: n }, (_, i) => [box(b, .03, .03), f, x, y + i * .07, z]);
  const schlauch = (pts, f = F.weiss, r = .022) => [new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), 24, r, 7), f];
  // klar: Glasscheiben ab Werk [b, h, t, y, z], geh: Maße des nachgerüsteten Gehäuses
  // b, t: halbe Breite und Tiefe, h: Oberkante; daran richten sich Lampe und Ausbauteile
  const MODELL = {
    mini: { schieber: 1, bett: .97, gross: 1, b: .72, t: .62, h: .78, form: form([...tisch(F.holz), [box(1.3, .05, 1.1), F.holz, 0, .2, 0], [kasten(.4, .3, .3), 0xd9aa74, .35, .38, 0], [kasten(.78, .11, .92, .03), F.tinte, 0, .82, 0], [kasten(.09, 1.05, .13, .02), F.heiss, -.48, 1.3, -.1], [kasten(.09, 1.05, .13, .02), F.heiss, .48, 1.3, -.1], [kasten(1.1, .1, .13, .02), F.heiss, 0, 1.84, -.1], [zyl(.018, .95, 8), F.hell, -.39, 1.32, -.1], [zyl(.018, .95, 8), F.hell, .39, 1.32, -.1], [zyl(.06, .12, 12), F.tinte, -.39, .86, -.1], [zyl(.06, .12, 12), F.tinte, .39, .86, -.1], [box(.03, .28, .05), F.tinte, 0, 1.97, -.1], ...schirm(.5, .87, .48, .22, .13), schlauch([[.1, 2.15, -.1], [.35, 2.3, .1], [.2, 1.9, .15], [0, 1.6, .1]]), ...spule(F.gelb, 0, 2.12, -.1)]), bettForm: form([[kasten(.74, .05, .74, .015), F.gold], [box(.76, .025, .76), F.tinte, 0, -.03, 0]]), balken: .96, geh: [1.5, 1.3, 1.5, 1.47] },
    kern: { bett: .92, gross: 1.15, b: .75, t: .65, h: 2.12, form: form([[kasten(1.5, .72, 1.3), F.weiss, 0, .4, 0], ...fuesse(.6, .5), [box(1.4, .02, 1.2), F.tinte, 0, .775, 0], [kasten(.62, .52, .04, .02), F.hell, -.35, .4, .65], [kasten(.62, .52, .04, .02), F.hell, .35, .4, .65], [box(.18, .03, .04), F.tinte, -.35, .58, .69], [box(.18, .03, .04), F.tinte, .35, .58, .69], ...saeulen(.68, 1.3, .58, 1.42, F.tinte), ...rahmen(.68, .58, 2.08, F.tinte), [box(1.3, 1.25, .04), F.hell, 0, 1.42, -.58], ...luefter(-.35, 1.75, -.55), [zyl(.018, 1.25, 8), F.weiss, -.55, 1.42, -.48], [zyl(.018, 1.25, 8), F.weiss, .55, 1.42, -.48], ...schirm(.42, 2.22, .56), schlauch([[-.3, 2.5, -.2], [0, 2.75, 0], [.2, 2.4, .1], [0, 2.05, 0]]), [box(.04, .3, .04), F.tinte, -.3, 2.22, -.2], ...spule(F.tuerkis, -.3, 2.38, -.2)]), bettForm: form([[kasten(1, .05, .85, .015), F.gold], [box(1.02, .025, .87), F.tinte, 0, -.03, 0]]), balken: 1.26, klar: [1.3, 1.24, 1.12, 1.42, 0] },
    vier: { bett: .82, gross: 1.3, b: .84, t: .7, h: 2.12, form: form([[kasten(1.68, .6, 1.42), F.tinte, 0, .34, 0], ...fuesse(.7, .56), [box(1.3, .05, .02), F.heiss, 0, .52, .715], ...rippen(-.35, .2, .71, .6, 4), ...schirm(.45, .36, .71, .4, .22, 0x3fd0ff, 0), ...saeulen(.76, 1.35, .62, 1.3, F.grau), ...rahmen(.76, .62, 1.96, F.grau), [box(1.5, 1.25, .04), F.tinte, 0, 1.32, -.62], ...luefter(-.45, 1.6, -.59, .14), ...luefter(.45, 1.6, -.59, .14), [kasten(1.68, .14, 1.2, .04), F.weiss, 0, 2.07, 0], ...[-.57, -.19, .19, .57].flatMap((x, i) => [...spule([F.heiss, F.gelb, F.tuerkis, F.rosa][i], x, 2.36, 0), schlauch([[x, 2.55, .1], [x * .8, 2.5, .45], [x * .3, 2.2, .55], [0, 2.02, .3]], [F.heiss, F.gelb, F.tuerkis, F.rosa][i], .018)]), [kasten(1.68, .44, .07, .02), F.weiss, 0, 2.32, -.44]]), bettForm: form([[kasten(1.2, .05, .95, .015), F.gold], [box(1.22, .025, .97), F.tinte, 0, -.03, 0]]), balken: 1.44, klar: [1.5, 1.24, 1.22, 1.32, 0] },
    gross: { schieber: 1, bett: .52, gross: 1.75, b: 1, t: .85, h: .5, form: form([[kasten(2, .34, 1.75), F.tinte, 0, .24, 0], ...fuesse(.88, .74), [box(1.7, .05, .02), 0x3f9d57, 0, .28, .885], ...[-.93, .93].flatMap(x => [[kasten(.13, 1.95, .2, .03), 0x3f9d57, x, 1.38, -.1], [zyl(.02, 1.8, 8), F.hell, x * .86, 1.36, -.02], [zyl(.07, .14, 12), F.tinte, x * .86, .52, -.02]]), [kasten(2.05, .16, .22, .03), 0x3f9d57, 0, 2.38, -.1], [box(.9, .1, .02), F.weiss, 0, 2.38, .02], ...schirm(.72, .5, .72, .4, .22), schlauch([[-.4, 2.8, -.1], [-.1, 2.95, .1], [.1, 2.3, .15], [0, 1.6, .1]]), ...spule(F.gelb, -.45, 2.72, -.1), ...spule(F.weiss, .45, 2.72, -.1)]), bettForm: form([[kasten(1.6, .05, 1.35, .015), F.gold], [box(1.62, .025, 1.37), F.tinte, 0, -.03, 0]]), balken: 1.74, geh: [2.12, 2, 1.9, 1.45] },
    thermo: { bett: .9, gross: 1.25, b: .86, t: .74, h: 2.3, form: form([[kasten(1.72, .7, 1.48), F.tinte, 0, .4, 0], ...fuesse(.7, .58), [kasten(1.72, .3, 1.48), F.tinte, 0, 2.15, 0], [box(.12, 1.3, 1.4), F.grau, -.8, 1.4, 0], [box(.12, 1.3, 1.4), F.grau, .8, 1.4, 0], [box(1.6, 1.3, .06), F.grau, 0, 1.4, -.7], [box(1.45, .03, .03), 0xff8a2a, 0, .8, -.62], [box(1.45, .03, .03), 0xff8a2a, 0, 1.96, -.62], ...[-.45, -.15, .15, .45].map(x => [box(.05, .8, .03), 0xff6a30, x, 1.38, -.655]), ...schirm(.45, .45, .74, .5, .26, 0xffb35c, 0), ...rippen(-.4, .28, .75, .6, 5, F.heiss), ...griff(-.62, 1.4, .77, .5), [box(1.5, .06, .02), F.heiss, 0, 2.15, .75], ...spule(F.weiss, .4, 2.55, -.1), ...spule(F.heiss, -.4, 2.55, -.1)]), bettForm: form([[kasten(1.15, .05, .95, .015), F.gold], [box(1.17, .025, .97), F.tinte, 0, -.03, 0]]), balken: 1.42, klar: [1.48, 1.18, .03, 1.4, .7] },
    vulkan: { bett: .95, gross: 1.25, b: 1, t: .84, h: 2.6, form: form([[kasten(2.02, .8, 1.68), 0x3a2230, 0, .44, 0], ...fuesse(.86, .66), [kasten(2.02, .55, 1.68), 0x3a2230, 0, 2.3, 0], [kasten(.3, 1.3, 1.6, .04), F.rot, -.86, 1.42, 0], [kasten(.3, 1.3, 1.6, .04), F.rot, .86, 1.42, 0], [box(1.5, 1.25, .1), F.tinte, 0, 1.42, -.76], ...[-.48, -.24, 0, .24, .48].map(x => [box(.07, .95, .03), 0xff5a1f, x, 1.45, -.7]), ...schirm(.5, .5, .86, .56, .3, 0xff8a6a, 0), ...rippen(-.45, .3, .85, .7, 6, F.rot), ...griff(-.86, 1.42, .84, .7, F.gold), [zyl(.17, .6), F.hell, .5, 2.85, -.35], [zyl(.17, .6), F.hell, .1, 2.85, -.35], [zyl(.18, .06), F.rot, .5, 3, -.35], [zyl(.18, .06), F.rot, .1, 3, -.35], ...spule(0xb98a4a, -.5, 2.85, 0), [box(1.7, .07, .02), F.gold, 0, 2.18, .85]]), bettForm: form([[kasten(1.15, .05, 1, .015), F.gold], [box(1.17, .025, 1.02), F.tinte, 0, -.03, 0]]), balken: 1.36, klar: [1.4, 1.2, .03, 1.42, .78] },
    band: { bett: 1.06, gross: 1.35, b: 1, t: .85, h: .95, form: form([[kasten(1.95, .5, 1.5), F.tinte, 0, .33, -.1], ...fuesse(.85, .7), [box(1.6, .06, .02), F.tuerkis, 0, .45, .66], [zyl(.13, 1.6, 20), F.grau, 0, .9, .95, 0, 0, Math.PI / 2], [zyl(.13, 1.6, 20), F.grau, 0, .9, -.8, 0, 0, Math.PI / 2], [box(1.5, .24, 1.75), F.gold, 0, .91, .08], ...Array.from({ length: 8 }, (_, i) => [box(1.51, .015, .02), F.goldD, 0, 1.034, -.7 + i * .22]), [kasten(.1, .36, 1.9, .03), F.weiss, -.84, .9, .08], [kasten(.1, .36, 1.9, .03), F.weiss, .84, .9, .08], [kasten(.12, 1.5, .16, .03), F.tuerkis, -.84, 1.65, -.42, .5], [kasten(.12, 1.5, .16, .03), F.tuerkis, .84, 1.65, -.42, .5], [kasten(1.85, .14, .18, .03), F.tuerkis, 0, 2.3, -.07], ...schirm(.78, .62, .72, .34, .2, 0x3fd0ff, 0), ...[-.45, 0, .45].flatMap((x, i) => spule([F.rosa, F.gelb, F.heiss][i], x, 2.62, -.07)), [box(1.1, .05, .7), F.holz, 0, .3, 1.15], [kasten(.4, .3, .4), 0xd9aa74, -.2, .48, 1.15]]), balken: 1.66, geh: [2.1, 1.75, 2.1, 1.65] },
    harz: { bett: 1.02, gross: 1, b: .6, t: .5, h: 2.2, form: form([[kasten(1.24, .86, 1.04), F.weiss, 0, .48, 0], ...fuesse(.48, .38), [kasten(.84, .1, .74, .02), F.tinte, 0, .95, 0], [box(.7, .02, .6), F.lila, 0, 1.005, 0], [kasten(.16, 1.15, .18, .02), F.grau, 0, 1.52, -.38], [zyl(.025, 1.1, 8), F.hell, 0, 1.5, -.27], ...schirm(0, .55, .53, .42, .24, 0xd9a8ff, 0), ...luefter(.55, .45, 0, .18, 'x'), [kasten(1.14, .1, .94, .03), F.lila, 0, 2.17, 0], [kasten(.3, .06, .1, .02), F.weiss, 0, 2.24, 0]]), huelle: [box(1.05, 1.16, .88), glas, 1.54] },
    harzxl: { bett: 1.0, gross: 1.35, b: .92, t: .7, h: 2.5, form: form([[kasten(1.86, .82, 1.4), F.tinte, 0, .47, 0], ...fuesse(.75, .55), [kasten(1.3, .1, 1, .02), F.grau, 0, .93, 0], [box(1.15, .02, .86), F.lila, 0, .985, 0], [kasten(.16, 1.5, .2, .02), F.hell, -.42, 1.68, -.5], [kasten(.16, 1.5, .2, .02), F.hell, .42, 1.68, -.5], ...schirm(-.4, .55, .7, .5, .28, 0xd9a8ff, 0), ...rippen(.42, .4, .71, .6, 5, F.lila), [kasten(.24, .9, .5, .04), F.lila, 1.05, .5, -.2], [zyl(.13, .5, 16), F.weiss, 1.05, 1.2, -.2], schlauch([[1.05, 1.4, -.2], [1.05, 1.75, -.2], [.8, 1.7, -.3], [.6, 1.05, -.3]], F.lila, .035), [kasten(1.74, .14, 1.28, .04), F.lila, 0, 2.47, 0]]), huelle: [box(1.6, 1.44, 1.16), glas, 1.68] },
    ofen: { bett: .92, gross: 1.15, b: .9, t: .72, h: 2.3, form: form([[kasten(1.82, .78, 1.45), F.hell, 0, .43, 0], ...fuesse(.75, .58), [kasten(1.82, .52, 1.45), F.hell, 0, 2.05, 0], [box(.36, 1.1, 1.4), F.hell, -.72, 1.3, 0], [box(.36, 1.1, 1.4), F.hell, .72, 1.3, 0], [box(1.2, 1.1, .1), F.tinte, 0, 1.3, -.66], [box(1.15, .06, 1.2), F.weiss, 0, .84, 0], ...schirm(.45, 2.07, .73, .5, .24, 0x63f0d8, 0), ...rippen(-.45, 1.96, .73, .55, 4), ...griff(-.6, 1.35, .72, .5), [box(1.6, .08, .03), F.tuerkis, 0, .3, .73], [zyl(.2, .3), F.grau, -.45, 2.42, -.3], [zyl(.2, .3), F.grau, .45, 2.42, -.3], [zyl(.21, .05), F.tuerkis, -.45, 2.56, -.3], [zyl(.21, .05), F.tuerkis, .45, 2.56, -.3]]), huelle: [box(1.1, 1, .03), scheibe, 1.3, .7], strahl: glut },
    ofenxl: { bett: .92, gross: 1.4, b: 1, t: .82, h: 2.62, form: form([[kasten(2.02, .8, 1.62), F.weiss, 0, .44, 0], ...fuesse(.85, .65), [kasten(2.02, .75, 1.62), F.tuerkis, 0, 2.25, 0], [box(.3, 1.2, 1.55), F.weiss, -.85, 1.35, 0], [box(.3, 1.2, 1.55), F.weiss, .85, 1.35, 0], [box(1.45, 1.2, .1), F.tinte, 0, 1.35, -.75], [box(1.4, .06, 1.35), F.weiss, 0, .84, 0], ...schirm(.5, 2.25, .82, .6, .34, 0x63f0d8, 0), ...rippen(-.45, 2.08, .82, .7, 6, F.weiss), ...griff(-.82, 1.35, .79, .6), ...[-.6, 0, .6].flatMap(x => [[zyl(.22, .5), F.hell, x, 2.85, -.3], [dreh([[0, 0], [.22, 0], [.1, .16], [0, .16]]), F.tinte, x, 3.1, -.3]]), schlauch([[-.6, 3.2, -.3], [-.3, 3.45, -.3], [0, 3.22, -.3], [.3, 3.45, -.3], [.6, 3.2, -.3]], F.heiss, .04), [box(1.8, .1, .03), F.tuerkis, 0, .3, .82]]), huelle: [box(1.4, 1.1, .03), scheibe, 1.35, .79], strahl: glut },
    laser: { bett: .92, gross: 1.25, b: .97, t: .8, h: 2.45, form: form([[kasten(1.97, .8, 1.62), F.tinte, 0, .44, 0], ...fuesse(.82, .65), [kasten(1.97, .62, 1.62), F.tinte, 0, 2.15, 0], [box(.4, 1.1, 1.55), F.tinte, -.76, 1.35, 0], [box(.4, 1.1, 1.55), F.tinte, .76, 1.35, 0], [box(1.2, 1.1, .1), 0x0c1624, 0, 1.35, -.74], [box(1.2, .06, 1.3), F.grau, 0, .84, 0], ...schirm(-.5, 2.17, .82, .55, .28, 0xffd76a, 0), ...rippen(.45, 2.02, .82, .6, 5, F.gelb), ...griff(.66, 1.35, .79, .6, F.gelb), [zyl(.16, .55), F.grau, .55, 2.7, -.3], [zyl(.16, .55), F.grau, .1, 2.7, -.3], [zyl(.17, .06), F.gelb, .55, 2.82, -.3], [zyl(.17, .06), F.gelb, .1, 2.82, -.3], ...Array.from({ length: 7 }, (_, i) => [box(.14, .1, .03), i % 2 ? F.tinte : F.gelb, -.84 + i * .28, .68, .82])]), huelle: [box(1.15, 1, .03), scheibe, 1.35, .78], strahl: glutM },
    arm: { bett: .72, gross: 1.4, b: .95, t: .85, h: .32, arm: true, form: form([[kasten(1.95, .24, 1.8), F.tinte, 0, .16, 0], ...Array.from({ length: 9 }, (_, i) => [box(.13, .08, .02), i % 2 ? F.tinte : F.gelb, -.8 + i * .2, .18, .905]), [zyl(.34, .4, 24, .44), F.grau, 0, .46, .15], [zyl(.6, .06, 32), F.hell, 0, .68, .15], [zyl(.3, .35, 24, .36), F.gelb, 0, .42, -.68], [kasten(.36, .75, .36), F.gelb, 0, .92, -.68], [kasten(.4, 1.1, .4), F.weiss, -.72, .8, -.6], ...schirm(-.72, 1.1, -.38, .26, .2, 0xffd76a, 0), [zyl(.13, .9), F.blau, .7, .72, -.62], [dreh([[0, 0], [.13, 0], [.05, .12], [0, .14]]), F.grau, .7, 1.17, -.62], schlauch([[.7, 1.3, -.62], [.6, 1.6, -.7], [.3, 1.5, -.75], [.1, 1.3, -.7]], F.tinte, .03)]) },
  };
  // Fehldruck: ein Knäuel aus losem Filament
  const wirr = (() => {
    const p = []; let a = 0; for (let i = 0; i < 46; i++) { a += 1.9 + Math.sin(i * 7.3); const r = .12 + .2 * Math.abs(Math.sin(i * 2.7)); p.push(new T.Vector3(Math.cos(a) * r, .04 + .38 * Math.abs(Math.sin(i * 1.7)) * (1 - i / 70), Math.sin(a) * r)); }
    return form([[new T.TubeGeometry(new T.CatmullRomCurve3(p), 260, .013, 5), F.heiss]]);
  })();
  const paket = form([[box(.34, .28, .34), F.holz], [box(.07, .285, .345), F.gelb]]);
  const warn = form([[new T.ConeGeometry(.24, .4, 3), F.rot], [box(.05, .16, .4), F.weiss, 0, 0, 0]]);
  const tropfen = form([[kugel(.16), F.gelb, 0, -.03], [new T.ConeGeometry(.135, .24, 16), F.gelb, 0, .14]]);

  const kugelK = kugel(.075), lampen = { an: new T.MeshBasicMaterial({ color: 0x4dff9e }), aus: new T.MeshBasicMaterial({ color: 0xffc53d }), fehl: new T.MeshBasicMaterial({ color: 0xff3b3b }) };
  const leucht = new T.MeshBasicMaterial({ vertexColors: true });
  // Sichtbare Ausbauteile: 2 Lichtband, 3 Seitenlüfter, 4 goldene Ecken, 5 Krone
  function ausbau(M, st) {
    const g = new T.Group(), b = M.b + .03, t = M.t + .03, y = Math.min(M.h, .95) - .1, gold = [], x = M.b + .06;
    for (let i = 1; i < st; i++) gold.push([zyl(.055, .03, 5), F.gold, -M.b + .02 + i * .13, y - .12, t + .01, Math.PI / 2]);
    if (st >= 2) g.add(netz(form([[box(2 * b, .035, .03), 0x7fe9ff, 0, y, t], [box(2 * b, .035, .03), 0x7fe9ff, 0, y, -t], [box(.03, .035, 2 * t), 0x7fe9ff, -b, y, 0], [box(.03, .035, 2 * t), 0x7fe9ff, b, y, 0]]), leucht, false));
    if (st >= 3) gold.push([kasten(.12, .42, .5, .03), F.tinte, x, y - .32, 0], ...luefter(x + .07, y - .32, 0, .15, 'x'));
    if (st >= 4) for (const [a, c] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) gold.push([kasten(.13, .22, .13, .03), F.gold, a * M.b, .16, c * M.t]);
    if (gold.length) g.add(netz(form(gold)));
    if (st >= 5) { const kr = netz(krone); kr.position.set(-M.b + .25, M.h + .2, M.t - .3); kr.name = 'krone'; g.add(kr); }
    return g;
  }
  const krone = form([[zyl(.15, .1, 20), F.gold], ...[0, 1, 2, 3, 4].map(i => { const a = i * 1.257; return [new T.ConeGeometry(.05, .16, 8), F.gold, Math.cos(a) * .12, .12, Math.sin(a) * .12]; }), [kugel(.05), F.rot, 0, .06, .13]]);
  // Nachgerüstetes: durchsichtiges Gehäuse mit Kanten, Heizstäbe im Bauraum, Schild für die gehärtete Düse
  function umbau(M, d) {
    const g = new T.Group(), t = [], [b, h, l, y] = M.geh || [M.klar ? M.klar[0] : 1.4, 1.2, 2 * M.t - .14, 1.4];
    if (d.gh && M.geh) {
      const w = new T.Mesh(box(b, h, l), scheibe); w.position.y = y; w.renderOrder = 2; g.add(w);
      for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) t.push([box(.06, h, .06), F.weiss, x * b / 2, y, z * l / 2]);
      for (const q of [-1, 1]) { for (const z of [-1, 1]) t.push([box(b + .06, .06, .06), F.weiss, 0, y + q * h / 2, z * l / 2]); for (const x of [-1, 1]) t.push([box(.06, .06, l), F.weiss, x * b / 2, y + q * h / 2, 0]); }
    }
    if (d.hz) { const v = []; for (const q of [-.3, 0, .3]) v.push([box(b * .85, .05, .04), 0xff7a2f, 0, y + q, -l / 2 + .07]); g.add(netz(form(v), leucht, false)); t.push([kasten(.2, .34, .3, .03), F.heiss, -M.b - .08, .5, .25], ...luefter(-M.b - .2, .5, .25, .1, 'x')); }
    if (d.dh) t.push([kasten(.26, .16, .04, .01), F.hell, -M.b + .2, .2, M.t + .05], [new T.ConeGeometry(.045, .1, 10), F.tinte, -M.b + .2, .2, M.t + .085, Math.PI]);
    if (t.length) g.add(netz(form(t)));
    return g;
  }
  // Animierte Modelle aus maschinen.js: s = Maßstab, y = Höhe der Standfläche, M überschreibt Werte aus MODELL
  const KIT = {
    mini: { s: 1.6, y: .76, M: { form: form([...tisch(F.holz), [box(1.3, .05, 1.1), F.holz, 0, .2, 0], [kasten(.4, .3, .3), 0xd9aa74, .35, .38, 0]]), bettForm: null, balken: 0, geh: [1.46, 1.62, 1.26, 1.57] } },
    harz: { s: 1.6, y: .66, M: { form: form([[kasten(1.24, .6, 1.24), F.weiss, 0, .36, 0], ...fuesse(.48, .48), ...[-.3, .3].flatMap(x => [[kasten(.54, .44, .04, .02), F.lila, x, .36, .62], [box(.16, .03, .04), F.weiss, x, .5, .65]])]), h: .6, t: .6, huelle: null } },
  };
  // ---- Kern XY und Vierfarber: Kopf fährt auf Schienen, das Bett sinkt, Spulen drehen sich mit, die Tür öffnet sich
  const metall = new T.MeshStandardMaterial({ vertexColors: true, metalness: .55, roughness: .38 });
  const profilS = (l, x, y, z, a = 'y', f = 0x2b3442, d = .085) => { const m = a === 'y' ? [d, l, d] : a === 'x' ? [l, d, d] : [d, d, l], n = a === 'y' ? [.022, l, d + .006] : a === 'x' ? [l, .022, d + .006] : [d + .006, .022, l]; return [[box(...m), f, x, y, z], [box(...n), 0x141b26, x, y, z]]; };
  const schrauben = l => l.map(([x, y, z]) => [zyl(.018, .02, 8), F.hell, x, y, z, Math.PI / 2]);
  const SPF = [F.heiss, F.gelb, F.tuerkis, F.rosa];
  const reif = (r, d) => new T.TorusGeometry(r, d, 4, 18);
  function rolle(f, r = .25) { // Spule mit Speichen, Achse x
    const q = [0, 0, Math.PI / 2];
    return form([[zyl(r * .84, .13, 18), f, 0, 0, 0, ...q], ...[-.08, .08].flatMap(x => [[reif(r, .016), F.tinte, x, 0, 0, 0, Math.PI / 2], ...[0, 1, 2].map(i => [box(.02, r * 1.9, .05), F.tinte, x, 0, 0, i * Math.PI / 3])]), ...[-.045, 0, .045].map(x => [zyl(r * .855, .01, 18), F.weiss, x, 0, 0, ...q])]);
  }
  const XY = {
    kern: { w: .66, t: .56, duese: 1.8, hub: 1.02, b: 1.5,
      fest: () => [[kasten(1.5, .66, 1.3), F.weiss, 0, .41, 0], ...fuesse(.6, .5, F.tinte), [box(1.36, .02, 1.16), 0x141b26, 0, .75, 0], [kasten(1.1, .4, .03, .01), F.hell, 0, .36, .655], ...rippen(-.3, .24, .675, .4, 4), ...schirm(.38, .44, .665, .44, .26, 0x3fd0ff, -.12),
        [kasten(.18, .62, 1.2, .02), 0xdfe5ea, -.68, 1.4, -.02], [box(1.28, 1.24, .03), 0xdfe5ea, 0, 1.4, -.6], ...luefter(.34, 1.62, -.575, .13), [kasten(.2, .34, .16, .02), F.tinte, -.34, .96, -.52]],
      blank: () => [...[[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([a, c]) => profilS(1.36, a * .7, 1.42, c * .6)), ...[-.6, .6].flatMap(z => profilS(1.4, 0, 2.1, z, 'x')), ...[-.7, .7].flatMap(x => profilS(1.2, x, 2.1, 0, 'z')), ...[-.56, .56].map(x => [zyl(.02, 1.08, 10), F.hell, x, 1.94, 0, Math.PI / 2]), ...[-.45, .45].map(x => [zyl(.022, 1.2, 10), F.hell, x, 1.36, -.5]), [zyl(.018, 1.2, 8), F.gold, 0, 1.36, -.5], ...[[-.6, -.52], [.6, -.52], [-.6, .52], [.6, .52]].map(([x, z]) => [zyl(.05, .07, 14), F.hell, x, 1.99, z]), ...schrauben([[-.7, 2.1, .65], [.7, 2.1, .65], [-.7, .84, .65], [.7, .84, .65]])] },
    vier: { w: .76, t: .6, duese: 1.72, hub: .98, b: 1.68,
      fest: () => [[kasten(1.68, .56, 1.42), 0x2b3442, 0, .36, 0], ...fuesse(.7, .56), [box(1.5, .035, .02), F.heiss, 0, .58, .715], ...rippen(-.42, .2, .715, .5, 4), ...schirm(.46, .38, .715, .44, .26, 0x3fd0ff, -.1), [box(1.52, .02, 1.26), 0x141b26, 0, .65, 0], [box(1.5, 1.22, .03), 0x2b3442, 0, 1.3, -.66], ...luefter(-.45, 1.56, -.635, .13), ...luefter(.45, 1.56, -.635, .13),
        [kasten(.2, .3, .22, .03), F.gelb, .68, .82, -.5], [kasten(1.68, .1, 1.3, .03), F.weiss, 0, 2.02, 0], [kasten(1.68, .2, 1, .04), 0x2b3442, 0, 2.17, -.05], ...[-.57, -.19, .19, .57].map((x, i) => [box(.26, .04, .02), SPF[i], x, 2.17, .455])],
      blank: () => [...[[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([a, c]) => profilS(1.34, a * .78, 1.3, c * .65, 'y', 0x56657a)), ...[-.65, .65].flatMap(z => profilS(1.56, 0, 1.93, z, 'x', 0x56657a)), ...[-.66, .66].map(x => [zyl(.022, 1.2, 10), F.hell, x, 1.86, 0, Math.PI / 2]), ...[-.5, .5].map(x => [zyl(.024, 1.16, 10), F.hell, x, 1.26, -.55]), [zyl(.02, 1.16, 8), F.gold, 0, 1.26, -.55], ...[-.38, 0, .38].map(x => [box(.03, .34, .8), F.hell, x, 2.38, -.05])] },
  };
  // Halbkreis von (0,0,0) nach (1,0,0): wird zwischen Gehäuse und Kopf gespannt
  const bogen = (f, r) => form([[new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => { const a = i / 8 * Math.PI; return new T.Vector3(.5 - .5 * Math.cos(a), Math.sin(a) * .42, 0); })), 12, r, 5), f]]);
  function baueXY(k, d) {
    const X = XY[d.art], g = k.g, x = k.xy = { X, spulen: [], auf: 0 }, teil = (t, m = metall, sch = true) => { const n = netz(t.isBufferGeometry ? t : form(t), m, sch); g.add(n); return n; }, fein = [];
    teil(X.blankForm || (X.blankForm = form(X.blank())));
    x.licht = teil([[box(X.b - .5, .03, .05), 0xfff6d8, 0, X.duese + .17, -X.t + .02]], leucht, false);
    x.bruecke = teil([[box(X.w * 2 - .16, .07, .06), F.hell, 0, 0, 0], [box(X.w * 2 - .16, .018, .075), 0x141b26, 0, 0, 0], ...[-1, 1].map(a => [kasten(.14, .13, .2, .02), F.tinte, a * (X.w - .1), .02, 0]), [box(X.w * 2 - .2, .035, .012), 0x141b26, 0, .075, .05]], metall, false);
    x.bruecke.position.y = X.duese + .14;
    x.kopf = teil([[kasten(.22, .26, .17, .03), d.art === 'vier' ? F.weiss : 0x2b3442, 0, .17, .1], [box(.15, .15, .01), F.heiss, 0, .17, .19], [zyl(.055, .02, 20), 0x141b26, 0, .17, .197, Math.PI / 2], [kasten(.1, .06, .1, .01), F.hell, 0, .035, .08], [new T.ConeGeometry(.036, .07, 12), F.gold, 0, -.025, .08, Math.PI]], metall, false);
    x.rad = netz(form([0, 1, 2, 3].map(i => [box(.09, .018, .006), F.hell, 0, 0, 0, 0, 0, i * Math.PI / 4])), matte, false); x.rad.position.set(0, .17, .21); x.kopf.add(x.rad);
    x.schlauch = netz(bogen(F.weiss, .016), matte, false); g.add(x.schlauch);
    const hoch = d.art === 'vier' ? 2.42 : 1.5;
    (d.art === 'vier' ? [-.57, -.19, .19, .57] : [0]).forEach((q, i) => { const n = netz(rolle(d.art === 'vier' ? SPF[i] : F.tuerkis, d.art === 'vier' ? .23 : .27), matte); n.position.set(...(d.art === 'vier' ? [q, hoch, -.05] : [.92, 1.42, -.15])); g.add(n); x.spulen.push(n); });
    if (d.art === 'kern') teil([[zyl(.04, .2, 12), F.hell, .86, 1.42, -.15, 0, 0, Math.PI / 2], [box(.06, .16, .1), F.tinte, .76, 1.42, -.15]], metall, false);
    x.tuer = new T.Group(); x.tuer.position.set(-X.b / 2 + .08, 0, X.t + .1); const br = X.b - .16, yh = d.art === 'vier' ? 1.16 : 1.24, ym = d.art === 'vier' ? 1.3 : 1.42;
    const sch = new T.Mesh(box(br, yh, .02), scheibe); sch.position.set(br / 2, ym, 0); sch.renderOrder = 2;
    x.tuer.add(sch, netz(form([[box(br, .04, .035), F.tinte, br / 2, ym + yh / 2, 0], [box(br, .04, .035), F.tinte, br / 2, ym - yh / 2, 0], [box(.04, yh, .035), F.tinte, .02, ym, 0], [box(.04, yh, .035), F.tinte, br - .02, ym, 0], [kasten(.035, .3, .05, .01), F.hell, br - .08, ym, .045]]), metall, false)); g.add(x.tuer);
    x.fein = [x.rad, x.schlauch, x.licht, ...fein]; k.bett.position.y = X.duese; x.bx = -X.w + .25; x.bz = -X.t + .22;
  }
  function xyBild(k, d, dt, arbeitet, stufe) {
    const x = k.xy, X = x.X, q = masseVon(d.produkt), h = q.y * k.M.gross, voll = !d.laeuft && d.aus > 0, fort = voll ? 1 : d.laeuft ? d.fort : 0;
    if (arbeitet) k.phase = (k.phase || 0) + dt * 2.4 * Math.min(2.4, Math.sqrt(Sim.DRUCKER[d.art].tempo * Sim.PROFILE[d.profil].tempo) * .6 * (1 + stufe * .05));
    const f = (k.phase || 0) * 2.2, l = Math.min(1, dt * 5);
    // Kopf umfährt die Form, jede vierte Runde füllt er im Zickzack. Der Vierfarber spült zwischendurch rechts hinten
    let zx, zz; const runde = Math.floor(f / 6.283), spuelt = d.art === 'vier' && d.bunt && runde % 5 === 4;
    if (!arbeitet) { zx = -X.w + .25; zz = -X.t + .22; } else if (spuelt) { zx = .56; zz = -.42; } else {
      const r = .42 * k.M.gross; zx = Math.cos(f) * q.x * r; zz = Math.sin(f) * q.z * r; if (runde % 4 === 3) { zx = Math.sin(f * 7) * q.x * r * .8; zz = ((f / 6.283) % 1 - .5) * q.z * r * 1.6; } }
    const w = arbeitet && !spuelt ? Math.min(1, dt * 22) : l; x.bx += (zx - x.bx) * w; x.bz += (zz - x.bz) * w;
    x.bruecke.position.z = x.bz - .08; x.kopf.position.set(x.bx, X.duese + .06, x.bz - .08); if (arbeitet) x.rad.rotation.z += dt * 30;
    const ziel = voll ? X.hub : X.duese - fort * h - .005; k.bett.position.y += (ziel - k.bett.position.y) * (arbeitet ? 1 : l); k.bett.position.z = 0;
    for (const o of x.fein) o.visible = !xyFern;
    if (!xyFern) { const ax = -X.w + .2, ay = X.duese + .3, az = -X.t + .1, dx = x.bx - ax, dz = x.bz - az, L = Math.max(.15, Math.hypot(dx, dz)); x.schlauch.position.set(ax, ay, az); x.schlauch.rotation.y = -Math.atan2(dz, dx); x.schlauch.scale.set(L, d.art === 'vier' ? .28 : .5, 1); }
    const an = d.art === 'vier' ? (d.bunt ? runde % 4 : 0) : 0; if (arbeitet) x.spulen[an].rotation.x -= dt * 1.3;
    x.auf += ((voll ? 1 : 0) - x.auf) * l; x.tuer.rotation.y = -x.auf * 1.9; if (!xyFern) x.licht.visible = d.laeuft || voll;
    k.teil.visible = d.laeuft || voll; k.wirr.visible = d.fehl; k.ebene.constant = voll ? 99 : (k.bett.position.y + fort * h) * k.g.scale.y + .03;
  }
  let xyFern = false;     // viele Drucker und weit weg: Kleinteile ausblenden
  const KITGROSS = .62;   // Größe der Produkte auf diesen Maschinen
  const MA = () => window.Maschinen && window.Maschinen.version ? window.Maschinen : null;
  const masse = {};
  function masseVon(p) { if (!masse[p]) { const g = produktForm[p]; g.computeBoundingBox(); masse[p] = g.boundingBox.getSize(new T.Vector3()); } return masse[p]; }
  function kitStart(k, d) {
    const s = KIT[d.art].s, q = masseVon(d.produkt), f = KITGROSS / s, zeit = Sim.PRODUKTE[d.produkt].zeit / Sim.tempo(d);
    k.teil.scale.setScalar(f); k.teil.position.set(0, 0, 0); k.teil.rotation.set(0, Math.PI / 2, 0);
    k.kit.start({ name: d.produkt, mesh: k.teil, h: q.y * f, rx: q.z * f * .4, rz: q.x * f * .4, runden: Math.max(2, Math.min(40, zeit * (ruhig ? .1 : .8))), stufen: Math.round(Math.max(5, Math.min(40, zeit * .8))) });
  }
  // Bewegt Krümel Mini und Harzwerk. Fortschritt, Fehldruck und fertige Teile kommen aus sim.js
  function kitBild(k, d, dt) {
    const m = k.kit, K = KIT[d.art], voll = k.haelt || (!d.laeuft && d.aus > 0), fort = voll ? 1 : d.fort;
    if (!voll && !d.laeuft) { m.clear(); k.alt = 2; } else if (!voll && d.fort < k.alt - .0005) kitStart(k, d); else if (voll && !m.item) { kitStart(k, d); }
    k.alt = voll ? (k.haelt ? 2 : 1) : d.laeuft ? d.fort : 2;
    k.rest = (k.rest || 0) + dt;
    // Bei vielen Maschinen jede nur jedes zweite Bild bewegen
    if (k.rest > 0 && ((bildNr + d.id) % k.takt === 0)) { m.folge(fort, d.fehl, k.rest); k.rest = 0; }
    k.teil.visible = !!m.item; const y = k.g.position.y + (K.y + m.bettHoehe * K.s) * k.g.scale.y;
    if (d.art === 'harz') { k.teil.visible = k.teil.visible && !d.fehl; k.wirr.visible = d.fehl; k.ebene.normal.set(0, 1, 0); k.ebene.constant = -y; }
    else { k.wirr.visible = false; k.ebene.constant = m.state === 'park' || m.state === 'ready' ? 99 : y + m.progress * masseVon(d.produkt).y * KITGROSS * k.g.scale.y + .004; }
  }
  function baueDrucker(d, fein) {
    const kit = MA() && KIT[d.art], M = kit ? { ...MODELL[d.art], ...kit.M } : MODELL[d.art], g = new T.Group(), k = { g, M, art: d.art, neu: uhr };
    g.add(netz(XY[d.art] ? XY[d.art].form || (XY[d.art].form = form(XY[d.art].fest())) : M.form));
    k.mat = schichten(new T.MeshStandardMaterial({ vertexColors: true, roughness: .6, side: T.DoubleSide }), 26);
    k.ebene = new T.Plane(new T.Vector3(0, -1, 0), 0); k.mat.clippingPlanes = [k.ebene]; k.mat.clipShadows = true;
    k.teil = netz(produktForm[d.produkt], k.mat); k.teil.scale.setScalar(M.gross);
    k.bett = new T.Group(); k.bett.position.y = M.bett; k.bett.add(k.teil);
    if (M.bettForm) { const b = netz(M.bettForm); b.position.y = -.025; k.bett.add(b); }
    k.wirr = netz(wirr); k.bett.add(k.wirr); g.add(k.bett);
    if (M.arm) {
      const glied = (l, a) => netz(form([[kasten(a, l, a, .04), F.gelb], [zyl(a * .75, a * 1.35, 18), F.tinte, 0, l / 2, 0, 0, 0, Math.PI / 2]]));
      k.ober = glied(.95, .22); k.unter = glied(.95, .16); k.kopf = netz(form([[zyl(.07, .3, 14, .1), F.tinte, 0, .22], [new T.ConeGeometry(.05, .12, 10), F.gold, 0, .04, 0, Math.PI]]));
      k.punkt = new T.Mesh(kugel(.06), glutM); g.add(k.ober, k.unter, k.kopf, k.punkt);
    }
    k.lampe = new T.Mesh(kugelK, lampen.aus); k.lampe.position.set(M.b - .12, M.h + .08, M.t - .12); g.add(k.lampe);
    if (XY[d.art]) baueXY(k, d); else if (M.balken) { k.balken = netz(form([[box(M.balken, .07, .07), F.grau]]), matte, false); k.kopf = netz(kopfForm, matte, false); g.add(k.balken, k.kopf); }
    if (M.klar && !XY[d.art]) { const [b, h, l, y, z] = M.klar, w = new T.Mesh(box(b, h, l), scheibe); w.position.set(0, y, z); w.renderOrder = 2; g.add(w); }
    if (M.huelle) { const [f, m, y, z = 0] = M.huelle, h = new T.Mesh(f, m); h.position.set(0, y, z); h.renderOrder = 2; g.add(h); }
    if (M.huelle && M.huelle[1] === glas) { k.platte = netz(form([[box(.6, .07, .5), F.grau], [box(.1, .25, .1), F.grau, 0, .15, 0]])); g.add(k.platte); }
    if (M.strahl) { k.strahl = new T.Mesh(zyl(.012, 1, 6), M.strahl); k.punkt = new T.Mesh(kugel(.05), M.strahl); g.add(k.strahl, k.punkt); }
    k.marke = {}; for (const [n, f] of [['aus', paket], ['fehl', warn], ['leer', tropfen]]) { const m = netz(f, matte, false); m.position.y = 3; m.visible = false; g.add(m); k.marke[n] = m; }
    if (kit) {
      k.kit = MA().drucker(d.art, fein); k.fein = !!fein; k.alt = 2; k.takt = 1; k.sockel = new T.Group(); k.sockel.position.y = kit.y; k.sockel.scale.setScalar(kit.s); k.sockel.rotation.y = -Math.PI / 2; k.sockel.add(k.kit.object); g.add(k.sockel);
      k.wirr.scale.setScalar(.7); if (d.art === 'harz') k.bett.position.set(0, kit.y + k.kit.bettHoehe * kit.s, .06);
    }
    k.klick = new T.Mesh(box(2.1, 2.9, 2.2)); k.klick.position.y = 1.45; k.klick.visible = false; k.klick.userData.d = d.id; g.add(k.klick);
    return k;
  }

  // ---- Greifarm mit Förderband. Die Zeiten stehen in sim.js (ARM), die Bewegung in code/druckerei.js
  const armGross = 2.118, bandGross = 1.5, ABLAGE = { x: 1.3, y: .9, z: -1 };
  const armFuss = form([[box(2.3, .03, 2.1), F.tinte, 0, .015, 0], ...[-1, 1].flatMap(q => [[box(2.3, .012, .07), F.gelb, 0, .034, q * 1.01], [box(.07, .012, 2.1), F.gelb, q * 1.11, .034, 0], [box(.1, .86, .1), F.tinte, q * ABLAGE.x, .43, ABLAGE.z], [box(.34, .03, .34), F.tinte, q * ABLAGE.x, .015, ABLAGE.z], [kasten(.44, .05, .44, .015), F.gold, q * ABLAGE.x, ABLAGE.y - .025, ABLAGE.z]])]);
  // Ersatz, falls die Modelle nicht laden
  const armErsatz = form([[zyl(.6, .3, 28), F.tinte, 0, .15, -.4], [zyl(.42, .2, 24), F.heiss, 0, .4, -.4], [kasten(.26, 1.2, .26), F.tinte, 0, 1, -.5, -.25], [kasten(.2, 1, .2), F.heiss, 0, 1.6, -.2, 1.3], [box(.3, .12, .12), F.grau, 0, 1.48, .35], [box(2, .1, .4), F.tinte, -.2, .35, .95], [box(1.9, .3, .1), F.grau, -.2, .15, .95], [kasten(.36, .24, .36), F.heiss, 1.02, .14, .95]]);
  const arme = new Map();
  function baueArm(a, fein) {
    const g = new T.Group(), z = { g, fahrt: a.fahrt, fein: !!fein, neu: uhr, ma: MA() }; g.add(netz(armFuss));
    if (z.ma) {
      z.arm = z.ma.arm(fein); z.band = z.ma.band(); const A = new T.Group(), B = new T.Group();
      A.scale.setScalar(armGross); A.position.set(0, .03, -.4); A.rotation.y = -Math.PI / 2; A.add(z.arm.object);
      B.scale.setScalar(bandGross); B.position.set(-.2, .03, .95); B.add(z.band.object); g.add(A, B);
    } else g.add(netz(armErsatz));
    z.klick = new T.Mesh(box(2.1, 2.2, 2.2)); z.klick.position.y = 1.1; z.klick.visible = false; z.klick.userData.arm = a.id; g.add(z.klick);
    return z;
  }
  function weg(z) { sz.remove(z.g); if (z.teil) { sz.remove(z.teil); z.teil = null; } if (z.halter) z.halter.haelt = false; }
  // Startet die sichtbare Fahrt: fertiges Teil vom offenen Druckbett oder von der Ablage daneben
  function fahre(s, z, a) {
    const d = s.drucker.find(d => d.id === a.zu), k = d && drucker.get(d.id); if (!k) return;
    const seite = Math.sign(Sim.platzPos(d.platz).x - z.g.position.x), bett = k.kit && !d.gh && !d.fehl && (!d.laeuft || d.fort < .25), q = masseVon(d.produkt), f = KITGROSS / armGross, hang = bett && d.art === 'harz';
    const t = new T.Group(), n = netz(inFarbe(d.produkt, ton(d.farbe, d.fil, d.bunt))); n.scale.setScalar(f); t.add(n); t.scale.setScalar(armGross);
    t.userData = { name: d.produkt, grip: q.y * f * .5, gripRadius: Math.min(.12, Math.max(q.x, q.z) * f * .42) };
    if (bett) { k.g.updateWorldMatrix(true, false); k.sockel.updateWorldMatrix(true, false); t.position.copy(k.sockel.localToWorld(k.kit.ablageort)); if (hang) t.rotation.x = Math.PI; t.visible = false; k.haelt = true; z.halter = k; }
    else t.position.set(z.g.position.x + seite * ABLAGE.x, ABLAGE.y + .02, z.g.position.z + ABLAGE.z);
    sz.add(t); z.teil = t; z.g.updateWorldMatrix(true, true);
    z.arm.transfer({ item: t, hanging: hang, take() {
      t.visible = !(a.phase === 'her' && !a.last); z.teil = null;   // jemand war schneller: der Arm kommt leer zurück
      if (z.halter) { z.halter.haelt = false; z.halter = null; }
    } }, z.band.dropPoint(), i => { if (i.visible) z.band.put(i); else i.removeFromParent(); });
  }
  function bewegeArme(s, dt) {
    const da = new Set(), ma = MA();
    for (const a of s.arme) {
      let z = arme.get(a.id); da.add(a.id); const fein = !!ma && ma.fein && s.arme.length <= 2 && G.stufe < 2;
      if (z && (!!z.ma !== !!ma || (z.fein !== fein && !(z.arm && z.arm.busy) && !z.band.items.length))) { weg(z); z = null; }
      if (!z) { z = baueArm(a, fein); arme.set(a.id, z); sz.add(z.g); }
      const p = Sim.platzPos(a.platz, s.ort);
      if (zieh && zieh.t.arm === a.id && zieh.weg >= 7) { z.g.position.set(zieh.x, .3, zieh.z); continue; }
      if (z.g.position.x !== p.x || z.g.position.z !== p.z) { if (z.arm && z.arm.busy) { weg(z); z = baueArm(a, fein); arme.set(a.id, z); sz.add(z.g); } z.g.position.set(p.x, 0, p.z); }
      if (!z.arm || ruhig) { z.fahrt = a.fahrt; continue; }
      if (z.fahrt !== a.fahrt && !z.arm.busy) { z.fahrt = a.fahrt; if (a.phase === 'hin') fahre(s, z, a); }
      z.arm.speed = Sim.armTempo(a); if (dt) { z.arm.update(dt); z.band.update(dt); }
    }
    for (const [id, z] of arme) if (!da.has(id)) { weg(z); arme.delete(id); }
  }

  // ---- Förderstraße: Bänder zwischen den Reihen, am Gang entlang und zum Versandtisch
  let strecke = null, streckeKey = ''; const fracht = [];
  function bahnForm(b, reihen) {
    const t = [], band = (x0, x1, z0, z1) => {
      const q = x1 - x0 > z1 - z0, l = q ? x1 - x0 : z1 - z0, x = (x0 + x1) / 2, z = (z0 + z1) / 2, r = q ? (w, h, d) => box(w, h, d) : (w, h, d) => box(d, h, w);
      t.push([r(l, .1, .42), 0x2b3442, x, .2, z], [r(l, .012, .34), 0x59636f, x, .257, z]); for (const a of [-1, 1]) t.push([r(l, .1, .03), F.gelb, x + (q ? 0 : a * .2), .25, z + (q ? a * .2 : 0)]);
      for (let i = 0, n = Math.floor(l / .45); i < n; i++) { const o = -l / 2 + .3 + i * .45; t.push([r(.03, .014, .34), 0x3a4657, x + (q ? o : 0), .258, z + (q ? 0 : o)]); }
      for (let i = 0, n = Math.max(2, Math.round(l / 2.4)); i < n; i++) { const o = -l / 2 + .2 + i * (l - .4) / (n - 1); t.push([r(.08, .16, .38), F.tinte, x + (q ? o : 0), .08, z + (q ? 0 : o)]); }
    };
    for (const z of reihen) band(b.x0, b.x - .2, z - .2, z + .2);
    if (b.zL - Math.min(...reihen) > .5) band(b.x - .2, b.x + .2, Math.min(...reihen) - .2, b.zL - .21);
    band(b.x - .2, b.ende, b.zL - .2, b.zL + .2); return form(t);
  }
  // Band vom Packtisch nach draußen zum Lagerregal
  let lagerBand = null;
  function baueLagerBand(ort) {
    const b = Sim.lagerBahn(), t = [], band = (l, quer, x, z) => { const r = quer ? (w, h, d) => box(w, h, d) : (w, h, d) => box(d, h, w); t.push([r(l, .1, .42), 0x2b3442, x, .2, z], [r(l, .012, .34), 0x59636f, x, .257, z]); for (const a of [-1, 1]) t.push([r(l, .1, .03), F.gelb, x + (quer ? 0 : a * .2), .25, z + (quer ? a * .2 : 0)]);
      for (let i = 0, n = Math.floor(l / .45); i < n; i++) { const o = -l / 2 + .3 + i * .45; t.push([r(.03, .014, .34), 0x3a4657, x + (quer ? o : 0), .258, z + (quer ? 0 : o)]); } };
    band(b.x - b.xa + .2, true, (b.x + b.xa) / 2 + .1, b.z); band(b.z - b.ende - .2, false, b.x, (b.z + b.ende) / 2 - .1);
    const n = Math.max(2, Math.round((b.z - b.ende) / 1.8)); for (let i = 0; i < n; i++) t.push([box(.38, .48, .08), F.tinte, b.x, -.08, b.ende + .2 + i * (b.z - b.ende - .2) / (n - 1)]);
    lagerBand = netz(form(t), metall); lagerBand.userData.ort = ort; sz.add(lagerBand);
  }
  function bewegeStrecke(s) {
    const an = !!Sim.stufe('strasse'), b = an && Sim.bahnen(), sp = Sim.ORTE[s.ort].sp, reihen = an ? b.reihen.filter((z, i) => [...s.drucker, ...s.arme].some(d => Math.floor(d.platz / sp) === i)) : [], key = an ? s.ort + ':' + reihen.length + ':' + reihen[0] + ':' + reihen[reihen.length - 1] : '';
    if (key !== streckeKey) { streckeKey = key; if (strecke) { sz.remove(strecke); strecke.geometry.dispose(); strecke = null; } if (reihen.length) { strecke = netz(bahnForm(b, reihen), metall); sz.add(strecke); } }
    if (an && !lagerBand) baueLagerBand(s.ort); if (lagerBand && (!an || lagerBand.userData.ort !== s.ort)) { sz.remove(lagerBand); lagerBand.geometry.dispose(); lagerBand = null; }
    const alles = an ? [...s.strecke.slice(0, 30), ...Sim.zumLager.slice(0, 15).filter(Sim.lagerPunkt)] : s.strecke, n = Math.min(45, alles.length); while (fracht.length < n) { const m = netz(paket, matte); sz.add(m); fracht.push(m); }
    fracht.forEach((m, i) => { m.visible = i < n; if (i >= n) return; const t = alles[i], [p, fil, , z, f] = t.was.split(':'), [x, zz] = t.z == null ? Sim.lagerPunkt(t) : Sim.bandPunkt(t); m.geometry = t.karton ? paket : inFarbe(p, ton(f, fil, z && z.includes('b'))); m.scale.setScalar(t.karton ? .8 : .62); m.position.set(x, .265, zz); m.rotation.y = i; });
  }

  // Wandmuster als flache Auflagen: [Form, Farbe, entlang der Wand, Höhe]
  const ton2 = (f, m) => new T.Color(f).multiplyScalar(m).getHex();
  function muster(art, b, h, wand, f) {
    const t = [], flach = (w, hh) => box(w, hh, .012);
    if (art === 'holz') { t.push([flach(b, .9), f, 0, .47]); for (let x = -b / 2 + .4; x < b / 2; x += .4) t.push([box(.025, .9, .018), ton2(f, .72), x, .47]); t.push([box(b, .05, .04), ton2(f, .72), 0, .92]); }
    if (art === 'ziegel') { t.push([flach(b, h - .05), f, 0, h / 2]); for (let y = .3; y < h; y += .3) t.push([box(b, .02, .016), ton2(f, .8), 0, y]); for (let i = 0, y = .15; y < h; y += .3, i++) for (let x = -b / 2 + .5 + i % 2 * .6; x < b / 2 - .45; x += 1.2) if ((i * 5 + Math.round(x * 3)) % 3) t.push([box(.56, .25, .018), ton2(f, (i + Math.round(x)) % 2 ? .86 : 1.14), x, y]); }
    if (art === 'tapete') for (let x = -b / 2 + .3; x < b / 2 - .1; x += .7) t.push([flach(.3, h - 1.35), ton2(wand, .88), x, 1.3 + (h - 1.35) / 2]);
    if (art === 'punkte') for (let i = 0, y = 1.6; y < h - .1; y += .42, i++) for (let x = -b / 2 + .3 + i % 2 * .35; x < b / 2 - .1; x += .7) t.push([zyl(.07, .012, 10), ton2(wand, .8), x, y, 0, Math.PI / 2]);
    return t.map(([g, f, x, y, , rx]) => [rx ? g.rotateX(rx) : g, f, x, y]);
  }
  // ---- Anbauten. Türseite ist rechts, die hohe Außenwand links. Jede Stufe stellt etwas dazu.
  const ZBODEN = { lager: 0x9aa6b2, pause: 0xc99a6b, labor: 0xdfe5ea, laden: 0xc7a27a }, zimmerKlick = [];
  const kiste = (x, y, z, d = 0, f = 0xd9aa74) => [[box(.5, .4, .46), f, x, y + .2, z, 0, d], [box(.1, .405, .465), F.gelb, x, y + .2, z, 0, d]];
  const ZTEIL = {
    lager: [() => [...[.5, 1.1, 1.7].map(y => [box(.6, .06, 3.4), F.holz, -1.6, y, 0]), ...[-1.65, 0, 1.65].flatMap(z => [-1.85, -1.35].map(x => [box(.07, 1.85, .07), F.blau, x, .92, z])), ...kiste(-1.6, .53, -1.1), ...kiste(-1.6, .53, -.4, .1, 0xc4915a), ...kiste(-1.6, .53, .8), ...kiste(-1.6, 1.13, .4, 0, 0xc4915a), ...kiste(-1.6, 1.13, 1.2), ...spule(F.heiss, -1.6, 1.38, -1.2, 'z'), ...spule(F.tuerkis, -1.6, 1.38, -.6, 'z')],
      () => [[box(1.3, .12, 1.1), F.holz, .5, .08, -1.3], ...kiste(.2, .14, -1.5), ...kiste(.75, .14, -1.5, 0, 0xc4915a), ...kiste(.2, .14, -1), ...kiste(.75, .14, -1), ...kiste(.45, .54, -1.3, .2), ...[F.gelb, F.rosa, F.lila].flatMap((f, i) => spule(f, -1.6, 1.98, -1 + i * .8, 'z'))],
      () => [[box(1.1, .1, .8), F.heiss, .3, .25, 1.2], [box(.06, .9, .7), F.tinte, -.25, .7, 1.2], ...[-.1, .7].flatMap(x => [.88, 1.52].map(z => [zyl(.1, .08, 14), F.tinte, x, .11, z, Math.PI / 2])), ...kiste(.1, .3, 1.2), ...kiste(.62, .3, 1.2, .15, 0xc4915a), ...kiste(.35, .7, 1.2, -.1)]],
    pause: [() => [[box(2.1, .02, 1.8), F.tuerkis, -.5, .03, 0], [box(1.8, .022, 1.5), 0xf4ead8, -.5, .032, 0], ...sofa(-1.45, 0, Math.PI / 2, F.heiss), [zyl(.42, .06, 24), F.holz, -.2, .42, 0], [zyl(.05, .4, 10), F.tinte, -.2, .22, 0], [zyl(.06, .1, 14), F.weiss, -.1, .5, .1], [zyl(.06, .1, 14), F.gelb, -.35, .5, -.1]],
      () => [[kasten(2, .85, .6), F.weiss, 0, .43, -1.7], [box(2.05, .06, .65), F.holz, 0, .88, -1.7], [box(.6, .03, .4), F.hell, .5, .92, -1.7], [kasten(.3, .4, .3), F.rot, -.65, 1.11, -1.7], [zyl(.1, .2, 14, .07), F.hell, -.15, 1.01, -1.7], ...DEKO.pflanze().map(([g, f, x = 0, y = 0, z = 0, ...d]) => [g, f, x - 1.55, y, z + 1.5, ...d])],
      () => [[kasten(1.5, .2, .85), F.holz, .6, .62, 1.3], [box(1.35, .02, .7), 0x3f9d57, .6, .73, 1.3], ...[[-.05, 1], [1.25, 1], [-.05, 1.6], [1.25, 1.6]].map(([x, z]) => [box(.1, .55, .1), F.tinte, x, .28, z]), ...[[.3, 1.2, F.rot], [.7, 1.4, F.gelb], [.95, 1.15, F.weiss], [.5, 1.45, F.blau]].map(([x, z, f]) => [kugel(.045), f, x, .78, z]), [box(1, .02, .03), F.holz, .55, .76, 1.3, 0, .4]]],
    labor: [() => [[kasten(.7, .85, 3.2), F.weiss, -1.55, .43, 0], [box(.75, .06, 3.3), F.tinte, -1.55, .88, 0], [kasten(.08, .5, .75), F.tinte, -1.75, 1.3, -.9], [zyl(.13, .3, 16, .05), F.rosa, -1.5, 1.06, .1], [zyl(.1, .24, 16, .04), F.tuerkis, -1.35, 1.03, .4], [zyl(.06, .3, 12), F.gelb, -1.6, 1.06, .6], [kasten(.3, .1, .3), F.hell, -1.5, .96, 1.2], [box(.08, .45, .08), F.hell, -1.62, 1.2, 1.2], [zyl(.05, .28, 12), F.tinte, -1.48, 1.3, 1.2, 0, 0, .3]],
      () => [[box(1.8, 1, .05), F.hell, .3, 1.6, -2.03], [box(1.7, .9, .06), F.weiss, .3, 1.6, -2.02], [box(.6, .04, .07), F.blau, 0, 1.8, -2.01], [box(.9, .04, .07), F.heiss, .2, 1.6, -2.01], [box(.4, .04, .07), F.blau, -.1, 1.4, -2.01], [kasten(.9, .7, .7), F.holz, .4, .35, -1.5], [kasten(.55, .6, .5), F.tinte, .4, 1, -1.5], [box(.42, .4, .02), 0xf7a23b, .4, 1.02, -1.24]],
      () => [[kasten(.8, 1.7, .7), F.tinte, .5, .85, 1.45], [zyl(.4, .25, 20), F.hell, -.7, .15, 1.4], [zyl(.4, .1, 20), F.hell, -.7, 1.6, 1.4], [dreh([[0, 0], [.1, 0], [.04, .2], [.14, .45], [0, .6]], 14), F.gold, -.7, .55, 1.4]]],
    laden: [() => [...[.55, 1.15, 1.75].map(y => [box(.45, .06, 3.4), F.holz, -1.7, y, 0]), [box(.05, 1.9, 3.4), F.weiss, -1.93, .95, 0], ...[.58, 1.18, 1.78].flatMap((y, j) => [-1.3, -.65, 0, .65, 1.3].map((z, i) => [i % 2 ? dreh([[0, 0], [.1, 0], [.15, .18], [.07, .3], [.1, .36], [0, .36]], 14) : kasten(.24, .26, .24), SPULEN[(i + j * 3) % 8], -1.65, y + (i % 2 ? 0 : .13), z])), [kasten(.6, .9, 1.5), F.heiss, .7, .45, -1.15], [box(.7, .07, 1.6), F.holz, .7, .92, -1.15], [kasten(.3, .22, .34), F.tinte, .7, 1.06, -1.4], [box(.05, .2, .3), F.hell, .6, 1.25, -1.4, 0, 0, .3]],
      () => [[zyl(.6, .07, 28), F.weiss, -.2, .7, .9], [zyl(.06, .68, 12), F.tinte, -.2, .35, .9], [zyl(.35, .05, 24), F.tinte, -.2, .05, .9], [zyl(.3, .05, 24), F.holz, -.2, 1, .9], [zyl(.03, .3, 8), F.tinte, -.2, .86, .9], ...[0, 1, 2, 3, 4].map(i => [kugel(.1), SPULEN[i + 2], -.2 + Math.cos(i * 1.257) * .44, .82, .9 + Math.sin(i * 1.257) * .44]), [dreh([[0, 0], [.1, 0], [.14, .15], [.05, .28], [0, .28]], 14), F.lila, -.2, 1.03, .9]],
      () => [[box(1.3, .02, 3), F.lila, -.4, .025, 0], [box(1.1, .022, 2.8), 0xf4ead8, -.4, .027, 0], [kasten(.7, .4, .7), F.gold, 1, .2, 1.35], [dreh([[0, 0], [.2, 0], [.28, .3], [.1, .55], [.16, .75], [0, .75]], 24), F.rosa, 1, .42, 1.35]]],
  };
  const ZLEUCHT = { lager: [], pause: [], labor: [() => [[box(.02, .4, .65), 0x3fd0ff, -1.7, 1.32, -.9]], () => [], () => [...[1.4, 1.15, .9].map((y, i) => [box(.5, .05, .02), [0x4dff9e, 0x3fd0ff, F.gelb][i], .5, y, 1.81]), [zyl(.3, .03, 20), 0x7fe9ff, -.7, .29, 1.4]]], laden: [() => [], () => [], () => zeichenOffen()] };
  const zeichenOffen = () => [[box(.03, .5, 1.5), 0xff6ad0, -1.9, 2.3, 0], [box(.04, .36, 1.36), F.tinte, -1.9, 2.3, 0], ...[-.45, -.15, .15, .45].map(z => [new T.TorusGeometry(.09, .025, 8, 16), 0x6af3ff, -1.87, 2.3, z, 0, Math.PI / 2])];
  function sofa(x, z, d, f) { const c = Math.cos(d), s = Math.sin(d); return [[1.7, .3, .75, 0, .25, 0], [1.7, .5, .2, 0, .55, -.3], [.2, .45, .75, -.85, .36, 0], [.2, .45, .75, .85, .36, 0], [.68, .12, .55, -.36, .45, .06], [.68, .12, .55, .36, .45, .06]].map(([w, h, t, a, y, b], i) => [kasten(w, h, t), i > 3 ? ton2(f, 1.15) : f, x + a * c + b * s, y, z - a * s + b * c, 0, d]); }
  function zimmerTeil(id, st) {
    const g = new T.Group(), t = [[box(4, .1, 4.2), ZBODEN[id], 0, -.03, 0]], l = [];
    if (id === 'labor') for (let i = -1.4; i < 2; i += .7) t.push([box(.02, .006, 4.2), 0xbcc7d0, i, .021, 0], [box(4, .006, .02), 0xbcc7d0, 0, .021, i]); if (id === 'laden' || id === 'pause') for (let z = -1.75; z < 2; z += .35) t.push([box(4, .006, .02), ton2(ZBODEN[id], .8), 0, .021, z]);
    for (let i = 0; i < st; i++) { t.push(...ZTEIL[id][i]()); if (ZLEUCHT[id][i]) l.push(...ZLEUCHT[id][i]()); }
    g.add(netz(form(t))); if (l.length) g.add(netz(form(l), leucht, false)); return g;
  }
  // ---- Raum
  function baueRaum(ort) {
    if (raum) { sz.remove(raum); raum.traverse(o => { if (o.geometry && o.isMesh) o.geometry.dispose(); }); }
    raum = new T.Group(); felder = []; zimmerKlick.length = 0;
    const r = Sim.raum(ort), anbau = Sim.zimmerOrt(), bw = r.x1 - r.x0, bt = r.z1 - r.z0, mx = (r.x0 + r.x1) / 2, mz = (r.z0 + r.z1) / 2, h = [3.6, 4, 4.8, 5.6][ort];
    const wand = [0xe9dcc4, 0xf4f1ea, 0xdce6ee, 0xeef0f2][ort], streif = [F.heiss, F.tuerkis, F.blau, F.heiss][ort], bodenF = [0xb9b2a6, 0xc7a27a, 0xaab4bd, 0x9aa6b2][ort], look = Sim.stand().look, LF = (a, v) => look[a] && Sim.LOOK[a].f[look[a]] ? Sim.LOOK[a].f[look[a]][1] : v, hell = (f, m) => new T.Color(f).multiplyScalar(m).getHex();
    const t = [];
    const bf = LF('boden', bodenF), wa = LF('wand', wand), st = LF('streif', streif);
    t.push([box(bw + .4, .3, bt + .4), F.tinte, mx, -.17, mz], [box(bw, .1, bt), bf, mx, -.03, mz]);
    if (look.boden === 'dielen') for (let z = r.z0 + .5, i = 0; z < r.z1; z += .5, i++) { t.push([box(bw, .006, .025), hell(bf, .72), mx, .021, z]); for (let x = r.x0 + 1 + i % 3; x < r.x1; x += 3.2) t.push([box(.025, .006, .5), hell(bf, .72), x, .021, z - .25]); }
    if (look.boden === 'fliesen') { for (let z = r.z0 + 1; z < r.z1; z++) t.push([box(bw, .006, .04), hell(bf, .78), mx, .021, z]); for (let x = r.x0 + 1; x < r.x1; x++) t.push([box(.04, .006, bt), hell(bf, .78), x, .021, mz]); }
    if (look.boden === 'schach') for (let x = 0; x < bw; x++) for (let z = x % 2; z < bt; z += 2) { const b = Math.min(1, bw - x), q = Math.min(1, bt - z); t.push([box(b, .006, q), 0x59636f, r.x0 + x + b / 2, .021, r.z0 + z + q / 2]); }
    // Hohe Wände stehen nur hinten und ganz links. Zu den Anbauten hin bleibt die Wand niedrig, damit man hineinsieht.
    const hinten = (x0, x1, hh) => { const b = x1 - x0, x = (x0 + x1) / 2; t.push([box(b, hh, .2), wa, x, hh / 2, r.z0 - .1], [box(b, .35, .04), st, x, 1.1, r.z0 + .02], [box(b + .1, .14, .3), F.tinte, x, hh + .05, r.z0 - .1], ...muster(look.muster, b, hh, wa, LF('muster', wa)).map(([g, f, a, y]) => [g, f, x + a, y, r.z0 + .008])); };
    const seite = (x, z0, z1, hh) => { const b = z1 - z0, z = (z0 + z1) / 2; if (b < .1) return; t.push([box(.2, hh, b), wa, x - .1, hh / 2, z], [box(.04, .35, b), st, x + .02, 1.1, z], [box(.3, .14, b + .1), F.tinte, x - .1, hh + .05, z], ...muster(look.muster, b, hh, wa, LF('muster', wa)).map(([g, f, a, y]) => [g, f, x + .008, y, z - a, 0, Math.PI / 2])); };
    hinten(r.x0 - .2, r.x1, h); 
    const rest = r.z1 - r.zende; if (!anbau.length || rest > 3) seite(r.x0, r.zende, r.z1, h); else t.push([box(.16, .85, rest), wa, r.x0 - .08, .42, r.zende + rest / 2], [box(.24, .08, rest), F.tinte, r.x0 - .08, .88, r.zende + rest / 2]);
    if (anbau.length) {
      const AH = 2.9; hinten(r.links - .2, r.x0 - .2, AH); seite(r.links, r.z0, r.zende, AH);
      t.push([box(4.4, .3, r.zende - r.z0 + .4), F.tinte, r.x0 - 2.1, -.17, (r.z0 + r.zende) / 2], [box(4, .85, .14), wa, r.x0 - 2, .42, r.zende - .07], [box(4.1, .08, .22), F.tinte, r.x0 - 2, .88, r.zende - .07]);
      anbau.forEach((a, i) => {
        if (i) t.push([box(4, .85, .14), wa, a.x, .42, a.z - 2.1], [box(4.1, .08, .22), F.tinte, a.x, .88, a.z - 2.1]);
        for (const q of [-1, 1]) t.push([box(.16, .85, 1.45), wa, r.x0 - .08, .42, a.z + q * 1.375], [box(.24, .08, 1.45), F.tinte, r.x0 - .08, .88, a.z + q * 1.375]);
        const g = zimmerTeil(a.id, a.st); g.position.set(a.x, 0, a.z); raum.add(g);
        const k = new T.Mesh(box(3.9, 1.2, 4)); k.position.set(a.x, .6, a.z); k.visible = false; k.userData = { zimmer: a.id }; raum.add(k); zimmerKlick.push(k);
      });
    }
    // Gangmarkierung
    t.push([box(.07, .02, bt - 1), F.gelb, r.gang - .55, .03, mz]);
    // Regal mit Spulen
    const rb = Math.min(bw - 4.2, 2.6 + ort * 2.2), rx = r.x1 - rb / 2 - .7, rz = r.z0 + .32;
    for (const y of [1.55, 2.25, 2.95].slice(0, ort ? 3 : 2)) {
      t.push([box(rb, .06, .5), F.holz, rx, y, rz]);
      for (let i = 0, n = Math.floor(rb / .34); i < n; i++) if ((i * 7 + y * 100 | 0) % 6) t.push(...spule(SPULEN[(i + Math.round(y * 3)) % 8], rx - rb / 2 + .25 + i * .34, y + .28, rz));
    }
    // Fenster links
    const fn = Math.max(1, Math.round(bt / 4.5));
    for (let i = 0; i < fn; i++) {
      const z = r.z0 + bt * (i + .5) / fn, an = r.zende > r.z0 && (z < r.zende + .9 || r.z1 - r.zende < 3), x = an ? r.links : r.x0, y = an ? 2.05 : 2.35; if (an) continue;
      t.push([box(.06, 1.35, 1.7), F.tinte, x + .02, y, z], [box(.08, 1.15, 1.5), 0xa9dcf5, x + .03, y, z], [box(.1, 1.15, .07), F.tinte, x + .04, y, z], [box(.1, .07, 1.5), F.tinte, x + .04, y, z]);
    }
    // Lochwand mit Werkzeug
    const lx = r.x0 + 1.4;
    t.push([box(1.9, 1.3, .05), F.blau, lx, 2.2, r.z0 + .04], [box(.08, .7, .06), F.holz, lx - .6, 2.1, r.z0 + .1], [box(.3, .14, .1), F.grau, lx - .6, 2.5, r.z0 + .1], [box(.07, .8, .05), F.heiss, lx - .1, 2.2, r.z0 + .1], [ring(.16, .05), F.gelb, lx + .45, 2.4, r.z0 + .1], [box(.4, .1, .06), F.weiss, lx + .45, 1.85, r.z0 + .1, 0, 0, .5]);
    // Versandtisch
    const dx = r.dock.x + 1.35, dz = r.dock.z;
    t.push([box(1.1, .1, 2.2), F.holz, dx, .85, dz - .3], [box(.95, .8, .1), F.tinte, dx, .42, dz - 1.2], [box(.95, .8, .1), F.tinte, dx, .42, dz + .6], [box(.5, .4, .5), 0xd9aa74, dx, 1.1, dz - .9], [box(.1, .41, .51), F.gelb, dx, 1.1, dz - .9], ...(Sim.stand().packm ? [] : [[box(.4, .3, .4), 0xd9aa74, dx + .1, 1.05, dz - .2, 0, .3], [box(.3, .22, .35), F.weiss, dx - .1, 1, dz + .4]]));
    for (let i = 0; i < 2 + ort * 2; i++) { const y = i % 3, q = Math.floor(i / 3); t.push([box(.6, .5, .6), y % 2 ? 0xc4915a : 0xd9aa74, dx + .05, .27 + y * .51, dz - 2.1 - q * .75, 0, (i * .37) % .3], [box(.12, .51, .61), F.gelb, dx + .05, .27 + y * .51, dz - 2.1 - q * .75, 0, (i * .37) % .3]); }
    if (ort === 0) { // Fahrrad an der Wand
      const z = r.z1 - 1.1, x = r.x0 + .35;
      t.push([ring(.38, .035), F.tinte, x, .42, z - .55, 0, Math.PI / 2], [ring(.38, .035), F.tinte, x, .42, z + .55, 0, Math.PI / 2], [box(.05, .05, .75), F.rot, x, .85, z], [box(.05, .6, .05), F.rot, x, .62, z - .3, .5], [box(.05, .6, .05), F.rot, x, .62, z + .42, -.35], [box(.12, .06, .25), F.tinte, x, 1, z + .3], [box(.4, .05, .05), F.tinte, x, 1.05, z - .4]);
    }
    if (ort >= 2) for (let i = 0; i <= ort; i++) t.push([box(.28, h, .28), F.gelb, r.x0 + .4 + i * (bw - .8) / ort, h / 2, r.z0 + .3]);
    raum.add(netz(form(t)));

    // Stellplätze
    const feld = form([[box(1.9, .03, .09), F.weiss, 0, .035, -.9], [box(1.9, .03, .09), F.weiss, 0, .035, .9], [box(.09, .03, 1.89), F.weiss, -.9, .035, 0], [box(.09, .03, 1.89), F.weiss, .9, .035, 0]]);
    const plus = form([[box(.5, .04, .13), F.weiss, 0, .04, 0], [box(.13, .04, .5), F.weiss, 0, .04, 0]]);
    const o = Sim.ORTE[ort];
    for (let i = 0; i < o.sp * o.re; i++) {
      const p = Sim.platzPos(i, ort), g = new T.Group(); g.position.set(p.x, 0, p.z);
      const m = netz(plus, matte, false), k = new T.Mesh(box(2.1, .12, 2.2)); k.visible = false; k.userData.platz = i;
      g.add(netz(feld, matte, false), m, k); g.userData = { plus: m, klick: k }; raum.add(g); felder.push(g);
    }
    sz.add(raum);

    // Goldene Druckplatte als Untergrund
    if (platte) sz.remove(platte);
    platte = new T.Group();
    const la = r.x0 - r.links, rand = 3.4, gw = bw + la + rand * 2 + 1.5, gt = bt + rand * 2, gx = mx + .75 - la / 2, pt = [[box(gw, .35, gt), F.gold, gx, -.5, mz], [box(gw + .5, .3, gt + .5), F.tinte, gx, -.82, mz]];
    for (let x = -gw / 2 + 1; x < gw / 2; x += 1) pt.push([box(.025, .012, gt - .4), F.goldD, gx + x, -.322, mz]);
    for (let z = -gt / 2 + 1; z < gt / 2; z += 1) pt.push([box(gw - .4, .012, .025), F.goldD, gx, -.322, mz + z]);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) pt.push([zyl(.28, .1), F.hell, gx + a * (gw / 2 - .6), -.29, mz + b * (gt / 2 - .6)], [box(.34, .06, .07), F.tinte, gx + a * (gw / 2 - .6), -.25, mz + b * (gt / 2 - .6)]);
    platte.add(netz(form(pt))); sz.add(platte);

    W.mitte = new T.Vector3(mx + .3 - la / 2, .6, mz); W.radius = Math.hypot(bw + la, bt) / 2; W.hoehe = h; W.r = r; W.gross = { gw, gt, gx, mz };
    const s = W.radius + 5; Object.assign(sonne.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 90 }); sonne.shadow.camera.updateProjectionMatrix();
    sonne.target.position.copy(W.mitte); sonne.position.copy(W.mitte).add(new T.Vector3(14, 26, 12)); sz.add(sonne.target);
    lampe.position.set(mx, h + 1.5, mz); lampe.distance = W.radius * 4;
  }
  // ---- Regal für fertige Teile an der offenen Seite, gut zu sehen. Je Produkt ein Musterteil, die Menge zeigen Kartons.
  let regal = null, regalSig = '', regalUhr = 0, regalKlick = null;
  function baueRegal(s) {
    const r = Sim.raum(s.ort), je = Sim.REGALBREIT[s.ort], W1 = .62, L = je * W1 + .1, H = [1.2, .68, .16], max = Sim.fertigMax(), fach = je * 3, plaetze = [];
    const arten = {}; for (const k in s.fertig) { const [p, m, , x, f] = k.split(':'), b = p + f, a = arten[b] || (arten[b] = { p, n: 0, f: ton(f, m, (x || '').includes('b')) }); a.n += s.fertig[k]; }
    for (const a of Object.values(arten).sort((a, b) => b.n - a.n)) { const p = a.p, n = Math.max(1, Math.round(a.n / max * fach)); for (let i = 0; i < n && plaetze.length < fach; i++) plaetze.push([p, a.f, i === 0 && plaetze.filter(x => x[2]).length < 8]); }
    const sig = s.ort + '|' + plaetze.join(); if (sig === regalSig) return; regalSig = sig;
    if (regal) { sz.remove(regal); regal.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
    regal = new T.Group(); regal.position.set(r.x1 + .62, -.32, r.z0 + .5 + L / 2); regal.rotation.y = Math.PI / 2;
    const t = [[box(L, 1.75, .05), F.weiss, 0, .87, -.27], ...H.map(y => [box(L, .06, .56), F.holz, 0, y, 0])];
    for (const x of [-L / 2, 0, L / 2]) for (const q of [-.25, .25]) t.push([box(.08, 1.8, .08), F.blau, x, .9, q]);
    const pos = [], nor = [], col = [], c = new T.Color();
    plaetze.forEach(([p, f, muster], i) => {
      const g = inFarbe(p, f), x = (i % je - (je - 1) / 2) * W1, y = H[Math.floor(i / je)] + .03, P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.color.array;
      if (!muster) { const k = ((i * 7) % 5 - 2) * .03; c.setRGB(C[0], C[1], C[2]); t.push([box(.46, .34, .42), i % 2 ? 0xd9aa74 : 0xcb9a63, x, y + .17, 0, 0, k], [box(.13, .345, .425), c.getHex(), x, y + .17, 0, 0, k]); return; }
      if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox, m = Math.min(.42 / (b.max.y - b.min.y), .48 / (b.max.z - b.min.z), .5 / (b.max.x - b.min.x));
      for (let k = 0; k < P.length; k += 3) { pos.push((P[k] - (b.min.x + b.max.x) / 2) * m + x, (P[k + 1] - b.min.y) * m + y, (P[k + 2] - (b.min.z + b.max.z) / 2) * m); nor.push(N[k], N[k + 1], N[k + 2]); col.push(C[k], C[k + 1], C[k + 2]); }
    });
    regal.add(netz(form(t)));
    if (pos.length) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); regal.add(netz(g, matte, false)); }
    W.regalDreiecke = pos.length / 9;
    regalKlick = new T.Mesh(box(L, 1.8, .7)); regalKlick.position.y = .9; regalKlick.visible = false; regalKlick.userData = { regal: 1 }; regal.add(regalKlick);
    sz.add(regal);
  }
  // ---- Einrichtung
  const blatt = (a, h, l) => [new T.SphereGeometry(.16, 10, 8).scale(.5, .12, l), h > .9 ? 0x3f9d57 : 0x2f7d46, Math.cos(a) * .22, h, Math.sin(a) * .22, -.6 * Math.sin(a), -a + Math.PI / 2, .6 * Math.cos(a)];
  const DEKO = {
    pflanze: () => [[dreh([[0, 0], [.2, 0], [.28, .4], [.24, .4], [0, .36]]), F.weiss], [zyl(.03, .7, 8), 0x5d7a3a, 0, .65], ...Array.from({ length: 11 }, (_, i) => blatt(i * 2.4, .6 + i * .07, 1.7))],
    kaffee: () => [[kasten(.8, .75, .6), F.holz, 0, .38], [kasten(.5, .55, .42), F.rot, -.05, 1.05], [box(.34, .2, .1), F.tinte, -.05, .95, .18], [zyl(.02, .1, 8), F.hell, -.05, 1.0, .2], [zyl(.06, .1, 14), F.weiss, -.05, .82, .24], [zyl(.12, .16, 16, .16), 0xcfe6f2, -.05, 1.4], [box(.1, .03, .02), F.gelb, .05, 1.2, .215], [zyl(.06, .1, 14), F.weiss, .3, .81, .1]],
    radio: () => [[kasten(.95, .7, .5), F.holz, 0, .35], [kasten(.8, .42, .26), F.tuerkis, 0, .92], [zyl(.13, .04), F.tinte, -.22, .9, .13, Math.PI / 2], [zyl(.13, .04), F.tinte, .22, .9, .13, Math.PI / 2], [box(.2, .08, .02), F.gelb, 0, 1.04, .135], [box(.02, .5, .02), F.hell, .34, 1.3, -.05, 0, 0, -.4], [box(.5, .04, .04), F.weiss, 0, 1.18, 0]],
    poster: () => [[box(1, 1.4, .04), F.tinte], [box(.9, 1.3, .05), F.gelb], [zyl(.13, .5, 16), F.weiss, 0, .05, .06], [new T.ConeGeometry(.13, .24, 16), F.rot, 0, .42, .06], [new T.ConeGeometry(.1, .25, 12), F.heiss, 0, -.32, .06, Math.PI], [box(.4, .1, .03), F.tinte, 0, -.1, .06], [box(.7, .07, .03), F.tinte, 0, -.54, .02]],
    katze: () => [[new T.SphereGeometry(.17, 14, 10).scale(1, .85, 1.4), F.heiss, 0, .14], [kugel(.12), F.heiss, 0, .32, .18], [new T.ConeGeometry(.045, .1, 6), F.heiss, -.07, .44, .18], [new T.ConeGeometry(.045, .1, 6), F.heiss, .07, .44, .18], [kugel(.05), F.weiss, 0, .29, .28], [kugel(.018), F.tinte, -.045, .35, .29], [kugel(.018), F.tinte, .045, .35, .29], [box(.3, .02, .05), F.weiss, 0, .28, 0]],
    automat: () => [[kasten(.75, 1.7, .6), F.lila, 0, .85, -.05], [box(.62, .5, .02), F.tinte, 0, 1.25, .26], [kasten(.75, .1, .35, .02), F.tinte, 0, .88, .3, .25], [zyl(.02, .14, 8), F.hell, -.2, .98, .32], [kugel(.045), F.rot, -.2, 1.06, .32], [zyl(.035, .03), F.gelb, .05, .95, .34], [zyl(.035, .03), F.tuerkis, .18, .95, .34], [box(.2, .12, .02), F.gelb, 0, .4, .26]],
    aquarium: () => [[kasten(1.2, .65, .5), F.tinte, 0, .33], [box(1.12, .06, .46), F.gelb, 0, .7], [box(1.16, .06, .5), F.tinte, 0, 1.33], ...[[-.3, .95, F.heiss], [.1, 1.12, F.gelb], [.35, .88, F.rosa]].flatMap(([x, y, f]) => [[new T.SphereGeometry(.07, 10, 8).scale(1.5, 1, .5), f, x, y], [new T.ConeGeometry(.05, .08, 6), f, x - .13, y, 0, 0, 0, -Math.PI / 2]]), [new T.ConeGeometry(.05, .4, 6), 0x3f9d57, -.45, .9, .08], [new T.ConeGeometry(.05, .3, 6), 0x3f9d57, .5, .86, -.08]],
    kicker: () => [[kasten(1.3, .26, .75), F.holz, 0, .75], [box(1.15, .02, .6), 0x3f9d57, 0, .885], [box(.02, .03, .6), F.weiss, 0, .89], ...[[-.55, -.3], [.55, -.3], [-.55, .3], [.55, .3]].map(([x, z]) => [box(.09, .65, .09), F.tinte, x, .32, z]), ...[-.4, -.13, .13, .4].flatMap((x, i) => [[zyl(.015, 1.05, 8), F.hell, x, .97, 0, Math.PI / 2], ...[-.15, .15].map(z => [box(.05, .15, .06), i % 2 ? F.rot : F.blau, x, .96, z])])],
    vitrine: () => [[kasten(1, .3, .45), F.holz, 0, .15], [box(1, 1.5, .04), F.holz, 0, 1, -.2], [box(1, .05, .45), F.holz, 0, 1.75], ...[.32, .8, 1.28].flatMap((y, i) => [[box(.95, .03, .4), F.hell, 0, y], ...[-.28, 0, .28].map(x => [dreh([[0, 0], [.07, 0], [.02, .05], [.02, .12], [.08, .18], [.09, .3], [0, .3]], 12), i % 2 ? F.hell : F.gold, x, y + .02, 0])])],
    statue: () => [[kasten(1.1, .35, 1.1), F.tinte, 0, .17], [kasten(.85, .3, .85), F.weiss, 0, .5], [dreh([[0, 0], [.07, 0], [.32, .45], [.32, .7], [.4, .7], [.4, 1.1], [.28, 1.15], [.28, 1.5], [0, 1.5]], 6), F.gold, 0, .7], [box(.4, .1, .02), F.gold, 0, .5, .43]],
    globus: () => [[zyl(.55, .3, 24, .4), F.tinte, 0, .15], [zyl(.38, .05, 24), 0x7fe9ff, 0, .32]],
  };
  Object.assign(DEKO, {
    teppich: () => [[zyl(.95, .02, 36), F.lila, 0, .01], [zyl(.78, .022, 36), F.gelb, 0, .012], [zyl(.6, .024, 36), F.heiss, 0, .014], [zyl(.38, .026, 36), 0xf4ead8, 0, .016]],
    uhr: () => [[zyl(.42, .08, 32), F.tinte, 0, 0, 0, Math.PI / 2], [zyl(.36, .09, 32), F.weiss, 0, 0, .005, Math.PI / 2], [box(.04, .2, .02), F.tinte, -.05, .07, .06, 0, 0, .7], [box(.03, .28, .02), F.tinte, .08, .1, .06, 0, 0, -.7], [zyl(.03, .03, 12), F.heiss, 0, 0, .06, Math.PI / 2], ...[0, 1, 2, 3].map(i => [box(.03, .07, .02), F.tinte, Math.sin(i * Math.PI / 2) * .3, Math.cos(i * Math.PI / 2) * .3, .052, 0, 0, i * Math.PI / 2])],
    stehlampe: () => [[zyl(.22, .05, 24), F.tinte, 0, .03], [zyl(.025, 1.5, 10), F.tinte, 0, .78]],
    sofa: () => sofa(0, 0, 0, F.tuerkis),
    buecher: () => [[box(1.1, 1.8, .05), F.holz, 0, .9, -.17], ...[-.53, .53].map(x => [box(.05, 1.8, .38), F.holz, x, .9]), ...[.04, .5, .96, 1.42, 1.8].map(y => [box(1.1, .05, .38), F.holz, 0, y]), ...[.06, .52, .98].flatMap((y, j) => Array.from({ length: 8 }, (_, i) => (i + j) % 7 === 6 ? [kugel(.08), F.gelb, -.42 + i * .12, y + .1] : [box(.09, .28 + (i * 5 + j) % 4 * .03, .26), SPULEN[(i * 3 + j) % 8], -.42 + i * .12, y + .17 + (i * 5 + j) % 4 * .015])), ...spule(F.rosa, -.2, 1.68, 0), ...spule(F.tuerkis, .2, 1.68, 0)],
    lichter: () => Array.from({ length: 12 }, (_, i) => { const x = -2 + i / 3 + 1 / 6, y = -.35 * Math.cos(x / 4 * Math.PI), d = .35 * Math.PI / 4 * Math.sin(x / 4 * Math.PI); return [box(.36, .015, .015), F.tinte, x, y, 0, 0, 0, Math.atan(d)]; }),
    briefkasten: () => [[box(.09, .9, .09), F.holz, 0, .45], [kasten(.36, .3, .5), F.gelb, 0, 1.02], [box(.24, .03, .02), F.tinte, 0, 1.08, .255], [box(.03, .22, .05), F.rot, .2, 1.18, -.1]],
    beet: () => [[box(1.8, .26, .7), F.holz, 0, .13], [box(1.68, .06, .58), 0x5b3d28, 0, .26], ...Array.from({ length: 12 }, (_, i) => { const x = -.72 + i % 6 * .29, z = i < 6 ? -.14 : .15, h = .28 + i * 7 % 5 * .04; return [[zyl(.015, h, 6), 0x3f9d57, x, .28 + h / 2, z], [new T.SphereGeometry(.085, 10, 6).scale(1, .6, 1), [F.rosa, F.gelb, F.weiss, F.heiss, F.lila][i % 5], x, .3 + h, z], [kugel(.03), F.gelb, x, .34 + h, z], [new T.SphereGeometry(.1, 8, 6).scale(1.3, .5, 1), 0x2f7d46, x + .05, .32, z]]; }).flat()],
    bank: () => [...[.16, 0, -.16].map(z => [box(1.5, .05, .13), F.holz, 0, .46, z]), ...[.68, .84].map(y => [box(1.5, .12, .04), F.holz, 0, y, -.27]), ...[-.6, .6].flatMap(x => [[box(.07, .46, .42), F.tinte, x, .23], [box(.07, .5, .06), F.tinte, x, .68, -.24]])],
    laterne: () => [[zyl(.16, .14, 16, .1), F.tinte, 0, .07], [zyl(.045, 2, 12), F.tinte, 0, 1.05], [box(.32, .05, .32), F.tinte, 0, 2.08], [new T.ConeGeometry(.28, .22, 4).rotateY(.785), F.tinte, 0, 2.58]],
    baum: () => [[zyl(.15, 1.1, 10, .1), 0x7a5536, 0, .55], [kugel(.62), 0x3f9d57, 0, 1.6], [kugel(.45), 0x4caf66, .42, 1.35, .2], [kugel(.42), 0x358a4c, -.42, 1.4, .1], [kugel(.4), 0x4caf66, .05, 2.05, -.05], ...[[.5, 1.5, .55], [-.15, 1.35, .6], [-.55, 1.6, .45], [.15, 1.85, .55], [.75, 1.25, .45], [-.3, 1.95, .35]].map(([x, y, z]) => [kugel(.085), F.rot, x, y, z])],
    schirm: () => [[zyl(.5, .05, 28), F.weiss, 0, .7], [zyl(.03, 2.1, 10), F.holz, 0, 1.05], [zyl(.25, .06, 20), F.tinte, 0, .03], ...Array.from({ length: 8 }, (_, i) => [new T.ConeGeometry(1.05, .42, 2, 1, true, i * Math.PI / 4, Math.PI / 4), i % 2 ? F.weiss : F.heiss, 0, 2.05]), ...[-1, 1].flatMap(a => [[zyl(.2, .06, 20), F.tuerkis, a * .75, .44, .15], [zyl(.04, .42, 10), F.tinte, a * .75, .22, .15]]), [zyl(.05, .14, 12), F.gelb, .2, .79, .15]],
    brunnen: () => [[dreh([[0, 0], [.85, 0], [.9, .42], [.76, .42], [.74, .12], [0, .12]], 32), 0xcfd3d6, 0, 0], [zyl(.12, .8, 16, .09), 0xcfd3d6, 0, .5], [dreh([[0, 0], [.1, 0], [.42, .2], [.38, .22], [0, .12]], 28), 0xcfd3d6, 0, .85], [zyl(.05, .3, 12), 0xcfd3d6, 0, 1.1], [kugel(.09), F.gold, 0, 1.3]],
  });
  const NEON = { lichter: Array.from({ length: 12 }, (_, i) => { const x = -2 + i / 3 + 1 / 6; return [kugel(.055), [0xffe28a, 0xff9a5c, 0xffe28a, 0x8fe3ff][i % 4], x, -.35 * Math.cos(x / 4 * Math.PI) - .07, .02]; }), stehlampe: [[zyl(.3, .36, 24, .18), 0xffe2a0, 0, 1.62]], laterne: [[box(.22, .36, .22), 0xffe2a0, 0, 2.28]], brunnen: [[zyl(.74, .02, 28), 0x7fd3f0, 0, .33], [zyl(.36, .02, 24), 0x9fe2f7, 0, 1.03]], neon: [[...zeichen3(-.62)], [...zeichenD(.45)]].flat(), automat: [[box(.56, .44, .02), 0x3fd0ff, 0, 1.25, .275], [box(.1, .1, .02), F.gelb, -.1, 1.2, .285], [box(.08, .08, .02), F.rosa, .12, 1.34, .285], [box(.66, .16, .03), F.rosa, 0, 1.6, .265]] };
  function zeichen3(x) { return [[new T.TorusGeometry(.32, .07, 8, 20, 4.2), 0xff6ad0, x, 1.02, 0, 0, 0, -2.1 + .5], [new T.TorusGeometry(.36, .07, 8, 20, 4.2), 0xff6ad0, x, .36, 0, 0, 0, -2.1 - .5]]; }
  function zeichenD(x) { return [[zyl(.07, 1.35, 10), 0x6af3ff, x - .35, .69], [new T.TorusGeometry(.67, .07, 8, 24, Math.PI), 0x6af3ff, x - .35, .69, 0, 0, 0, -Math.PI / 2]]; }
  const dekoKlick = [];
  let deko = null, dekoKey = '', kugelnetz = null, schwanz = null;
  function dekoTeil(id) {
    const g = new T.Group(); if (DEKO[id] === undefined && !NEON[id]) return g; if (DEKO[id]) g.add(netz(form(DEKO[id]()))); if (NEON[id]) g.add(netz(form(NEON[id]), leucht, false));
    if (id === 'aquarium') { const w = new T.Mesh(box(1.14, .56, .46), wasser); w.position.y = 1.01; g.add(w); }
    if (id === 'katze') { schwanz = netz(form([[zyl(.03, .34, 8), F.heiss, 0, .15]])); schwanz.position.set(0, .12, -.22); g.add(schwanz); }
    if (id === 'globus') { const m = new T.Mesh(new T.IcosahedronGeometry(.75, 2), new T.MeshBasicMaterial({ color: 0x7fe9ff, wireframe: true, transparent: true, opacity: .75 })); m.position.y = 1.35; g.add(m); kugelnetz = m; const k = new T.Mesh(kugel(.6), new T.MeshBasicMaterial({ color: 0x1f6fb5, transparent: true, opacity: .55 })); k.position.y = 1.35; g.add(k); }
    return g;
  }
  const wasser = new T.MeshStandardMaterial({ color: 0x4fc3e8, transparent: true, opacity: .4, roughness: .1, depthWrite: false });
  function stelleDeko(s) {
    if (deko) { sz.remove(deko); deko.traverse(o => { if (o.isMesh && !Object.values(figurForm).includes(o.geometry)) o.geometry.dispose(); }); }
    deko = new T.Group(); kugelnetz = schwanz = null; dekoKlick.length = 0; const r = W.r, mx = (r.x0 + r.x1) / 2, mz = (r.z0 + r.z1) / 2;
    const ort = {
      kaffee: [r.x1 - .8, 0, r.z0 + .62], radio: [r.x1 - 2.1, 0, r.z0 + .6], aquarium: [r.x1 - 3.5, 0, r.z0 + .6], kicker: [r.x1 - 5.1, 0, r.z0 + .62],
      pflanze: [r.x1 - .55, 0, r.z0 + 1.75], automat: [r.x1 - .6, 0, r.z0 + 2.75, .35], vitrine: [r.x1 - .5, 0, r.z0 + 3.9, .35],
      poster: [r.x0 + 3.2, 2.35, r.z0 + .05], neon: [(r.x0 + r.x1) / 2, W.hoehe + .15, r.z0 - .1], katze: [r.dock.x + 1.35, 1.31, r.dock.z - .9, .9],
      teppich: [r.x1 - 2, .02, r.z0 + 2.4], uhr: [r.x0 + 4.35, 2.75, r.z0 + .06], lichter: [mx, W.hoehe - .22, r.z0 + .12], stehlampe: [r.x0 + .45, .02, r.z0 + .5], sofa: [r.x0 + .55, .02, r.zende > r.z0 ? r.zende + 1.2 : r.z0 + 2.5, Math.PI / 2], buecher: [r.x0 + .32, .02, r.zende > r.z0 ? r.zende + 2.75 : r.z0 + 4.2, Math.PI / 2],
      baum: [r.x0 - 1.8, -.32, r.z1 + 1.5], brunnen: [r.x0 + .2, -.32, r.z1 + 2.1], beet: [r.x0 + 3.3, -.32, r.z1 + 2.8], bank: [r.x0 + 6.7, -.32, r.z1 + 1.1], laterne: [r.x0 + 7.9, -.32, r.z1 + 1], schirm: [r.x0 + 9.8, -.32, r.z1 + 2.3], briefkasten: [r.x1 + .5, -.32, r.z1 + .8, .5],
      statue: [r.x0 + 2, -.32, r.z1 + 1.7], globus: [r.x0 + 4.6, -.32, r.z1 + 1.7],
    };
    if (Sim.stufe('strasse') || (r.zende > r.z0 && r.z1 - r.zende < 3.2)) { ort.sofa = [r.x1 - .55, .02, r.z0 + 5.5, -Math.PI / 2]; ort.buecher = [r.x1 - .32, .02, r.z0 + 7.1, -Math.PI / 2]; }   // links laufen dann Leute oder dort sind die Räume
    for (const id in s.deko) if (ort[id]) {
      const g = dekoTeil(id), eigen = s.dekoOrt[id]; let [x, y, z, d = 0] = ort[id]; if (eigen) { [x, z, d] = eigen; y = x < r.x1 && x > r.links && z > r.z0 && z < (x > r.x0 ? r.z1 : r.zende) ? .02 : -.32; }
      if (id === 'lichter') { const n = Math.floor((r.x1 - r.x0) / 4), c = g.children.slice(); c.forEach(m => { m.position.x = -(n - 1) * 2; for (let i = 1; i < n; i++) { const q = m.clone(); q.position.x = (i - (n - 1) / 2) * 4; g.add(q); } }); }
      g.position.set(x, y, z); g.rotation.y = d; g.userData.deko = id; deko.add(g);
      if (Sim.dekoFrei(id)) { const k = new T.Mesh(box(id === 'katze' ? .7 : 1.2, id === 'katze' ? .7 : 1.8, 1)); k.position.y = id === 'katze' ? .3 : .9; k.visible = false; k.userData.deko = id; g.add(k); dekoKlick.push(k); }
    }
    Object.keys(s.figuren).forEach((id, i) => { if (!FIGUR[id]) return; const m = netz(dieFigur(id)), n = Math.min(1.1, (r.z1 - r.z0 - 1) / 12); const fz = r.z1 - .5 - i * n, an = r.zende > r.z0 && (fz < r.zende + .2 || r.z1 - r.zende < 3); m.position.set(an ? r.links - .1 : r.x0 - .1, (an ? 2.9 : W.hoehe) + .12, fz); m.rotation.y = .8; m.scale.setScalar(Math.min(1.7, 1.15 + s.ort * .18)); deko.add(m); });
    sz.add(deko);
  }
  // ---- Kunden: jedes offene Angebot steht als Person vor der Werkstatt
  const kunden = new Map(), stern = form([[kasten(.16, .16, .1, .02), F.gold, 0, 0, 0, 0, 0, .785], [kasten(.16, .16, .1, .02), F.gold]]);
  function bewegeKunden(s, dt, zeit) {
    const r = W.r, da = new Set();
    s.angebote.forEach((a, i) => {
      let k = kunden.get(a.id); da.add(a.id);
      if (!k) {
        k = baueMensch({ art: 'kunde', id: a.id }); k.z = r.z1 + 3;
        k.wunsch = netz(inFarbe(a.p, ton(a.f, a.m))); k.wunsch.position.y = 1.62; k.g.add(k.wunsch);
        const ko = a.wunsch && a.wunsch.g && Umwelt.kostuem(a.wunsch.g); if (ko) { k.g.add(ko); k.wunsch.position.y = 2; }
        if (a.gross || a.wunsch) { const m = netz(stern); m.position.set(.32, 2.2, 0); k.g.add(m); }
        k.klick = new T.Mesh(box(1, 2.4, 1)); k.klick.position.y = 1.2; k.klick.visible = false; k.klick.userData.kunde = a.id; k.g.add(k.klick); kunden.set(a.id, k);
      }
      k.ziel = r.dock.z - .1 - i * 1.05;
    });
    for (const [id, k] of kunden) {
      if (!da.has(id)) k.ziel = r.z1 + 3.2;
      const d = k.ziel - k.z, geht = Math.abs(d) > .05; if (geht) k.z += Math.sign(d) * Math.min(Math.abs(d), dt * 1.5);
      if (!da.has(id) && k.z > r.z1 + 2.9) { sz.remove(k.g); kunden.delete(id); continue; }
      k.wunsch.visible = da.has(id); k.wunsch.rotation.y = zeit * 1.3;
      k.g.position.set(r.x1 + 1.75, -.32 + (geht ? Math.abs(Math.sin(uhr * 10)) * .04 : 0), k.z); k.g.rotation.y = geht ? (d > 0 ? 0 : Math.PI) : .55;
      const b = geht ? Math.sin(uhr * 10 + id) * .7 : 0; k.l.rotation.x = b; k.r.rotation.x = -b;
    }
  }
  W.leereKunden = () => { for (const k of kunden.values()) sz.remove(k.g); kunden.clear(); for (const p of hof) { sz.remove(p.m); if (p.k) sz.remove(p.k.g); } hof.length = 0; if (post) { sz.remove(post.g); post = null; } };

  // ---- Abholung: fertige Aufträge warten als Paket am Versand. Kunden holen ihres selbst, den Rest lädt das Postauto ein. Nur zum Ansehen, bezahlt ist schon.
  const hof = [], HOF = 7, karton = form([[kasten(.46, .36, .42), 0xd9aa74, 0, .18], [box(.1, .365, .425), F.gelb, 0, .18]]); let post = null, postPause = 4, lose = 0;
  const hofPlatz = i => [W.r.x1 + 2.75, -.32, W.r.dock.z - .9 - i * .56];
  // wer: Nummer der Person, die abholt. Ohne wer kommt die Post
  W.abholung = (wer, gast) => {
    if (!W.r || document.hidden || hof.length >= HOF) return;
    const frei = [...Array(HOF).keys()].find(i => !hof.some(p => p.platz === i)), m = netz(karton); m.position.set(...hofPlatz(frei)); sz.add(m); hof.push({ m, wer, gast, platz: frei, t: 0, art: 'wartet' });
  };
  // Der normale Verkauf geht auch mit der Post: etwa jedes zehnte Teil macht einen Karton voll
  W.versand = n => { lose = Math.min(20, lose + n); if (lose >= 10 && hof.filter(p => p.wer == null).length < 4) { lose -= 10; W.abholung(); } };
  W.freu = () => Umwelt.freu();
  W.hof = () => ({ kunden: hof.filter(p => p.wer != null).length, post: hof.filter(p => p.wer == null).length, wagen: post && post.art });
  function bewegeHof(dt) {
    const r = W.r, schritt = (k, zx, zz) => { const dx = zx - k.x, dz = zz - k.z, d = Math.hypot(dx, dz), v = Math.min(d, dt * 1.5); if (d < .04) return true; k.x += dx / d * v; k.z += dz / d * v; k.g.position.set(k.x, -.32 + Math.abs(Math.sin(uhr * 10)) * .04, k.z); k.g.rotation.y = Math.atan2(dx, dz); k.l.rotation.x = Math.sin(uhr * 10) * .7; k.r.rotation.x = -k.l.rotation.x; return false; };
    for (const p of [...hof]) {
      p.t += dt; p.m.scale.setScalar(p.art === 'wartet' ? Math.min(1, .2 + p.t * 3) : 1);
      if (p.wer == null) continue;
      const x = r.x1 + 2.25, [px, , pz] = hofPlatz(p.platz);
      if (p.art === 'wartet' && p.t > 1.5) { p.k = baueMensch({ art: 'kunde', id: p.wer }); const ko = p.gast && Umwelt.kostuem(p.gast); if (ko) p.k.g.add(ko); Object.assign(p.k, { x, z: r.z1 + 3 }); p.art = 'her'; }
      if (p.art === 'her' && schritt(p.k, x, pz)) p.art = 'hin';
      if (p.art === 'hin' && schritt(p.k, px - .42, pz)) { p.art = 'nimmt'; p.t = 0; sz.remove(p.m); p.m.position.set(0, .78, .38); p.k.g.add(p.m); p.k.l.rotation.x = p.k.r.rotation.x = 0; }
      if (p.art === 'nimmt') { p.k.g.position.y = -.32 + Math.abs(Math.sin(p.t * 7)) * .16; p.k.g.rotation.y = .7; if (p.t > .95) p.art = 'raus'; }   // ein kleiner Freudenhüpfer
      if (p.art === 'raus' && schritt(p.k, x, pz)) p.art = 'weg';
      if (p.art === 'weg' && schritt(p.k, x, r.z1 + 3)) { sz.remove(p.k.g); hof.splice(hof.indexOf(p), 1); }
    }
    const wartend = hof.filter(p => p.wer == null && p.art === 'wartet'); postPause -= dt;
    if (!post && wartend.length && postPause <= 0) { post = { g: lieferwagen(), z: r.z1 + 2.2, v: 0, art: 'her', t: 0 }; post.g.rotation.y = Math.PI; sz.add(post.g); }
    if (!post) return;
    const halt = r.dock.z - 2.5, ende = r.z0 - 2.2, w = post; w.t += dt;
    if (w.art === 'her') { w.z -= dt * Math.min(2.6, .35 + (w.z - halt) * 1.3); if (w.z <= halt + .03) { w.z = halt; w.art = 'laedt'; w.t = 0; } }
    else if (w.art === 'laedt') {
      if (w.t > .45) { w.t = 0; const p = wartend[0]; if (p) { p.art = 'flug'; p.t = 0; p.von = p.m.position.clone(); } else if (!hof.some(p => p.art === 'flug')) w.art = 'weg'; }
    } else { w.v = Math.min(3.4, w.v + dt * 1.6); w.z -= dt * w.v; if (w.z <= ende) { sz.remove(w.g); post = null; postPause = 24; return; } }
    for (const p of hof.filter(p => p.art === 'flug')) { const q = Math.min(1, p.t / .7); p.m.position.set(p.von.x + (r.x1 + 3.95 - p.von.x) * q, p.von.y + (.55 - p.von.y) * q + Math.sin(q * Math.PI) * .7, p.von.z + (halt + .5 - p.von.z) * q); p.m.scale.setScalar(1 - q * .35); if (q >= 1) { sz.remove(p.m); hof.splice(hof.indexOf(p), 1); } }
    w.g.scale.setScalar(Math.max(.01, Math.min(1, (r.z1 + 2.5 - w.z) * 1.3, (w.z - ende + .1) * 1.3)));
    w.g.position.set(r.x1 + 3.95, -.02 + (w.art === 'laedt' ? 0 : Math.abs(Math.sin(w.z * 5)) * .025), w.z);
  }
  let wimpel = null, wimpelR = null;
  function zeigeMesse(an) {
    if (wimpelR !== W.r) { if (wimpel) { sz.remove(wimpel); wimpel.geometry.dispose(); } wimpel = null; }
    if (an && !wimpel) {
      const t = [], r = W.r, y = W.hoehe - .15;
      for (const [von, bis, quer] of [[r.x0, r.x1, 0], [r.zende, r.z1, 1]]) for (let v = von + .4, i = 0; v < bis - .2; v += .55, i++) { const h = y - .35 * Math.sin((v - von) / (bis - von) * Math.PI * 3) ** 2; t.push(quer ? [kegel(.2, .42, 3).scale(.2, 1, 1), SPULEN[i % 8], r.x0 + .12, h, v, Math.PI] : [kegel(.2, .42, 3).scale(1, 1, .2), SPULEN[i % 8], v, h, r.z0 + .14, Math.PI]); }
      wimpel = netz(form(t)); wimpelR = W.r; sz.add(wimpel);
    }
    if (wimpel) wimpel.visible = an;
  }

  // ---- Lieferdrohne und Konfetti
  let drohne = null, konf = null;
  function baueDrohne() {
    const g = new T.Group(); g.add(netz(form([[kasten(.6, .2, .45), F.weiss, 0, .1], [box(.3, .08, .02), F.heiss, 0, .1, .24], ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([a, b]) => [[box(.6, .05, .08), F.tinte, a * .35, .14, b * .3, 0, -a * b * .7], [zyl(.05, .14, 10), F.tinte, a * .6, .2, b * .5]]), [box(.02, .4, .02), F.tinte, 0, -.15, 0], [kasten(.55, .45, .55), 0xd9aa74, 0, -.5], [box(.56, .46, .12), F.heiss, 0, -.5], [ring(.12, .035), F.gelb, 0, -.22, 0]])));
    g.userData.rotor = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => { const m = netz(form([[box(.62, .015, .06), F.grau]]), matte, false); m.position.set(a * .6, .29, b * .5); g.add(m); return m; });
    const k = new T.Mesh(box(1.9, 1.7, 1.7)); k.position.y = -.2; k.visible = false; k.userData.drohne = true; g.add(k); g.userData.klick = k; g.visible = false; sz.add(g); return g;
  }
  W.konfetti = (x, y, z, n = 70) => {
    if (ruhig) return;
    if (!konf) { konf = new T.InstancedMesh(box(.13, .02, .09), new T.MeshBasicMaterial(), 160); konf.frustumCulled = false; konf.p = []; sz.add(konf); }
    if (x == null) { x = W.mitte.x; y = 2; z = W.mitte.z; }
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 1 + Math.random() * 3; konf.p.push({ x, y, z, vx: Math.cos(a) * v, vy: 4 + Math.random() * 5, vz: Math.sin(a) * v, r: Math.random() * 6, t: 1.8 + Math.random() * .6, f: SPULEN[i % 8] }); }
    konf.p = konf.p.slice(-160);
  };
  const kM = new T.Matrix4(), kE = new T.Euler(), kQ = new T.Quaternion(), kV = new T.Vector3(), kS = new T.Vector3(1, 1, 1), kC = new T.Color();
  function bewegeKonfetti(dt) {
    if (!konf) return; konf.p = konf.p.filter(p => (p.t -= dt) > 0); konf.count = konf.p.length; konf.visible = konf.count > 0;
    konf.p.forEach((p, i) => { p.vy -= 5 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += dt * 7; konf.setMatrixAt(i, kM.compose(kV.set(p.x, p.y, p.z), kQ.setFromEuler(kE.set(p.r, p.r * .7, 0)), kS)); konf.setColorAt(i, kC.set(p.f)); });
    if (konf.count) { konf.instanceMatrix.needsUpdate = true; konf.instanceColor.needsUpdate = true; }
  }
  function lieferwagen() {
    const r = Math.PI / 2, rad = (x, z) => [[zyl(.32, .2), F.tinte, x, 0, z, 0, 0, r], [zyl(.15, .22), F.hell, x, 0, z, 0, 0, r]];
    return netz(form([[box(1.4, 1.5, 2.2), F.gelb, 0, .95, -.5], [box(1.4, .9, .9), F.gelb, 0, .65, 1.05], [box(1.3, .55, .5), 0x9fd4ee, 0, 1.35, .82, -.25], [box(1.42, .12, 3.1), F.tinte, 0, .42, -.05], ...[-1, 1].flatMap(a => [[box(.03, .5, .78), F.weiss, a * .705, 1.15, -.5], [box(.035, .05, .46), F.tinte, a * .71, 1.24, -.68, .55], [box(.035, .05, .46), F.tinte, a * .71, 1.24, -.32, -.55]]), [box(1.2, 1.2, .03), 0xe3a61f, 0, .98, -1.61], [box(.04, 1.2, .04), F.tinte, 0, .98, -1.62], [box(1.1, .16, .8), F.weiss, 0, 1.76, -.4], ...rad(-.6, -1), ...rad(.6, -1), ...rad(-.6, .95), ...rad(.6, .95), [box(.25, .14, .05), F.gelb, -.45, .55, 1.51], [box(.25, .14, .05), F.gelb, .45, .55, 1.51]]));
  }
  function baueMensch(w) {
    const g = new T.Group(), kunde = w.art === 'kunde', f = kunde ? [F.tuerkis, F.rosa, F.gelb, F.rot, F.blau, F.weiss][w.id % 6] : { pack: F.heiss, tech: F.blau, buero: F.lila }[w.art], mz = kunde ? [0x5b3a22, 0xd9a441, F.tinte, 0xb5532a][w.id % 4] : { pack: F.tinte, tech: F.gelb, buero: F.weiss }[w.art], haut = [0xf0c09a, 0xc98a5e, 0x8a5a3a, 0xe3ab80][w.id % 4];
    const k = netz(form([[zyl(.2, .55, 14, .16), f, 0, .72], [kugel(.17), haut, 0, 1.17], ...(kunde ? [[new T.SphereGeometry(.185, 16, 10, 0, 6.29, 0, 1.45), mz, 0, 1.2, -.02]] : [[zyl(.18, .09, 14), mz, 0, 1.28], [box(.2, .03, .16), mz, 0, 1.25, .2]]), [box(.09, .09, .4), f, -.2, .82, .16], [box(.09, .09, .4), f, .2, .82, .16]]));
    const bein = form([[box(.12, .42, .13), F.tinte, 0, -.2, 0]]), l = netz(bein), r = netz(bein); l.position.set(-.09, .44, 0); r.position.set(.09, .44, 0);
    const p = netz(w.art === 'pack' ? form([[box(.44, .34, .36), 0xd9aa74], [box(.09, .345, .365), F.gelb]]) : w.art === 'tech' ? form([[box(.34, .2, .18), F.rot], [box(.16, .05, .05), F.tinte, 0, .13, 0]]) : form([[box(.3, .38, .03), F.holz, 0, 0, 0, -.9], [box(.25, .32, .02), F.weiss, 0, .02, 0, -.9]]));
    p.visible = !kunde; p.position.set(0, .92, .4);
    g.add(k, l, r, p); sz.add(g);
    return { g, l, r, p };
  }

  // ---- Roboter und ihre Ladeplätze
  const bots = new Map(), roboKarton = form([[box(.34, .24, .34), 0xd9aa74, 0, .12], [box(.08, .245, .345), F.gelb, 0, .12]]);
  function baueRobo() {
    const g = new T.Group(), raeder = [];
    g.add(netz(form([[kasten(.56, .2, .66, .05), F.weiss, 0, .24], [box(.5, .03, .6), F.tinte, 0, .355], ...[-1, 1].flatMap(a => [[box(.03, .07, .6), F.heiss, a * .255, .39, 0], [box(.02, .06, .5), F.heiss, a * .285, .22, 0]]), [box(.5, .07, .03), F.heiss, 0, .39, -.29], [kasten(.34, .24, .12, .04), F.tinte, 0, .5, .3], [zyl(.012, .22, 8), F.tinte, -.2, .5, -.25], [kugel(.035), F.heiss, -.2, .62, -.25]])));
    g.add(netz(form([[kugel(.035).scale(1, 1.3, .4), 0x7fe9ff, -.075, .52, .362], [kugel(.035).scale(1, 1.3, .4), 0x7fe9ff, .075, .52, .362], [box(.1, .015, .01), 0x7fe9ff, 0, .445, .362]]), leucht, false));
    for (const [x, z] of [[-.27, .2], [.27, .2], [-.27, -.2], [.27, -.2]]) { const r = netz(form([[zyl(.11, .07, 16), F.tinte, 0, 0, 0, 0, 0, Math.PI / 2], [zyl(.05, .075, 8), F.gelb, 0, 0, 0, 0, 0, Math.PI / 2], [box(.08, .16, .025), F.hell]])); r.position.set(x, .12, z); g.add(r); raeder.push(r); }
    const last = [[-.0, .37, -.08], [0, .61, -.08]].map(p => { const m = netz(roboKarton); m.position.set(...p); m.visible = false; g.add(m); return m; });
    return { g, raeder, last };
  }
  const baueLader = () => { const g = new T.Group(); g.add(netz(form([[box(.66, .03, .76), F.tinte, 0, .02, .02], [box(.06, .035, .6), F.gelb, -.28, .025, .02], [box(.06, .035, .6), F.gelb, .28, .025, .02], [kasten(.4, .6, .14, .03), F.weiss, 0, .3, -.42]]))); const l = netz(box(.26, .05, .02), lampen.an, false); l.position.set(0, .46, -.34); g.add(l); g.userData.licht = l; return g; };
  function bewegeBots(s, dt) {
    const da = new Set();
    s.bots.forEach((b, i) => {
      da.add(b.id); let k = bots.get(b.id); if (!k) { k = baueRobo(); k.lader = baueLader(); k.x = b.x; k.z = b.z; sz.add(k.g, k.lader); bots.set(b.id, k); }
      const l = Sim.ladePlatz(i); k.lader.position.set(l.x, 0, l.z - .1); k.lader.userData.licht.material = b.ziel === 'laden' && !b.weg.length ? lampen.aus : lampen.an;
      const w = Math.hypot(b.x - k.x, b.z - k.z); k.x = b.x; k.z = b.z; k.g.position.set(b.x, .02, b.z); for (const r of k.raeder) r.rotation.x += Math.min(w, .5) / .11;
      let q = (b.dir || 0) - k.g.rotation.y; q = Math.atan2(Math.sin(q), Math.cos(q)); k.g.rotation.y += q * Math.min(1, dt * 7);
      const n = Object.values(b.last).reduce((a, x) => a + x, 0); k.last[0].visible = n > 0; k.last[1].visible = n > 6;
    });
    for (const [id, k] of bots) if (!da.has(id)) { sz.remove(k.g, k.lader); bots.delete(id); }
  }
  // ---- Verpackungsmaschine auf dem Versandtisch: Karton fährt durch, der Stempel drückt das Klebeband an
  let packm = null, packmSt = 0, packTakt = 0, packOffen = 0, packT = 1;
  function bauePackm(st) {
    const g = new T.Group();
    g.add(netz(form([[kasten(.66, .1, 1.3, .02), F.tinte, 0, .05], [box(.46, .02, 1.28), 0x59636f, 0, .11], ...[-1, 1].flatMap(a => [[box(.05, .07, 1.3), F.gelb, a * .27, .13], [kasten(.1, .72, .5, .02), F.weiss, a * .34, .36, 0]]), [kasten(.8, .2, .56, .04), F.heiss, 0, .8, 0], [zyl(.13, .12, 20), 0xd9aa74, 0, 1, -.1, 0, 0, Math.PI / 2], ...(st > 1 ? [[kasten(.2, .26, .2, .02), F.blau, .3, 1.03, .1]] : []), ...(st > 2 ? [[box(.84, .04, .6), F.gold, 0, .7, 0], [box(.84, .04, .6), F.gold, 0, .91, 0]] : [])])));
    g.add(netz(form([[box(.26, .06, .01), 0x4dff9e, 0, .81, .285]]), leucht, false));
    const stempel = netz(form([[zyl(.03, .3, 10), F.hell, 0, .16], [box(.3, .05, .26), F.tinte]])), paket = netz(karton); stempel.position.y = .56; paket.scale.setScalar(.72); paket.visible = false; g.add(stempel, paket); return { g, stempel, paket };
  }
  function bewegePackm(s, dt) {
    if (packmSt !== s.packm) { if (packm) sz.remove(packm.g); packm = s.packm ? bauePackm(s.packm) : null; packmSt = s.packm; if (packm) sz.add(packm.g); }
    if (Sim.packTakt !== packTakt) { packOffen = Math.min(3, packOffen + 1); packTakt = Sim.packTakt; } if (!packm) return;
    const d = W.r.dock; packm.g.position.set(d.x + 1.35, .9, d.z + .08);
    if (packT >= 1 && packOffen > 0) { packOffen--; packT = 0; } packT = Math.min(1, packT + dt / 1.8);
    const q = packT, halt = q < .4 ? q / .4 * .5 : q < .6 ? .5 : .5 + (q - .6) / .4 * .5; packm.paket.visible = q < 1; packm.paket.position.set(0, .12, .6 - halt * 1.2); packm.stempel.position.y = .56 - (q > .4 && q < .6 ? Math.sin((q - .4) / .2 * Math.PI) * .13 : 0);
  }

  // ---- Kamera
  const K = { eng: 0, az: .72, el: .72, d: 20, zoom: 1, ziel: new T.Vector3(), schub: new T.Vector3(), rand: { r: 0, u: 0 } };
  // Hochformat: genau so weit weg, dass der ganze Boden in die Breite passt
  let passKey = '', passD = 40;
  function passend(asp) {
    const key = [asp.toFixed(2), K.az.toFixed(2), K.el.toFixed(2), W.radius.toFixed(1)].join(); if (key === passKey) return passD;
    const r = W.r, f = Math.tan(cam.fov * Math.PI / 360), ca = Math.cos(K.az), sa = Math.sin(K.az), ce = Math.cos(K.el), se = Math.sin(K.el); let d = 5;
    for (const x of [r.links, r.x1]) for (const z of [r.z0, r.z1]) {
      const px = x - W.mitte.x, pz = z - W.mitte.z, quer = Math.abs(px * ca - pz * sa), nah = (px * sa + pz * ca) * ce, hoch = Math.abs((px * sa + pz * ca) * se);
      d = Math.max(d, nah + quer / (f * asp) * .97, nah + hoch / (f * .62));
    }
    passKey = key; return passD = d;
  }
  W.ansicht = hoch => { if (menue) { menue.az = hoch && W.r && W.r.x1 - W.r.x0 > 15 ? 1.12 : .72; menue.el = hoch ? .84 : .72; menue.zoom = 1; menue.schub.set(0, 0, 0); return; } K.az = hoch && W.r && W.r.x1 - W.r.x0 > 15 ? 1.12 : .72; K.el = hoch ? .84 : .72; K.schub.set(0, 0, 0); K.zoom = 1; };
  // Im Hauptmenü schwenkt die Kamera langsam um die Werkstatt, danach steht sie wieder wie vorher
  let menue = null;
  W.menue = an => {
    if (an && !menue) menue = { az: K.az, el: K.el, zoom: K.zoom, schub: K.schub.clone(), t: 0 };
    else if (!an && menue) { K.az = menue.az; K.el = menue.el; K.zoom = menue.zoom; K.schub.copy(menue.schub); menue = null; }
  };
  function kameraStellen(dt) {
    if (menue) { menue.t += dt; K.az = .78 + (ruhig ? 0 : Math.sin(menue.t * .14) * .36); K.el = .62; K.zoom = ren.domElement.clientWidth > 760 ? .84 : 1; K.schub.set(0, 0, 0); }
    const asp = ren.domElement.clientWidth / Math.max(1, ren.domElement.clientHeight);
    K.d = (asp < 1 ? passend(asp) : (W.radius + 1.2) * (W.r.links < W.r.x0 ? 3.25 : 3.15)) / K.zoom;
    const z = K.ziel.copy(W.mitte).add(K.schub);
    cam.position.set(z.x + Math.sin(K.az) * Math.cos(K.el) * K.d, z.y + Math.sin(K.el) * K.d, z.z + Math.cos(K.az) * Math.cos(K.el) * K.d);
    cam.lookAt(z);
  }
  function eingabe(el, beiKlick, beiWisch) {
    const z = new Map(); let weg = 0, alt = 0, winkel = null, halten = 0, wischt = false;
    const klemm = (v, a, b) => Math.min(b, Math.max(a, v));
    const zoom = f => { K.zoom = klemm(K.zoom * f, .7, 4); };
    const schieb = (dx, dy) => {
      const m = K.d / el.clientHeight * .75, c = Math.cos(K.az), s = Math.sin(K.az), r = W.radius;
      K.schub.x = klemm(K.schub.x - (dx * c + dy * s) * m, -r, r); K.schub.z = klemm(K.schub.z - (dy * c - dx * s) * m, -r, r);
    };
    el.addEventListener('pointerdown', e => { try { el.setPointerCapture(e.pointerId); } catch {} if (!z.size) { weg = 0; wischt = false; } if (umbauen && !z.size && e.button === 0 && greifZu(e)) { z.set(e.pointerId, [e.clientX, e.clientY]); return; } z.set(e.pointerId, [e.clientX, e.clientY]); alt = 0; winkel = null;
      clearTimeout(halten);
      // Drucker gedrückt halten, dann über andere streichen: sammelt alles unter dem Finger ein
      if (z.size === 1) { const t = treffer(e); if (t && t.d != null) halten = setTimeout(() => { if (weg < 7 && z.size === 1) { wischt = true; beiWisch(t.d, true); } }, 320); }
    });
    el.addEventListener('pointermove', e => {
      const p = z.get(e.pointerId); if (!p) { if (e.pointerType === 'touch') return; const t = treffer(e); el.style.cursor = t ? 'pointer' : 'grab'; return; }
      const dx = e.clientX - p[0], dy = e.clientY - p[1]; weg += Math.abs(dx) + Math.abs(dy); p[0] = e.clientX; p[1] = e.clientY;
      if (zieh) { ziehe(e, Math.abs(dx) + Math.abs(dy)); return; }
      if (wischt) { const t = treffer(e); if (t && t.d != null) beiWisch(t.d); return; }
      if (weg < 7) return;
      if (z.size === 2) { const [a, b] = [...z.values()], l = Math.hypot(a[0] - b[0], a[1] - b[1]); if (alt) zoom(l / alt); alt = l; const w = Math.atan2(b[1] - a[1], b[0] - a[0]); if (winkel != null) { const dw = Math.atan2(Math.sin(w - winkel), Math.cos(w - winkel)); K.az = klemm(K.az + dw, .08, 1.45); } winkel = w; schieb(dx / 2, dy / 2); }
      else if (e.buttons & 2 || e.shiftKey) { K.az = klemm(K.az - dx * .006, .08, 1.45); K.el = klemm(K.el + dy * .005, .3, 1.35); }
      else schieb(dx, dy);
    });
    const los = e => { clearTimeout(halten); alt = 0; winkel = null; if (!z.delete(e.pointerId)) return; if (zieh) { lassLos(e.type === 'pointerup'); return; } if (umbauen) return; if (e.type === 'pointerup' && !wischt && weg < 7 && !z.size && e.button === 0) beiKlick(treffer(e)); };
    el.addEventListener('pointerup', los); el.addEventListener('pointercancel', los);
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * .0012)); }, { passive: false });
  }
  W.drehe = a => { K.az = Math.min(1.45, Math.max(.08, K.az + a)); };
  W.zoome = f => { K.zoom = Math.min(4, Math.max(.7, K.zoom * f)); };
  const strahl = new T.Raycaster(), maus = new T.Vector2();
  // Umstellen: im Umbaumodus Drucker, Greifarme und Einrichtung mit dem Finger ziehen
  const ebeneBoden = new T.Plane(new T.Vector3(0, 1, 0), 0), vB0 = new T.Vector3(); let umbauen = null, zieh = null;
  W.umbauen = f => { umbauen = f; zieh = null; };
  function amBoden(e) { const b = ren.domElement.getBoundingClientRect(); maus.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2); strahl.setFromCamera(maus, cam); return strahl.ray.intersectPlane(ebeneBoden, vB0) ? [vB0.x, vB0.z] : null; }
  function greifZu(e) {
    // Trefferfelder überlappen sich: von allen getroffenen zählt das, dessen Mitte dem Finger am nächsten ist
    const q0 = amBoden(e), b = ren.domElement.getBoundingClientRect(), wp = new T.Vector3(); let t = null, nah = 1e9;
    for (const h of strahl.intersectObjects([...dekoKlick, ...[...drucker.values()].map(k => k.klick), ...[...arme.values()].map(z => z.klick)], false)) {
      h.object.getWorldPosition(wp); const a = W.aufSchirm(wp.x, .7, wp.z), l = Math.hypot(a.x - e.clientX + b.left, a.y - e.clientY + b.top); if (l < nah) { nah = l; t = h.object.userData; }
    }
    const q = t && q0; if (!q) return false;
    const o = t.deko ? deko.children.find(g => g.userData.deko === t.deko) : t.d != null ? drucker.get(t.d).g : arme.get(t.arm).g;
    zieh = { t, o, dx: o.position.x - q[0], dz: o.position.z - q[1], x: o.position.x, z: o.position.z, weg: 0, alt: o.position.clone() }; return true;
  }
  function ziehe(e, l) { const q = amBoden(e); if (!q) return; zieh.weg += l; if (zieh.weg < 7) return; zieh.x = q[0] + zieh.dx; zieh.z = q[1] + zieh.dz; if (zieh.t.deko) zieh.o.position.set(zieh.x, .25, zieh.z); }
  function lassLos(gut) {
    const z = zieh; zieh = null; if (!z) return; if (z.t.deko) z.o.position.copy(z.alt);
    if (!gut) return; const k = z.weg < 7;
    umbauen({ art: z.t.deko ? 'deko' : z.t.d != null ? 'd' : 'a', id: z.t.deko || (z.t.d != null ? z.t.d : z.t.arm), x: z.x, z: z.z, platz: Sim.naherPlatz(z.x, z.z), dreh: z.o.rotation.y + (k ? Math.PI / 4 : 0), klick: k });
  }
  function treffer(e) {
    const b = ren.domElement.getBoundingClientRect(); maus.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2);
    strahl.setFromCamera(maus, cam);
    const t = strahl.intersectObjects([...(regalKlick ? [regalKlick] : []), ...zimmerKlick, ...Umwelt.klicks, ...(Umwelt.tierKlick ? [Umwelt.tierKlick] : []), ...(drohne && drohne.visible ? [drohne.userData.klick] : []), ...[...kunden.values()].map(k => k.klick), ...[...drucker.values()].map(k => k.klick), ...[...arme.values()].map(z => z.klick), ...felder.filter(f => f.visible).map(f => f.userData.klick)], false)[0];
    return t ? t.object.userData : null;
  }
  const v3 = new T.Vector3();
  W.aufSchirm = (x, y, z) => { v3.set(x, y, z).project(cam); const c = ren.domElement; return { x: (v3.x + 1) / 2 * c.clientWidth, y: (1 - v3.y) / 2 * c.clientHeight }; };
  W.waehle = (id, platz) => { gewaehlt = id != null ? { d: id } : platz != null ? { platz } : null; };

  // ---- Umzug: der neue Raum wird Schicht für Schicht gedruckt
  const schnitt = new T.Plane(new T.Vector3(0, -1, 0), 100); let bau = null;
  W.umzug = () => { K.schub.set(0, 0, 0); K.zoom = 1; if (!ruhig) bau = { t: 0 }; };
  // ---- Rakete zum Schluss
  let rakete = null;
  W.feiere = () => {
    if (rakete) return;
    const g = netz(form([[zyl(.9, 5, 24), F.weiss, 0, 3.6], [new T.ConeGeometry(.9, 2, 24), F.heiss, 0, 7.1], [zyl(.92, .5, 24), F.heiss, 0, 2.2], [kugel(.35), 0x9fd4ee, 0, 5, .72], ...[0, 1, 2].map(i => { const a = i * 2.094; return [box(1, 1.5, .12), F.tinte, Math.cos(a) * 1.1, 1.6, Math.sin(a) * 1.1, 0, -a]; })]));
    const fl = new T.Mesh(new T.ConeGeometry(.6, 2.4, 16), glut); fl.rotation.x = Math.PI; g.add(fl);
    g.position.set(W.r.x1 + 2, 0, W.r.z0 + 2); sz.add(g); rakete = { g, fl, t: 0 };
  };

  // ---- Bilder für den Laden, aus denselben Modellen
  W.bilder = () => {
    const aus = {}, arbeit = [], s2 = new T.Scene(), c = new T.PerspectiveCamera(28, 1, .1, 50), ziel = new T.WebGLRenderTarget(160, 160, { samples: 4 });
    s2.add(new T.HemisphereLight(0xffffff, 0xb8a890, 1.6)); const l = new T.DirectionalLight(0xffffff, 2.2); l.position.set(3, 5, 4); s2.add(l);
    const cv = document.createElement('canvas'); cv.width = cv.height = 160; const x = cv.getContext('2d'), buf = new Uint8Array(160 * 160 * 4);
    ziel.texture.colorSpace = T.SRGBColorSpace;
    const knips = (o, h, d) => {
      s2.add(o); c.position.set(d * .6, h + d * .42, d * .8); c.lookAt(0, h, 0);
      ren.setRenderTarget(ziel); ren.setClearColor(0, 0); ren.clear(); ren.render(s2, c); ren.readRenderTargetPixels(ziel, 0, 0, 160, 160, buf); ren.setRenderTarget(null); s2.remove(o);
      const im = x.createImageData(160, 160);
      for (let y = 0; y < 160; y++) for (let i = 0; i < 640; i += 4) {
        const q = (159 - y) * 640 + i, z = y * 640 + i, a = buf[q + 3];
        for (let n = 0; n < 3; n++) { const v = a ? Math.min(1, buf[q + n] / a) : 0; im.data[z + n] = 255 * v; }
        im.data[z + 3] = a;
      }
      x.putImageData(im, 0, 0); return cv.toDataURL();
    };
    const spaeter = f => arbeit.push(f);
    for (const a in MODELL) spaeter(() => { const k = baueDrucker({ art: a, id: 0, produkt: Object.keys(Sim.PRODUKTE).find(p => Sim.PRODUKTE[p].tech === Sim.DRUCKER[a].tech), st: 1 }); k.ebene.constant = 99; k.wirr.visible = false; if (k.xy) { k.bett.position.y = 1.25; k.xy.kopf.position.set(.12, XY[a].duese + .06, .1); k.xy.bruecke.position.z = .1; k.xy.schlauch.position.set(-.45, XY[a].duese + .3, -.4); k.xy.schlauch.scale.set(.7, .4, 1); k.xy.schlauch.rotation.y = -.7; } if (k.ober) { k.kopf.position.set(.1, .95, .15); beuge(k, .1, 1.31, .15); k.punkt.visible = false; } else if (k.kopf) { k.kopf.position.set(.15, 1.6, 0); k.balken.position.y = 1.75; } if (k.strahl) k.strahl.visible = k.punkt.visible = false; aus[a] = knips(k.g, 1.28, 6.7); });
    const armBild = () => { const z = baueArm({ id: 0, fahrt: 0 }); aus.greifarm = knips(z.g, .85, 6); };
    spaeter(armBild); spaeter(() => { aus.robo = knips(baueRobo().g, .32, 1.9); }); spaeter(() => { aus.packm = knips(bauePackm(1).g, .5, 2.6); });
    spaeter(() => { aus.strasse = knips(netz(form([[box(1.9, .16, .6), 0x2b3442, 0, .3, 0], [box(1.9, .02, .5), 0x59636f, 0, .39, 0], ...[-1, 1].flatMap(a => [[box(1.9, .16, .05), F.gelb, 0, .38, a * .3], [box(.12, .3, .56), F.tinte, a * .7, .12, 0]]), [box(.4, .34, .4), F.holz, -.45, .57, 0], [box(.09, .35, .41), F.gelb, -.45, .57, 0], [box(.4, .34, .4), F.holz, .4, .57, 0], [box(.09, .35, .41), F.gelb, .4, .57, 0]])), .4, 3.6); });
    // Sobald die Modelle da sind, neu fotografieren
    W.nachbild = () => { for (const a in KIT) { const d = { art: a, id: 0, produkt: a === 'mini' ? 'topf' : 'figur', st: 1, fil: a === 'mini' ? 'pla' : null, profil: 1, platz: -9, aus: 1, fort: 1, ...Sim.EINZEL }, k = baueDrucker(d); for (const n in k.marke) k.marke[n].visible = false; k.haelt = true; for (let i = 0; i < 90; i++) { bildNr = 0; k.takt = 1; kitBild(k, d, .05); } k.ebene.constant = 99; aus[a] = knips(k.g, 1.28, 6.7); } armBild(); };
    for (const p in produktForm) spaeter(() => { aus[p] = knips(netz(produktForm[p]), .24, 1.75); });
    const passend = (g, name) => spaeter(() => { const b = new T.Box3().setFromObject(g), m = b.getCenter(new T.Vector3()), gr = b.getSize(new T.Vector3()); g.position.sub(new T.Vector3(m.x, 0, m.z)); aus[name] = knips(g, m.y, Math.max(gr.x, gr.y, gr.z) * 2.5); });
    for (const m in Sim.FILAMENTE) { const f = Sim.FILAMENTE[m].farbe, g = new T.Group(), n = netz(form([[zyl(.37, .4, 32), f, 0, .42, 0, 0, 0, Math.PI / 2], ...[-.22, .22].flatMap(x => [[zyl(.42, .05, 32), F.hell, x, .42, 0, 0, 0, Math.PI / 2], [zyl(.13, .06, 20), F.weiss, x, .42, 0, 0, 0, Math.PI / 2]]), schlauch([[.05, .1, .3], [.1, .04, .5], [.3, .03, .5], [.38, .03, .3]], f, .025)])); n.rotation.y = -.3; g.add(n); passend(g, 's_' + m); }
    for (const id in Sim.FIGUREN) { const m = netz(dieFigur(id)), g = new T.Group(); m.rotation.y = .1; g.add(m); passend(g, 'f_' + id); }
    passend(netz(form([[new T.SphereGeometry(.4, 24, 12, 0, 6.29, 0, 1.57), F.rosa, 0, .42], [new T.SphereGeometry(.4, 24, 12, 0, 6.29, 1.57, 1.57), F.weiss, 0, .4], [zyl(.415, .06, 28), F.lila, 0, .41], [kugel(.07), F.gelb, 0, .41, .4]])), 'kapsel');
    for (const id in Sim.DEKO) passend(dekoTeil(id), id);
    for (const id in Sim.ZIMMER) passend(zimmerTeil(id, 2), 'z_' + id);
    const blitz = new T.Shape([[.1, 1], [-.3, .4], [-.02, .4], [-.15, 0], [.32, .62], [.04, .62], [.3, 1]].map(p => new T.Vector2(...p)));
    passend(netz(form([[new T.ExtrudeGeometry(blitz, { depth: .16, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 1 }), F.gelb]])), 'b_tempo');
    { const m = netz(form([[dreh([[.1, 0], [.14, .3], [.42, .75], [.38, .75], [.1, .32], [0, .3]]), F.heiss, 0, .5, 0, Math.PI / 2 - .2], [zyl(.13, .3, 16), F.weiss, 0, .47, -.14, Math.PI / 2 - .2], [zyl(.07, .5, 12), F.gelb, 0, .62, .42, Math.PI / 2 - .2], [box(.1, .4, .12), F.tinte, 0, .2, -.05, .2]])); m.rotation.y = -.25; const g = new T.Group(); g.add(m); passend(g, 'b_preis'); }
    passend(netz(form([[zyl(.42, .04, 28), F.weiss, 0, .02], [dreh([[0, .04], [.16, .04], [.27, .4], [.24, .4], [.2, .3], [0, .3]]), F.weiss], [zyl(.215, .02, 24), 0x6b3e22, 0, .31], [ring(.09, .03), F.weiss, .29, .24, 0]])), 'b_team');
    { const g = netz(form([[kasten(.8, .6, .8), F.rosa, 0, .3], [kasten(.88, .16, .88), F.heiss, 0, .66], [box(.16, .77, .89), F.gelb, 0, .37], [ring(.13, .045), F.gelb, -.13, .86, 0, 0, 0, .3], [ring(.13, .045), F.gelb, .13, .86, 0, 0, 0, -.3]])); passend(g, 'geschenk'); }
    passend(netz(form([[box(.8, .5, .8), F.tuerkis, 0, .25], [box(.88, .14, .88), F.weiss, 0, .56], [box(.16, .66, .9), F.rot, 0, .32], [box(.9, .66, .16), F.rot, 0, .32], [ring(.13, .045), F.rot, -.13, .76, 0, 0, 0, .3], [ring(.13, .045), F.rot, .13, .76, 0, 0, 0, -.3]])), 'paeckchen');
    { const g = baueDrohne(); g.visible = true; sz.remove(g); passend(g, 'drohneflug'); }
    schwanz = kugelnetz = null;
    for (const a in Sim.TEAM) spaeter(() => { const m = baueMensch({ art: a, id: a === 'pack' ? 0 : 1 }); sz.remove(m.g); aus[a] = knips(m.g, .72, 3.5); });
    // Pro Bild nur wenige Millisekunden, damit das Spiel sofort startet
    // Ein Produkt in seiner echten Farbe, dazu Ober- und Unterkante in Prozent, damit es im Bild Schicht für Schicht wachsen kann
    const teile = {};
    const teil = d => { const f = ton(d.farbe, d.fil, d.bunt), k = d.produkt + f; if (!teile[k]) {
      const src = knips(netz(inFarbe(d.produkt, f)), .24, 1.75); let o = 160, u = 0, l = 160, r = 0;
      for (let y = 0; y < 160; y++) for (let i = 0; i < 160; i++) if (buf[((159 - y) * 160 + i) * 4 + 3] > 40) { o = Math.min(o, y); u = Math.max(u, y + 1); l = Math.min(l, i); r = Math.max(r, i + 1); }
      // Kleine Teile größer und alles mittig zeigen
      const z = Math.min(2, 136 / Math.max(u - o, r - l, 1)), m = (a, b) => ((80 - (a + b) / 2) / 1.6 * z).toFixed(1) + '%';
      teile[k] = { src, o: o / 1.6, u: u / 1.6, lage: `translate(${m(l, r)}, ${m(o, u)}) scale(${z.toFixed(2)})` }; } return teile[k]; };
    // Projekt als kleine Bühne: gelieferte Teile in ihrer echten Farbe, fehlende als Umriss
    const BX = 640, BY = 300, zielB = new T.WebGLRenderTarget(BX, BY, { samples: 4 }), cb = new T.PerspectiveCamera(22, BX / BY, .1, 50), bufB = new Uint8Array(BX * BY * 4), cvB = document.createElement('canvas'), szenen = {};
    zielB.texture.colorSpace = T.SRGBColorSpace; cvB.width = BX; cvB.height = BY; cb.position.set(1.2, 2.1, 6.9); cb.lookAt(0, .78, 0);
    // Kleinigkeiten, die erzählen, wo man ist. Gleiche Reihenfolge wie Sim.PROJEKTE
    const fenster = (x, f = 0xcfeaf7) => [[box(.95, .9, .04), F.weiss, x, 1.15, -.95], [box(.83, .78, .05), f, x, 1.15, -.945], [box(.04, .8, .06), F.weiss, x, 1.15, -.94]], baum = (x, h = 1) => [[zyl(.06, .7 * h, 10), 0x8a5f3c, x, .35 * h, -.7], [kugel(.34 * h), 0x5d9b62, x, .9 * h, -.7], [kugel(.24 * h), 0x6fae72, x + .22 * h, .74 * h, -.62]], vorhang = a => [0, 1, 2, 3].map(i => [zyl(.1, 1.85, 12), i % 2 ? 0xb8323c : 0x9c2631, a * (2.15 - i * .15), .93, -.85]);
    const KULISSE = [
      [[box(4.1, .07, .05), F.holz, 0, .86, -.93], [box(1.5, .3, .4), 0xb98a5c, -.9, .15, -.6], [box(.3, .1, .2), F.rot, .7, .05, -.4], [box(.3, .1, .2), F.rot, 1.05, .05, -.35]],
      [[box(1.7, .92, .62), F.weiss, 0, .46, -.62], [box(1.25, .48, .03), F.tinte, 0, .42, -.3], [box(1.1, .05, .06), F.hell, 0, .74, -.28], ...[-.45, .45].map(x => [zyl(.2, .03), F.tinte, x, .93, -.62]), [zyl(.17, .24), F.rot, -.45, 1.06, -.62], [box(1, .92, .6), 0xd9a06a, -1.55, .46, -.62], [box(1, .92, .6), 0xd9a06a, 1.55, .46, -.62]],
      [[kugel(.13), 0xf0dcae, 1.45, .68, -.15], [zyl(.05, .6, 12), F.holz, -1.5, .64, -.15, 0, 0, Math.PI / 2]], [...fenster(-1.3), ...baum(1.75, 1.2)], [...baum(-1.85, 1.5), ...baum(1.9, 1.15)],
      [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => [new T.ConeGeometry(.12, .24, 3), SPULEN[i % 8], -2 + i * .5, 1.62 - Math.sin(i / 8 * Math.PI) * .2, -.9, Math.PI]), [...baum(-1.95, 1.4), ...fenster(1.6, 0xffdf94)], [...fenster(-1.3), ...fenster(1.3)],
      [...[-1.5, .1, 1.5].flatMap((x, i) => [[kugel(.2), F.weiss, x, 1.68 - i % 2 * .1, -.9], [kugel(.15), F.weiss, x + .22, 1.64 - i % 2 * .1, -.9], [kugel(.13), F.weiss, x - .2, 1.64 - i % 2 * .15, -.9]])], [...vorhang(-1), ...vorhang(1)],
      [[ring(.42, .05), F.tinte, -1.3, .48, -.75], [ring(.42, .05), F.tinte, 1.3, .48, -.75], [box(2.4, .07, .07), F.rot, 0, .72, -.75]], [-1.9, -1.4, 1.5, 1.95].map((x, i) => [new T.ConeGeometry(.28, .9 + i % 2 * .5, 6), 0x6b66a3, x, .45 + i % 2 * .25, -.7]),
      [[zyl(.36, .05, 32), F.weiss, 0, .55, -.9, Math.PI / 2], [ring(.36, .04), F.tinte, 0, .55, -.88], [box(.035, .24, .03), F.tinte, .05, .63, -.85, 0, 0, -.5], [box(.035, .17, .03), F.tinte, .07, .53, -.85, 0, 0, -1.9]], [...fenster(0)], [[new T.ConeGeometry(.95, 1.4, 4), 0x7e93a6, -1.1, .7, -.85], [new T.ConeGeometry(.32, .47, 4), F.weiss, -1.1, 1.17, -.84], [new T.ConeGeometry(.75, 1, 4), 0x8fa4b5, .9, .5, -.85]],
      [[zyl(.42, .5, 20), 0xa08f7c, 1.55, .25, -.35], [zyl(.34, .02, 20), 0x4aa3d8, 1.55, .5, -.35]], [...fenster(-1.3), ...fenster(1.3)], [[kugel(.34), 0xe9e4d2, 1.5, 1.35, -.95], ...[-1.9, -1.3, -.7, -.1, .5, .95].map((x, i) => [kugel(.035), F.gelb, x, 1.6 - i % 3 * .22, -.93])],
    ];
    const umriss = new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .3, roughness: 1, depthWrite: false }), liegend = ['anhaenger', 'knopf', 'zahnrad'];
    const buehnenBild = g => {
      s2.add(g); ren.setRenderTarget(zielB); ren.setClearColor(0, 0); ren.clear(); ren.render(s2, cb); ren.readRenderTargetPixels(zielB, 0, 0, BX, BY, bufB); ren.setRenderTarget(null); s2.remove(g);
      const x = cvB.getContext('2d'), im = x.createImageData(BX, BY);
      for (let y = 0; y < BY; y++) for (let k = 0; k < BX * 4; k += 4) { const q = (BY - 1 - y) * BX * 4 + k, z = y * BX * 4 + k, a = bufB[q + 3]; for (let c = 0; c < 3; c++) im.data[z + c] = a ? Math.min(255, bufB[q + c] / a * 255) : 0; im.data[z + 3] = a; }
      x.putImageData(im, 0, 0); return cvB.toDataURL();
    };
    const projekt = (i, toene) => {
      const P = Sim.PROJEKTE[i], key = i + JSON.stringify(toene); if (szenen[i] && szenen[i].key === key) return szenen[i].src;
      const g = new T.Group(), ort = { wand: [], tisch: [], boden: [] }, raum = form([[box(4.5, .12, 2), 0xd9a06a, 0, -.06], [box(4.5, 1.95, .1), P.wand, 0, .92, -1], [box(4.5, .1, .04), F.weiss, 0, .05, -.94], ...(P.tisch ? [[box(3.9, .07, .72), 0xf2e2c8, 0, .56, -.42], ...[-1.8, 1.8].map(x => [box(.09, .53, .6), 0xb98a5c, x, .265, -.42])] : []), ...(KULISSE[i] || [])]);
      g.add(netz(raum));
      P.teile.forEach(([p, n, o], j) => { for (let k = 0; k < n; k++) ort[o].push([p, toene[j] && toene[j][k]]); });
      for (const o in ort) ort[o].forEach(([p, f], k) => {
        const n = ort[o].length, m = netz(f == null ? produktForm[p] : inFarbe(p, f), f == null ? umriss : matte), x = n > 1 ? (k / (n - 1) - .5) * Math.min(3.9, n * .8) : 0;
        if (o === 'wand') { m.position.set(x, P.tisch ? 1.25 : 1.05, -.88); if (liegend.includes(p)) { m.rotation.x = Math.PI / 2; m.position.y += .2; } }
        else if (o === 'tisch') m.position.set(x * .96, .6, -.42 + (n > 6 ? (k % 2 ? .17 : -.14) : 0)); else m.position.set(x, 0, .5 + (k % 2 ? .12 : 0));
        m.scale.setScalar(1.12); g.add(m);
      });
      const src = buehnenBild(g); raum.dispose(); szenen[i] = { key, src }; return szenen[i].src;
    };
    // Dankesfoto: das Haus des Kunden, davor die gelieferten Teile und wer sich freut
    const fotos = new Map();
    const foto = b => {
      const key = [b.id, b.k, b.p, b.f, b.m, b.n].join(); if (fotos.has(key)) return fotos.get(key);
      const g = new T.Group(), haus = Umwelt.haus(b.k), n = Math.min(5, b.n), m = baueMensch({ art: 'kunde', id: b.id }), ko = b.g && Umwelt.kostuem(b.g); sz.remove(m.g); if (ko) m.g.add(ko);
      haus.position.set(.55, 0, -2.1); haus.scale.setScalar(.72); m.g.position.set(-1.45, .02, -.1); m.g.rotation.y = .35; m.g.scale.setScalar(1.05); m.l.rotation.x = .1;
      g.add(netz(form([[box(9, .1, 5), b.g === 'astro' ? 0xb8bfc9 : 0x8cc265, 0, -.05, -1], [box(9, 6, .1), b.g === 'astro' ? 0x1b2547 : 0xa9dcf5, 0, 2, -3.6], [box(2.5, .09, .8), F.holz, .65, .42, .15], [box(.1, .4, .6), F.holz, -.4, .2, .15], [box(.1, .4, .6), F.holz, 1.7, .2, .15]])), haus, m.g, Umwelt.baum(-2.5, -1.9, 'sommer', .9), Umwelt.baum(2.75, -1.7, 'sommer', .8));
      for (let i = 0; i < n; i++) { const t = netz(inFarbe(b.p, ton(b.f, b.m))); t.position.set(.65 + (n > 1 ? (i / (n - 1) - .5) * Math.min(2, n * .55) : 0), .47, .15); t.scale.setScalar(n > 3 ? .85 : 1.1); g.add(t); }
      const src = buehnenBild(g); fotos.set(key, src); if (fotos.size > 45) fotos.delete(fotos.keys().next().value); return src;
    };
    const tiere = {}, tierBild = t => { const k = [t.koerper, t.kette, t.augen].join(); return tiere[k] = tiere[k] || knips(Umwelt.baueTier(t).g, .55, 2.7); };
    return { aus, teil, projekt, foto, tierBild, weiter() { const ende = performance.now() + 7; while (arbeit.length && performance.now() < ende) arbeit.shift()(); return arbeit.length; } };
  };

  // ---- Grafikstufen: 0 schön bis 3 sparsam. Automatisch wird anhand der Bildzeit heruntergeschaltet.
  const STUFEN = [{ px: 1.75, sch: 2048, takt: 1 }, { px: 1.5, sch: 1024, takt: 2 }, { px: 1.15, sch: 1024, takt: 5 }, { px: 1, sch: 0, takt: 0 }];
  const G = { wahl: 'auto', stufe: 0, zeit: 0, bilder: 0, vorher: 0, fest: false, warte: 4 };
  const grob = matchMedia('(pointer: coarse)').matches; let b0 = 0, h0 = 0, bildNr = 0;
  function setzeStufe(n) {
    G.stufe = n; const q = STUFEN[n]; ren.setPixelRatio(Math.min(devicePixelRatio, q.px)); if (b0) ren.setSize(b0, h0, false);
    sonne.castShadow = q.sch > 0;
    if (q.sch && sonne.shadow.mapSize.x !== q.sch) { sonne.shadow.mapSize.set(q.sch, q.sch); if (sonne.shadow.map) { sonne.shadow.map.dispose(); sonne.shadow.map = null; } }
    ren.shadowMap.needsUpdate = true;
  }
  W.grafik = wahl => { G.wahl = wahl; Object.assign(G, { fest: wahl !== 'auto', zeit: 0, bilder: 0, vorher: 0, warte: 4 }); setzeStufe(wahl === 'schoen' ? 0 : wahl === 'sparsam' ? 3 : grob ? 1 : 0); };
  W.stufe = () => G.stufe;
  W.miss = dt => {
    if (G.fest || dt > .5) return; if ((G.warte -= dt) > 0) return;
    G.zeit += dt; if (++G.bilder < 60) return;
    const ms = G.zeit / G.bilder * 1000; G.zeit = G.bilder = 0;
    // Bringt eine Stufe nichts, bremst nicht die Grafik (etwa Stromsparmodus mit 30 Bildern): zurück und so lassen
    if (G.vorher && ms > G.vorher * .93) { setzeStufe(G.stufe - 1); G.fest = true; return; }
    G.vorher = 0;
    if (ms > 23 && G.stufe < 3) { G.vorher = ms; setzeStufe(G.stufe + 1); G.warte = 1; }
  };
  // ---- Start und Bild
  W.start = (cv, beiKlick, beiWisch) => {
    ren = new T.WebGLRenderer({ canvas: cv, antialias: true }); ren.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap; ren.localClippingEnabled = true;
    sz = new T.Scene(); sz.background = new T.Color(F.band); cam = new T.PerspectiveCamera(30, 1, .5, 300);
    himmel = new T.HemisphereLight(0xfff3e4, 0xd8b98a, 1.5); sonne = new T.DirectionalLight(0xffe4bd, 2.6); sonne.castShadow = true; sonne.shadow.mapSize.set(2048, 2048); sonne.shadow.bias = -.0006; sonne.shadow.normalBias = .03;
    lampe = new T.PointLight(0xffc27a, 0, 60, 1); sz.add(himmel, sonne, lampe); Umwelt.start(sz);
    wahlRing = netz(form([[box(2.1, .04, .1), F.heiss, 0, .06, -1], [box(2.1, .04, .1), F.heiss, 0, .06, 1], [box(.1, .04, 2.1), F.heiss, -1, .06, 0], [box(.1, .04, 2.1), F.heiss, 1, .06, 0]]), matte, false); sz.add(wahlRing);
    portal = netz(form([[box(1, .3, .3), F.grau]])); boden = netz(form([[box(1.2, 1, 1), F.tinte, 0, 1, 0], [box(.7, .6, .05), F.heiss, 0, 1, .52], [new T.ConeGeometry(.35, .6, 16), F.gold, 0, .25, 0, Math.PI]])); portal.visible = boden.visible = false; sz.add(portal, boden);
    eingabe(cv, beiKlick, beiWisch); ren.shadowMap.autoUpdate = false;
  };
  W.masse = (b, h) => { b0 = b; h0 = h; ren.setSize(b, h, false); cam.aspect = b / h; cam.updateProjectionMatrix(); };
  W.versatz = (rechts, unten) => { K.rand.r = rechts; K.rand.u = unten; };
  let ortGebaut = -1, vR = 0, vU = 0;
  const cA = new T.Color(F.band), cB = new T.Color(0x0e2747), cGrau = new T.Color(0x6f8fa8), cAbend = new T.Color(0xd9785a), cSonne = new T.Color(0xffe4bd), cGlut = new T.Color(0xff9a55), cHimmel = new T.Color(0xfff3e4), cMond = new T.Color(0x9db8ff);

  // Zwei gleich lange Glieder von der Schulter zum Schweißkopf, Ellbogen zeigt nach oben
  const vA = new T.Vector3(), vB = new T.Vector3(), vE = new T.Vector3(), vD = new T.Vector3(), oben = new T.Vector3(0, 1, 0);
  function beuge(k, x, y, z) {
    vA.set(0, 1.3, -.68); vB.set(x, y, z); vD.copy(vB).sub(vA); const l = Math.min(1.88, vD.length()); vD.normalize();
    vE.copy(oben).addScaledVector(vD, -vD.y).normalize().multiplyScalar(Math.sqrt(.95 * .95 - l * l / 4)).addScaledVector(vD, l / 2).add(vA);
    for (const [g, a, b] of [[k.ober, vA, vE], [k.unter, vE, vB]]) { g.position.copy(a).add(b).multiplyScalar(.5); g.quaternion.setFromUnitVectors(oben, vD.copy(b).sub(a).normalize()); }
  }
  let tAlt = null, maVersion = 0;
  W.bild = (s, dt, laeuft) => {
    // Spielzeit seit dem letzten Bild: so laufen die Maschinen mit 1×, 2× und 3× und stehen in der Pause
    const sdt = tAlt == null || s.t < tAlt || s.t - tAlt > 2 ? 0 : s.t - tAlt; tAlt = s.t;
    const ma = MA(); if (ma && ma.version !== maVersion) { if (!maVersion) { ma.umgebung(ren); metall.envMap = ma.env; metall.metalness = .8; metall.needsUpdate = true; ma.stoffe.push(metall); W.nachbild && W.nachbild(); } maVersion = ma.version; }
    const kitZahl = s.drucker.filter(d => KIT[d.art]).length, kitFein = !!ma && ma.fein && kitZahl <= 3 && G.stufe < 2;
    uhr += dt; const zeit = ruhig ? 0 : uhr, stufe = Sim.stufe('slicer');
    const ok = s.ort + JSON.stringify(s.look) + JSON.stringify(s.zimmer) + !!s.packm; if (ortGebaut !== ok) { baueRaum(s.ort); ortGebaut = ok; }
    if ((regalUhr -= dt) <= 0) { regalUhr = .5; baueRegal(s); }
    // Tageslicht
    const tz = (s.t % Sim.TAG) / Sim.TAG, nacht = Math.max(0, Math.min(1, (tz - .68) / .1)) * (1 - Math.max(0, Math.min(1, (tz - .92) / .08)));
    // Morgens und abends wird es kurz warm, bei trübem Wetter grauer
    const grau = Umwelt.grau * (1 - nacht), abend = Math.max(0, 1 - Math.abs(tz - .7) / .09, 1 - Math.abs(tz - .97) / .06) * (1 - grau * .7);
    sz.background.copy(cA).lerp(cGrau, grau * .75).lerp(cB, nacht).lerp(cAbend, abend * .6); sonne.color.copy(cSonne).lerp(cGlut, abend * .8); himmel.color.copy(cHimmel).lerp(cMond, nacht * .8); himmel.intensity = 1.5 - nacht * .95; sonne.intensity = (2.6 - nacht * 2.3) * (1 - grau * .5); lampe.intensity = nacht * W.radius * 2.6; if (ma) ma.licht(1 - nacht * .7);
    bewegeArme(s, sdt); bewegeStrecke(s); xyFern = K.zoom < 1.8 && s.drucker.filter(d => XY[d.art]).length > 8;

    // Drucker
    const da = new Set();
    for (const d of s.drucker) {
      let k = drucker.get(d.id);
      if (k && (k.art !== d.art || (KIT[d.art] && ma && (!k.kit || (k.fein !== kitFein && !k.haelt))))) { sz.remove(k.g); k.mat.dispose(); k = null; }
      if (!k) { const ersatz = drucker.has(d.id); k = baueDrucker(d, kitFein); if (ersatz) k.neu = -9; drucker.set(d.id, k); sz.add(k.g); }
      da.add(d.id);
      const p = Sim.platzPos(d.platz, s.ort), M = k.M; if (zieh && zieh.t.d === d.id && zieh.weg >= 7) k.g.position.set(zieh.x, .3, zieh.z); else k.g.position.set(p.x, .02, p.z);
      const auf = ruhig ? 1 : Math.min(1, (uhr - k.neu) / .45); k.g.scale.y = auf < 1 ? Math.max(.01, 1 - Math.pow(1 - auf, 3)) : 1;
      if (k.st !== d.st) {
        if (k.extra) { k.g.remove(k.extra); k.extra.traverse(o => { if (o.isMesh && o.geometry !== krone) o.geometry.dispose(); }); }
        k.extra = ausbau(M, d.st); k.g.add(k.extra); k.st = d.st; k.krone = k.extra.getObjectByName('krone');
      }
      const uk = '' + (d.gh || 0) + (d.hz || 0) + (d.dh || 0);
      if (k.uk !== uk) { if (k.um) { k.g.remove(k.um); k.um.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); } k.um = uk === '000' ? null : umbau(M, d); if (k.um) k.g.add(k.um); k.uk = uk; }
      if (k.krone) k.krone.rotation.y = zeit;
      const fb = ton(d.farbe, d.fil, d.bunt); if (k.produkt !== d.produkt + fb) { k.produkt = d.produkt + fb; k.teil.geometry = inFarbe(d.produkt, fb); if (k.kit && d.art === 'mini') k.kit.material.color.set(fb ? Sim.FARBEN[fb] ? Sim.FARBEN[fb].f : Sim.FILAMENTE[fb].teil || Sim.FILAMENTE[fb].farbe : PF[d.produkt] || F.heiss); }
      if (k.kit) { // neben einem Greifarm dreht sich die offene Maschine zu ihm
        const a = !d.gh && Sim.armVon(d); k.sockel.rotation.y = a ? (a.platz > d.platz ? 0 : Math.PI) : -Math.PI / 2; k.takt = kitZahl > 6 || G.stufe > 1 ? 2 : 1;
        kitBild(k, d, sdt); k.lampe.material = d.fehl ? lampen.fehl : d.laeuft && laeuft ? lampen.an : lampen.aus; zeigeMarke(k, d, zeit); continue;
      }
      const h = .6 * M.gross, voll = !d.laeuft && d.aus > 0, y = voll ? h : d.fort * h, arbeitet = d.laeuft && !d.fehl && laeuft;
      k.teil.visible = (d.laeuft || voll); k.wirr.visible = d.fehl;
      if (arbeitet) k.phase = (k.phase || 0) + dt * 3.2 * Math.min(2.6, Math.sqrt(Sim.DRUCKER[d.art].tempo * Sim.PROFILE[d.profil].tempo) * (1 + stufe * .05));
      const f = (k.phase || d.id) , sx = Math.sin(f * 2.3) * .22 * M.gross, sz2 = Math.sin(f * 1.1) * .16;
      k.lampe.material = d.fehl ? lampen.fehl : arbeitet ? lampen.an : lampen.aus;
      if (k.xy) { xyBild(k, d, sdt, arbeitet, stufe); zeigeMarke(k, d, zeit); continue; }
      if (M.arm) {
        const px = sx * .8, py = M.bett + y + .04, pz = .15 + sz2 * .8;
        k.kopf.position.set(px, py, pz); k.bett.position.z = .15; k.teil.rotation.y = f * .3;
        beuge(k, px, py + .36, pz); k.punkt.visible = arbeitet; k.punkt.position.set(px, py - .02, pz); k.punkt.scale.setScalar(.7 + .7 * Math.abs(Math.sin(f * 23)));
      } else if (k.kopf) {
        k.kopf.position.set(sx, M.bett + y + .07, M.schieber ? .1 : sz2 + .02); k.balken.position.set(0, M.bett + y + .3, M.schieber ? -.02 : sz2 - .08);
        k.bett.position.z = M.schieber ? .1 + sz2 * .6 : 0;
      }
      if (k.platte) { // Harz: hängt kopfüber und wird aus dem Bad gezogen
        k.platte.position.y = M.bett + .12 + y; k.teil.rotation.x = Math.PI; k.teil.position.y = y + .08; k.ebene.normal.set(0, 1, 0); k.ebene.constant = -(M.bett + .02);
      } else k.ebene.constant = (M.bett + y) * k.g.scale.y + .02;
      if (k.strahl) { const an = arbeitet; k.strahl.visible = k.punkt.visible = an; const l = 1.8 - M.bett - y; k.strahl.scale.y = l; k.strahl.position.set(sx, M.bett + y + l / 2, sz2); k.punkt.position.set(sx, M.bett + y, sz2); k.punkt.scale.setScalar(.8 + .4 * Math.abs(Math.sin(f * 17))); }
      zeigeMarke(k, d, zeit);
    }
    function zeigeMarke(k, d, zeit) {
      const m = d.fehl ? 'fehl' : d.aus ? 'aus' : d.leer ? 'leer' : '';
      for (const n in k.marke) { const o = k.marke[n]; o.visible = n === m; if (n === m) { o.position.y = 3.05 + Math.sin(zeit * 1.5 + d.id) * .07; o.rotation.y = zeit * .5; o.scale.setScalar(n === 'aus' ? .75 + .75 * Math.min(1, d.aus / Sim.ablage()) : 1.25); } }
    }
    for (const [id, k] of drucker) if (!da.has(id)) { sz.remove(k.g); k.mat.dispose(); drucker.delete(id); }
    const belegt = Sim.belegt(); felder.forEach((f, i) => { f.visible = !belegt.has(i); });
    // Auswahl
    const gd = gewaehlt && gewaehlt.d != null && s.drucker.find(d => d.id === gewaehlt.d), pl = gd ? gd.platz : gewaehlt && gewaehlt.platz;
    const zp = zieh && !zieh.t.deko && zieh.weg >= 7 ? Sim.naherPlatz(zieh.x, zieh.z) : -1; if (zp >= 0) { const p = Sim.platzPos(zp); wahlRing.visible = true; wahlRing.position.set(p.x, 0, p.z); } else
    wahlRing.visible = pl != null && pl < Sim.plaetze(); if (wahlRing.visible) { const p = Sim.platzPos(pl, s.ort); wahlRing.position.set(p.x, 0, p.z); }

    // Team
    const wer = new Set();
    s.team.forEach((w, i) => {
      let k = team.get(w.id); if (k && k.art !== w.art) { sz.remove(k.g); k = null; } if (!k) { team.set(w.id, k = baueMensch(w)); k.art = w.art; } wer.add(w.id);
      const geht = w.weg.length > 0, v = (i % 3 - 1) * .18; k.g.position.set(w.x + v + (w.art === 'buero' ? .35 : 0), .02 + (geht ? Math.abs(Math.sin(uhr * 11)) * .04 : 0), w.z + (geht ? v : 0) - (w.art === 'buero' ? .9 : 0));
      let da2 = (w.dir || 0) - k.g.rotation.y; da2 = Math.atan2(Math.sin(da2), Math.cos(da2)); k.g.rotation.y += da2 * Math.min(1, dt * 12);
      const b = geht && laeuft ? Math.sin(uhr * 11 + i) * .7 : 0; k.l.rotation.x = b; k.r.rotation.x = -b; k.p.visible = w.art !== 'pack' || Object.keys(w.last).length > 0;
    });
    for (const [id, k] of team) if (!wer.has(id)) { sz.remove(k.g); team.delete(id); }
    bewegeBots(s, dt); bewegePackm(s, laeuft ? dt : 0);

    // Einrichtung und Drohne
    const dk = s.ort + '|' + !!Sim.stufe('strasse') + JSON.stringify(s.zimmer) + Object.keys(s.deko).join() + '|' + Object.keys(s.figuren).join() + JSON.stringify(s.dekoOrt); if (dk !== dekoKey) { dekoKey = dk; stelleDeko(s); }
    if (kugelnetz) kugelnetz.rotation.y = zeit * .4; if (schwanz) schwanz.rotation.z = Math.sin(zeit * 2) * .5;
    drohne = drohne || baueDrohne(); drohne.visible = !!s.drohne;
    if (s.drohne) {
      const u = 28 - s.drohne.rest, a = u * .42, hoch = Math.max(0, 1.2 - u) * 6 + Math.max(0, 1.2 - s.drohne.rest) * 6;
      drohne.position.set(W.mitte.x + Math.cos(a) * W.radius * .42, 4 + hoch + Math.sin(uhr * 2) * .12, W.mitte.z + Math.sin(a) * W.radius * .38);
      drohne.rotation.y = -a; drohne.userData.rotor.forEach(m => { m.rotation.y = ruhig ? 0 : uhr * 34; });
    }
    W.drohnenOrt = () => drohne.position;
    bewegeKonfetti(dt); bewegeKunden(s, dt, zeit); bewegeHof(dt); zeigeMesse(!!s.messe || !!Sim.fest()); Umwelt.bild(s, dt, uhr, nacht, W.r, W.gross, G.stufe, laeuft, cam.aspect < 1);

    // Bauportal
    portal.visible = boden.visible = !!bau;
    if (bau) {
      bau.t += dt / 3.4; const q = Math.min(1, bau.t), y = -.2 + q * (W.hoehe + .5), z = W.mitte.z + Math.sin(bau.t * 40) * W.gross.gt * .36;
      schnitt.constant = y; portal.scale.x = W.gross.gw + 1; portal.position.set(W.gross.gx, y + 1.35, z); boden.position.set(W.gross.gx + Math.sin(bau.t * 63) * W.gross.gw * .42, y, z);
      raum.traverse(o => { if (o.isMesh && o.material === matte) o.material = bauMat; });
      if (q >= 1) { bau = null; raum.traverse(o => { if (o.isMesh && o.material === bauMat) o.material = matte; }); }
    }
    if (rakete) { rakete.t += dt; const t = Math.max(0, rakete.t - 1.5); rakete.g.position.y = t * t * 2.2; rakete.fl.visible = t > 0; rakete.fl.scale.y = 1 + Math.sin(uhr * 40) * .2; if (t > 9) { sz.remove(rakete.g); rakete = null; } }

    // Ausschnitt so verschieben, dass offene Tafeln die Werkstatt nicht verdecken
    vR += (K.rand.r - vR) * Math.min(1, dt * 8); vU += (K.rand.u - vU) * Math.min(1, dt * 8);
    const b = ren.domElement.clientWidth, h = ren.domElement.clientHeight; cam.setViewOffset(b, h, vR / 2, vU / 2, b, h);
    const tk = STUFEN[G.stufe].takt; if (tk && (bau || bildNr++ % tk === 0)) ren.shadowMap.needsUpdate = true;
    kameraStellen(dt); ren.render(sz, cam);
  };
  const bauMat = schichten(new T.MeshStandardMaterial({ vertexColors: true, roughness: .72, side: T.DoubleSide }), 14); bauMat.clippingPlanes = [schnitt];
  W.info = () => ({ aufrufe: ren.info.render.calls, dreiecke: ren.info.render.triangles });
  W.bau = { T, F, form, netz, box, zyl, ring, kasten, baueMensch: w => { const m = baueMensch(w); sz && sz.remove(m.g); return m; }, leucht, ruhig, SPULEN };
  window.Welt = W;
})();

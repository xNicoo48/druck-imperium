// Die Welt um die Werkstatt: Nachbarschaft, Festwiese, Wetter, Passanten, Gäste-Kostüme und das Werkstatttier.
// Alles nur zum Ansehen. scene.js ruft Umwelt.bild in jedem Bild auf, die Regeln stehen in sim.js.
(function () {
  const { T, F, form, netz, box, zyl, ring, kasten, baueMensch, leucht, ruhig, SPULEN } = Welt.bau, U = {}, PI = Math.PI;
  const kugel = r => new T.SphereGeometry(r, 12, 8);
  const kegel = (r, h, s = 16) => new T.ConeGeometry(r, h, s), gr = (g, x, y, z) => g.scale(x, y, z);
  const ZEIT = {
    fruehling: { gras: 0x8fc866, weg: 0xd9c9a3, laub: [0xf6b3cd, 0xfbd7e4, 0x9fd06f] }, sommer: { gras: 0x74b552, weg: 0xdcc99c, laub: [0x4f9d4a, 0x62b256, 0x3f8a45] },
    herbst: { gras: 0xb7a552, weg: 0xcdb58a, laub: [0xe07a2c, 0xe0a42e, 0xbf4a2a] }, winter: { gras: 0xeaf1f6, weg: 0xc9d3dc, laub: [0xffffff, 0xf2f7fb, 0xe3edf4] },
  };
  const nachtlicht = new T.MeshBasicMaterial({ color: 0x6d8ba0 }), tagF = new T.Color(0x86a9bd), nachtF = new T.Color(0xffd68a);
  let sz = null, gruppe = null, key = '', leute = [], partikel = null, rakete = [], tier = null, tierKey = '', licht = 0;
  U.klicks = []; U.tierKlick = null; U.start = s => { sz = s; };

  // ---- Häuser. Vorderseite zeigt nach +z, Breite etwa 3,2. teile: Mauerwerk, fenster: leuchtet nachts
  const dach = (b, h, t) => { const s = new T.Shape([[-b / 2, 0], [b / 2, 0], [0, h]].map(p => new T.Vector2(...p))); return new T.ExtrudeGeometry(s, { depth: t, bevelEnabled: false }).translate(0, 0, -t / 2); };
  const BUNT = {
    'Café Lötkolben': [0xf2dcb8, 0x9c5a3c], 'Spieleladen Würfelglück': [0x9a86d6, 0x54408f], 'Stadtgärtnerei': [0xbfe3c4, 0x3f8f58], 'Fahrradladen Kette': [0xf0b254, 0x8a4a2a],
    'Modellbauclub': [0x8fb7e6, 0x2f5da8], 'Theater am Kanal': [0xe9d3a4, 0xa52a3a], 'Praxis Dr. Zahn': [0xf4f7f9, 0x2f9c95], 'Zirkus Fantasto': [0xd93a3a, 0xf4f1ea],
    wohnA: [0xe9a58c, 0x8a4038], wohnB: [0xf0d98a, 0x5c6b7a],
  };
  function haus(k, winter) {
    const [w, d] = BUNT[k], t = [], f = [], schnee = (b, h, tt, y) => winter && t.push([dach(b * .92, h * .92, tt * 1.02), 0xffffff, 0, y + h * .12, 0]);
    if (k === 'Zirkus Fantasto') {
      const n = 12; for (let i = 0; i < n; i++) { const a = [i / n * 2 * PI, 2 * PI / n]; t.push([new T.CylinderGeometry(1.5, 1.5, 1.3, 2, 1, true, ...a), i % 2 ? w : d, 0, .65], [new T.CylinderGeometry(.06, 1.75, 1.5, 2, 1, true, ...a), i % 2 ? d : w, 0, 2.05]); }
      t.push([zyl(.04, .8, 8), F.tinte, 0, 3.1], [box(.5, .28, .03), F.gelb, .27, 3.35], [box(.8, 1, .1), F.tinte, 0, .5, 1.47]); f.push([box(.66, .85, .12), 0, 0, .45, 1.48]);
      return { t, f };
    }
    const hoch = { 'Theater am Kanal': 2.5, 'Praxis Dr. Zahn': 1.9, wohnB: 2.5 }[k] || 2.1, flach = ['Praxis Dr. Zahn', 'Spieleladen Würfelglück', 'Modellbauclub'].includes(k);
    t.push([box(3, hoch, 2.3), w, 0, hoch / 2], [box(3.06, .16, 2.36), d, 0, .08]);
    if (flach) { t.push([box(3.2, .18, 2.5), winter ? 0xffffff : d, 0, hoch + .09]); } else { t.push([dach(3.5, 1.15, 2.7), d, 0, hoch]); schnee(3.5, 1.15, 2.7, hoch); t.push([box(.34, .8, .34), 0xa4584a, .9, hoch + .8, -.3]); }
    const fenster = (x, y, b = .6, h = .62) => { t.push([box(b + .14, h + .14, .05), F.weiss, x, y, 1.17]); f.push([box(b, h, .06), 0, x, y, 1.18]); t.push([box(.05, h, .07), F.weiss, x, y, 1.185]); };
    t.push([box(.66, 1.15, .07), d, 0, .58, 1.17], [kugel(.045), F.gelb, .2, .58, 1.22]);
    if (k === 'Café Lötkolben' || k === 'Fahrradladen Kette' || k === 'Spieleladen Würfelglück') for (let i = 0; i < 8; i++) t.push([box(.4, .06, .75), i % 2 ? F.weiss : d, -1.4 + i * .4, 1.42, 1.48, .42]);
    if (k !== 'Stadtgärtnerei') { fenster(-.95, .85, .7, .65); fenster(.95, .85, .7, .65); if (hoch > 2.3) { fenster(-.95, 1.85); fenster(0, 1.85); fenster(.95, 1.85); } }
    if (k === 'Café Lötkolben') t.push([zyl(.34, .5, 20, .42), F.weiss, -.5, hoch + 1.3, .6], [ring(.17, .05), F.weiss, 0, hoch + 1.3, .6], [zyl(.38, .04), 0x5a3420, -.5, hoch + 1.54, .6]);
    if (k === 'Spieleladen Würfelglück') t.push([kasten(.95, .95, .95, .1), F.weiss, 0, hoch + .68, 0, 0, .5], ...[[-.2, -.2], [.2, .2], [0, 0]].map(([a, b]) => [kugel(.08), F.tinte, Math.sin(.5) * .48 + a * Math.cos(.5), hoch + .68 + b, Math.cos(.5) * .48 - a * Math.sin(.5)]));
    if (k === 'Stadtgärtnerei') { f.push([box(1, 1.1, .05), 0, -.95, .95, 1.17], [box(1, 1.1, .05), 0, .95, .95, 1.17]); for (let i = 0; i < 5; i++) { const x = [-1.3, -.95, -.6, .7, 1.1][i]; t.push([zyl(.13, .2, 10, .16), 0xc8643c, x, .1, 1.6], [kugel(.18), [F.rosa, F.gelb, F.rot, F.lila, F.weiss][i], x, .33, 1.6]); } }
    if (k === 'Fahrradladen Kette') t.push(...[-.42, .42].map(x => [ring(.33, .05), F.tinte, x, hoch + .32, 1.42]), [box(.7, .06, .06), F.rot, 0, hoch + .48, 1.42], [box(.06, .4, .06), F.rot, .28, hoch + .45, 1.42]);
    if (k === 'Modellbauclub') t.push([zyl(.26, 1, 16), F.weiss, 0, hoch + .75], [kegel(.26, .5, 16), F.rot, 0, hoch + 1.5], ...[0, 1, 2].map(i => [box(.06, .4, .35), F.rot, Math.sin(i * 2.09) * .28, hoch + .4, Math.cos(i * 2.09) * .28, 0, i * 2.09]));
    if (k === 'Theater am Kanal') t.push(...[-1.35, -.48, .48, 1.35].map(x => [zyl(.1, hoch, 12), F.weiss, x, hoch / 2, 1.4]), [box(3.2, .2, .5), F.weiss, 0, hoch, 1.35], [kugel(.24), F.gelb, 0, hoch + .5, 1.4]);
    if (k === 'Praxis Dr. Zahn') t.push([kasten(.8, .5, .45, .12), 0xffffff, 0, hoch + .78], [kegel(.16, .42, 10), 0xffffff, -.22, hoch + .4, 0, PI], [kegel(.16, .42, 10), 0xffffff, .22, hoch + .4, 0, PI]);
    return { t, f };
  }
  const baum = (x, z, zeit, g = 1, tanne) => {
    const l = ZEIT[zeit].laub, y = -.45, i = Math.abs(Math.round(x * 3 + z * 7)) % 3;
    if (tanne) return [[zyl(.1 * g, .5 * g, 8), 0x7a5234, x, y + .25 * g, z], ...[0, 1, 2].flatMap(n => [[kegel((.8 - n * .2) * g, .9 * g, 12), 0x3b7d52, x, y + (.8 + n * .5) * g, z], ...(zeit === 'winter' ? [[kegel((.55 - n * .15) * g, .55 * g, 12), 0xffffff, x, y + (1.02 + n * .5) * g, z]] : [])])];
    return [[zyl(.1 * g, 1.1 * g, 8), 0x8a5f3c, x, y + .55 * g, z], [kugel(.62 * g), l[i], x, y + 1.45 * g, z], [kugel(.45 * g), l[(i + 1) % 3], x + .42 * g, y + 1.2 * g, z + .15], [kugel(.42 * g), l[(i + 2) % 3], x - .4 * g, y + 1.25 * g, z + .1]];
  };

  // ---- Festwiese vor der Werkstatt. Mitte bei x, z; y ist der Boden
  const herz = s => { const h = new T.Shape(); h.moveTo(0, -.9); h.bezierCurveTo(-1.5, .1, -.8, 1.1, 0, .45); h.bezierCurveTo(.8, 1.1, 1.5, .1, 0, -.9); return new T.ExtrudeGeometry(h, { depth: .3, bevelEnabled: false }).scale(s, s, s).translate(0, 0, -.15 * s); };
  const SEG = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'], SEGORT = { a: [0, 1, 0], g: [0, .5, 0], d: [0, 0, 0], f: [-.28, .75, 1], b: [.28, .75, 1], e: [-.28, .25, 1], c: [.28, .25, 1] };
  const kuerbis = (x, y, z, s, t, l) => { for (let i = 0; i < 6; i++) t.push([gr(kugel(.3 * s), .62, .8, 1), i % 2 ? 0xf08a24 : 0xe2761b, x + Math.sin(i * 1.05) * .13 * s, y + .22 * s, z + Math.cos(i * 1.05) * .13 * s, 0, i * 1.05]); t.push([zyl(.04 * s, .16 * s, 8), 0x5d8a3a, x, y + .5 * s, z]); if (l) { for (const a of [-.14, .14]) l.push([kegel(.075 * s, .13 * s, 3), 0xffd23e, x + a * s, y + .29 * s, z + .41 * s]); l.push([box(.3 * s, .06 * s, .04), 0xffd23e, x, y + .14 * s, z + .41 * s]); } };
  const geschenk = (x, y, z, s, a, b) => [[box(s, s * .8, s), a, x, y + s * .4, z], [box(s * 1.03, s * .82, s * .2), b, x, y + s * .4, z], [box(s * .2, s * .82, s * 1.03), b, x, y + s * .4, z], [ring(s * .16, s * .05), b, x, y + s * .95, z]];
  const DEKO = {
    neujahr(x, y, z, t, l, f) { [...String(f.jahr)].forEach((c, i) => { for (const s of SEG[+c]) { const [a, b, q] = SEGORT[s]; l.push([q ? box(.16, .62, .16) : box(.62, .16, .16), [0xffc53d, 0xff8a3d][i % 2], x - 1.65 + i * 1.1 + a, y + .35 + b * 1.25, z]); } t.push([box(.9, .2, .5), F.tinte, x - 1.65 + i * 1.1, y + .1, z]); }); },
    valentin(x, y, z, t) { [[0, 1.5, .8, F.rot], [-1.5, 1.1, .5, F.rosa], [1.5, 1.2, .55, F.rosa], [-2.5, .8, .34, F.rot], [2.5, .85, .36, F.rot]].forEach(([a, h, s, c]) => t.push([zyl(.04, h, 8), F.weiss, x + a, y + h / 2, z], [herz(s), c, x + a, y + h + s * .5, z])); },
    ostern(x, y, z, t) { const c = [F.rosa, F.gelb, F.tuerkis, F.lila, F.heiss, F.blau]; for (let i = 0; i < 9; i++) { const a = -2.6 + i * .65, s = .22 + i % 3 * .07; t.push([gr(kugel(s), 1, 1.35, 1), c[i % 6], x + a, y + s * 1.25, z + (i % 2 ? .5 : -.3)], [zyl(s * 1.01, .07, 18), F.weiss, x + a, y + s * 1.3, z + (i % 2 ? .5 : -.3)]); }
      t.push([gr(kugel(.4), 1, 1.15, .9), 0xc99b6d, x, y + .45, z - 1], [kugel(.27), 0xc99b6d, x, y + 1.05, z - .95], ...[-.11, .11].flatMap(a => [[gr(kugel(.09), 1, 3.4, .6), 0xc99b6d, x + a, y + 1.5, z - 1], [kugel(.035), F.tinte, x + a, y + 1.1, z - .71]]), [kugel(.05), F.rosa, x, y + 1.01, z - .68]); },
    mai(x, y, z, t) { t.push([zyl(.08, 4, 12), F.weiss, x, y + 2, z]); for (let i = 0; i < 9; i++) t.push([zyl(.085, .16, 12), F.blau, x, y + .3 + i * .42, z]); t.push([ring(.62, .09), 0x4f9d4a, x, y + 3.2, z, PI / 2]); for (let i = 0; i < 8; i++) { const a = i / 8 * 2 * PI; t.push([box(.06, 1.1, .02), SPULEN[i % 8], x + Math.cos(a) * .62, y + 2.6, z + Math.sin(a) * .62], [kugel(.09), SPULEN[(i + 3) % 8], x + Math.cos(a) * .62, y + 3.26, z + Math.sin(a) * .62]); } t.push([box(2.2, .1, .5), F.holz, x + 2.2, y + .4, z], [box(.1, .4, .45), F.tinte, x + 1.4, y + .2, z], [box(.1, .4, .45), F.tinte, x + 3, y + .2, z]); },
    sommerfest(x, y, z, t, l) { for (const a of [-1, 1]) for (const b of [-.8, .8]) t.push([zyl(.05, 1.7, 8), F.weiss, x - 1.4 + a, y + .85, z + b]); for (let i = 0; i < 4; i++) t.push([new T.CylinderGeometry(.05, 1.75, .8, 1, 1, true, i * PI / 2 + PI / 4, PI / 2), i % 2 ? F.weiss : F.rot, x - 1.4, y + 2.1, z]); t.push([box(1.7, .1, .7), F.holz, x - 1.4, y + .75, z], [zyl(.16, .3, 12), F.gelb, x - 1.8, y + .95, z], [zyl(.16, .3, 12), F.tuerkis, x - 1.1, y + .95, z]);
      for (const a of [.6, 3.4]) t.push([zyl(.05, 2.2, 8), F.holz, x + a, y + 1.1, z]); for (let i = 0; i < 6; i++) l.push([gr(kugel(.17), 1, 1.15, 1), [0xff7a59, 0xffd23e, 0x7fe0c8][i % 3], x + .85 + i * .46, y + 2.05 - Math.sin((i + .5) / 6 * PI) * .35, z]); },
    ernte(x, y, z, t) { [[-1.5, 0, 0], [-.3, 0, 0], [-.9, .6, 0]].forEach(([a, b]) => t.push([zyl(.42, 1, 18), 0xe2bd55, x + a, y + .42 + b * 1.15, z, PI / 2], [ring(.28, .03), 0xb98f35, x + a, y + .42 + b * 1.15, z + .5])); [[.9, .3, 1.1], [1.7, -.2, .8], [2.3, .4, 1]].forEach(([a, b, s]) => kuerbis(x + a, y, z + b, s, t)); t.push([zyl(.05, 1.7, 8), F.holz, x - 2.7, y + .85, z], [box(1.1, .08, .08), F.holz, x - 2.7, y + 1.15, z], [box(.5, .6, .25), F.blau, x - 2.7, y + 1, z], [kugel(.22), 0xf0d08a, x - 2.7, y + 1.55, z], [kegel(.33, .4), F.heiss, x - 2.7, y + 1.85, z]); },
    halloween(x, y, z, t, l) { [[-2.2, 0, 1.3], [-.9, .3, 1], [.5, -.1, 1.7], [1.9, .3, 1.1], [2.9, 0, .8]].forEach(([a, b, s]) => kuerbis(x + a, y, z + b, s, t, l)); [[-1.5, .7], [1.2, .9]].forEach(([a, h]) => t.push([box(.55, h, .14), 0x8d98a5, x + a, y + h / 2, z - .9], [zyl(.275, .14, 20), 0x8d98a5, x + a, y + h, z - .9, PI / 2])); },
    weihnacht(x, y, z, t, l) { t.push([zyl(.18, .5, 10), 0x7a5234, x, y + .25, z]); for (let n = 0; n < 4; n++) { const r = 1.35 - n * .3, h = y + .95 + n * .72; t.push([kegel(r, 1.1, 20), 0x2f7a4c, x, h, z]); for (let i = 0; i < 9 - n * 2; i++) { const a = i / (9 - n * 2) * 2 * PI + n; l.push([kugel(.08), [0xffd23e, 0xff5c5c, 0x6fc8ff][i % 3], x + Math.cos(a) * r * .93, h - .46, z + Math.sin(a) * r * .93]); } } l.push([kugel(.2), 0xffd23e, x, y + 3.75, z]);
      t.push(...geschenk(x - 1.9, y, z + .4, .6, F.rot, F.gelb), ...geschenk(x - 2.6, y, z - .1, .45, F.tuerkis, F.weiss), ...geschenk(x + 1.8, y, z + .5, .7, F.blau, F.weiss), ...geschenk(x + 2.6, y, z, .42, F.lila, F.gelb)); },
    // Ohne Fest gehört die Wiese der Jahreszeit
    winter(x, y, z, t) { t.push([kugel(.6), 0xffffff, x, y + .5, z], [kugel(.44), 0xffffff, x, y + 1.25, z], [kugel(.3), 0xffffff, x, y + 1.8, z], [kegel(.06, .35, 8), F.heiss, x, y + 1.8, z + .42, PI / 2], ...[-.1, .1].map(a => [kugel(.04), F.tinte, x + a, y + 1.9, z + .27]), [zyl(.3, .05), F.tinte, x, y + 2.03, z], [zyl(.2, .32), F.tinte, x, y + 2.2, z], [ring(.3, .08), F.rot, x, y + 1.53, z, PI / 2], [box(.9, .05, .05), 0x7a5234, x + .7, y + 1.4, z, 0, 0, .5], [box(.9, .05, .05), 0x7a5234, x - .7, y + 1.4, z, 0, 0, -.5], [gr(kugel(1), 1.5, .2, .8), 0xffffff, x + 2.5, y, z]); },
    fruehling(x, y, z, t) { for (let i = 0; i < 16; i++) { const a = -2.8 + i * .37, b = Math.sin(i * 2.4) * .7; t.push([zyl(.025, .34, 6), 0x4f9d4a, x + a, y + .17, z + b], [gr(kugel(.11), 1, 1.25, 1), [F.rot, F.gelb, F.rosa, F.lila][i % 4], x + a, y + .42, z + b]); } },
    sommer(x, y, z, t) { t.push([box(1.9, .03, 1.5), F.rot, x, y + .02, z], [box(1.9, .035, .25), F.weiss, x, y + .02, z], [box(.25, .035, 1.5), F.weiss, x, y + .02, z], [kasten(.55, .35, .4, .05), F.holz, x - .5, y + .2, z - .3], [kugel(.17), 0x3f8a45, x + .4, y + .2, z], [kugel(.22), F.gelb, x + 2.2, y + .22, z + .3]); for (let i = 0; i < 5; i++) { const a = -3 + i * .3; t.push([zyl(.03, 1.1 + i % 2 * .3, 6), 0x4f9d4a, x + a, y + .6, z - .4], [zyl(.24, .05, 14), F.gelb, x + a, y + 1.15 + i % 2 * .3, z - .36, 1.2], [zyl(.12, .07, 12), 0x6b3e22, x + a, y + 1.16 + i % 2 * .3, z - .34, 1.2]); } },
    herbst(x, y, z, t) { const l = ZEIT.herbst.laub; for (let i = 0; i < 46; i++) { const r = Math.sqrt(i / 46) * 1.15, a = i * 2.4; t.push([box(.26, .05, .2), l[i % 3], x - .6 + Math.cos(a) * r, y + .06 + (1.15 - r) * .5, z + Math.sin(a) * r * .8, i, i * 2, i * .5]); } t.push([zyl(.035, 1.7, 8), F.holz, x + .9, y + .8, z, 0, 0, -.35], [box(.6, .06, .3), F.heiss, x + 1.2, y + .08, z]); kuerbis(x + 2.3, y, z, .9, t); },
  };

  function baue(s, r, G, zeit, fest, hoch) {
    if (gruppe) { sz.remove(gruppe); gruppe.traverse(o => o.isMesh && o.geometry.dispose()); }
    gruppe = new T.Group(); U.klicks.length = 0; const P = ZEIT[zeit], t = [], f = [], l = [], winter = zeit === 'winter';
    const xl = G.gx - G.gw / 2, xr = G.gx + G.gw / 2, zb = G.mz - G.gt / 2, zv = G.mz + G.gt / 2, y = -.47, b = xr - xl + 9.5;
    U.mass = { xl, xr, zb, zv, r };
    const platte = (x, z, w, d, c, h = .3, o = y) => t.push([box(w, h, d), c, x, o - h / 2, z]);
    platte(xr - b / 2 + .6, zb - 4.9, b + 1.2, 8.2, P.gras); platte(xl - 4.9, (zb - .8 + zv + 5) / 2, 8.2, zv + 5 - zb + .8, P.gras); platte(xr - (xr - xl + .8) / 2 + .6, zv + 2.9, xr - xl + 2, 4.2, P.gras);
    // Straße hinten und links, Spazierweg vorn
    const st = winter ? 0x8f9ba8 : 0x66727f, N = y + .02;
    platte(xr - b / 2 + .6, zb - 1.9, b + 1.2, 1.7, st, .04, N + .01); platte(xl - 1.9, (zb + zv + 4) / 2, 1.7, zv - zb + 6, st, .04, N + .012); platte(xr - (xr - xl) / 2, zv + 1.6, xr - xl + 2.4, 1, P.weg, .04, N + .01);
    for (let x = xr - .4; x > xl - 1; x -= 1.5) t.push([box(.7, .02, .09), F.weiss, x, N + .02, zb - 1.9]); for (let z = zb; z < zv + 4; z += 1.5) t.push([box(.09, .02, .7), F.weiss, xl - 1.9, N + .02, z]);
    // Zehn Grundstücke: fünf hinten, fünf links. Ein Laden zieht ein, sobald du ihn das erste Mal beliefert hast.
    const k = ['wohnA', ...Object.keys(Sim.STAMM).slice(0, 4), 'wohnB', ...Object.keys(Sim.STAMM).slice(4)], dx = G.gw / 5, dz = G.gt / 5;
    k.forEach((n, i) => {
      const hinten = i < 5, x = hinten ? xl + dx * (i + .5) + .6 : xl - 5.1, z = hinten ? zb - 5.1 : zb + dz * (i - 5 + .5) + .3, g = Math.min(1.25, (hinten ? dx : dz) / 3.6), da = n.startsWith('wohn') || s.stamm[n];
      if (!da) { t.push(...baum(x, z, zeit, 1.1, i % 3 === 1), ...[-1, 0, 1].flatMap(a => hinten ? [[box(.9, .07, .05), F.weiss, x + a * .9, y + .32, z + 1.6], [box(.08, .45, .07), F.weiss, x + a * .9, y + .2, z + 1.6]] : [[box(.05, .07, .9), F.weiss, x + 1.6, y + .32, z + a * .9], [box(.07, .45, .08), F.weiss, x + 1.6, y + .2, z + a * .9]])); return; }
      const h = haus(n, winter), m = new T.Group(); m.add(netz(form(h.t), undefined, false), new T.Mesh(form(h.f), nachtlicht)); m.position.set(x, y, z); m.rotation.y = hinten ? 0 : PI / 2; m.scale.setScalar(g); m.userData.neu = n; gruppe.add(m);
      if (Sim.STAMM[n]) { const q = new T.Mesh(box(3.2, 3, 2.8)); q.position.y = 1.5; q.visible = false; q.userData = { stamm: n }; m.add(q); U.klicks.push(q); }
      t.push(...(hinten ? baum(x + dx * .5, z - .9, zeit, .7, i % 2) : baum(x - .9, z + dz * .5, zeit, .7, i % 2)));
    });
    t.push(...baum(xl - 5.2, zb - 5.2, zeit, 1.5, true));
    // Straßenlaternen
    for (const [x, z] of [[xl + G.gw * .2, zb - 3], [xl + G.gw * .6, zb - 3], [xr - .6, zb - 3], [xl - 3, zb + G.gt * .25], [xl - 3, zb + G.gt * .75], [xr - .8, zv + 2.6], [xl + .6, zv + 2.6]]) { t.push([zyl(.05, 2, 8), F.tinte, x, y + 1, z], [kegel(.24, .18, 10), F.tinte, x, y + 2.28, z]); f.push([kugel(.15), 0, x, y + 2.1, z]); }
    // Festwiese: in der Mitte, was gerade dran ist, außen Bäume
    const mx = (xl + xr) / 2 + G.gw * (hoch ? .24 : -.14), mz = zv + 3.5, h = [], hl = []; DEKO[fest ? fest.id : zeit](mx, y, mz, h, hl, fest); t.push(...h, ...baum(xl - 1 + 2.1, mz + .5, zeit, .9), ...baum(xr - .2, mz + .6, zeit, .8, true)); l.push(...hl);
    gruppe.add(netz(form(t), undefined, false), new T.Mesh(form(f), nachtlicht)); if (l.length) gruppe.add(new T.Mesh(form(l), leucht)); sz.add(gruppe);
    for (const p of leute) sz.remove(p.g); leute = [0, 1, 2].map(i => { const m = baueMensch({ art: 'kunde', id: 11 + i * 3 }), q = netz(form([[zyl(.02, .9, 6), F.tinte, .22, 1.35], [new T.SphereGeometry(.62, 14, 6, 0, 2 * PI, 0, 1.25), [F.rot, F.blau, F.gelb][i], .1, 1.45]]), undefined, false); m.g.add(q); Object.assign(m, { schirm: q, weg: i, p: i * .31, v: (i % 2 ? -1 : 1) * (.55 + i * .07) }); return m; });
  }

  // ---- Passanten: zwei auf dem Weg vorn, eine Person an der Straße hinten. Nachts sind sie zu Hause.
  function gehe(dt, uhr, nacht, nass) {
    const { xl, xr, zb, zv } = U.mass, lang = xr - xl;
    for (const p of leute) {
      p.p += p.v * dt / lang; if (p.p > 1) { p.p = 1; p.v = -p.v; p.ruht = 3 + p.weg * 4; } if (p.p < 0) { p.p = 0; p.v = -p.v; p.ruht = 5 + p.weg * 3; }
      const halt = (p.ruht = Math.max(0, (p.ruht || 0) - dt)) > 0; if (halt) p.p -= p.v * dt / lang; p.p = Math.min(1, Math.max(0, p.p));
      const rand = Math.min(1, Math.min(p.p, 1 - p.p) * lang / 1.2), g = Math.max(.001, rand); p.g.visible = nacht < .6 && rand > .03; p.g.scale.setScalar(g); p.schirm.visible = nass;
      p.g.position.set(xl + p.p * lang, -.45 + (halt ? 0 : Math.abs(Math.sin(uhr * 7 + p.weg)) * .035), p.weg < 2 ? zv + 1.45 + p.weg * .35 : zb - 2.9); p.g.rotation.y = p.v > 0 ? PI / 2 : -PI / 2;
      p.l.rotation.x = halt ? 0 : Math.sin(uhr * 7 + p.weg) * .55; p.r.rotation.x = -p.l.rotation.x;
    }
  }

  // ---- Niederschlag und fliegende Blätter, nie in der Werkstatt selbst
  const ART = { regen: { g: box(.02, .5, .02), v: 10, f: [0xbfe2ff], n: 190 }, schnee: { g: box(.085, .085, .085), v: .9, f: [0xffffff], n: 170 }, bluete: { g: box(.12, .02, .1), v: .5, f: [0xf9c3d8, 0xffe3ee], n: 60 }, laub: { g: box(.17, .02, .13), v: .8, f: ZEIT.herbst.laub, n: 60 } };
  const M = new T.Matrix4(), V = new T.Vector3(), Q = new T.Quaternion(), E = new T.Euler(), S1 = new T.Vector3(1, 1, 1), C = new T.Color();
  function ort(p, neu) { const { xl, xr, zb, zv, r } = U.mass; do { p.x = xl - 8 + Math.random() * (xr - xl + 9); p.z = zb - 8 + Math.random() * (zv - zb + 13); } while (p.x > r.links - .4 && p.x < r.x1 + .4 && p.z > r.z0 - .4 && p.z < r.z1 + .4); p.y = neu ? Math.random() * 9 : 8 + Math.random() * 1.5; p.d = Math.random() * 6; }
  function niederschlag(art, dt, uhr, stufe) {
    const a = ruhig ? null : ART[art];
    if (partikel && partikel.art !== art) { sz.remove(partikel.m); partikel.m.dispose(); partikel = null; } if (!a) return;
    if (!partikel) { const m = new T.InstancedMesh(a.g, new T.MeshBasicMaterial({ color: 0xffffff, transparent: art === 'regen', opacity: art === 'regen' ? .6 : 1 }), a.n); m.frustumCulled = false; partikel = { art, m, l: Array.from({ length: a.n }, (_, i) => { const p = {}; ort(p, true); m.setColorAt(i, C.set(a.f[i % a.f.length])); return p; }) }; sz.add(m); }
    const n = partikel.m.count = stufe > 1 ? a.n >> 1 : a.n, weht = art === 'bluete' || art === 'laub', { r } = U.mass;
    for (let i = 0; i < n; i++) { const p = partikel.l[i]; p.y -= a.v * dt; if (art === 'schnee') p.x += Math.sin(uhr + p.d) * dt * .25; if (weht) { p.x += dt * 1.1; p.z += Math.sin(uhr * 1.3 + p.d) * dt * .6; }
      if (p.y < -.45 || (p.x > r.links - .3 && p.x < r.x1 + .3 && p.z > r.z0 - .3 && p.z < r.z1 + .3)) ort(p); partikel.m.setMatrixAt(i, M.compose(V.set(p.x, p.y, p.z), weht ? Q.setFromEuler(E.set(uhr * 1.5 + p.d, p.d, uhr + p.d)) : Q.identity(), S1)); }
    partikel.m.instanceMatrix.needsUpdate = true;
  }

  // ---- Silvesterraketen: nachts hinter den Häusern, in aller Ruhe
  let funken = null, naechste = 1;
  function feuerwerk(an, dt) {
    if (!funken) { if (!an || ruhig) return; funken = new T.InstancedMesh(kugel(.1), new T.MeshBasicMaterial(), 150); funken.frustumCulled = false; funken.l = []; funken.setColorAt(0, C.set(0xffffff)); sz.add(funken); }
    const { xl, xr, zb } = U.mass;
    if (an && (naechste -= dt) <= 0 && funken.l.length < 110) { naechste = 1.6 + Math.random() * 2; const x = xl + Math.random() * (xr - xl), y = 5 + Math.random() * 3, z = zb - 5 - Math.random() * 3, c = SPULEN[Math.random() * 8 | 0]; for (let i = 0; i < 36; i++) { const a = Math.acos(1 - 2 * (i + .5) / 36), b = i * 2.4; funken.l.push({ x, y, z, vx: Math.sin(a) * Math.cos(b) * 2.3, vy: Math.cos(a) * 2.3, vz: Math.sin(a) * Math.sin(b) * 2.3, t: 1.9, c: i % 5 ? c : 0xffffff }); } }
    funken.l = funken.l.filter(p => (p.t -= dt) > 0); funken.count = funken.l.length; funken.visible = funken.count > 0;
    funken.l.forEach((p, i) => { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= 1 - dt * .9; p.vz *= 1 - dt * .9; p.vy = p.vy * (1 - dt * .9) - dt * .8; const g = Math.min(1, p.t); funken.setMatrixAt(i, M.compose(V.set(p.x, p.y, p.z), Q.identity(), S1.clone().multiplyScalar(g))); funken.setColorAt(i, C.set(p.c)); });
    if (funken.count) { funken.instanceMatrix.needsUpdate = true; funken.instanceColor.needsUpdate = true; }
  }

  // ---- Werkstatttier
  const farbe = (f, v) => f && Sim.FARBEN[f] ? Sim.FARBEN[f].f : v;
  U.baueTier = t => {
    const g = new T.Group(), k = farbe(t.koerper, '#ffc53d'), c = farbe(t.kette, '#1c2b3f'), a = farbe(t.augen, '#7fe9ff');
    g.add(netz(form([[kasten(.5, .34, .46, .1), k, 0, .33, 0], ...[-1, 1].flatMap(q => [[kasten(.13, .2, .52, .06), c, q * .27, .12, 0], [zyl(.045, .15, 10), F.hell, q * .27, .12, .15, 0, 0, PI / 2], [zyl(.045, .15, 10), F.hell, q * .27, .12, -.15, 0, 0, PI / 2]]), [box(.2, .07, .02), F.weiss, 0, .3, .235], [ring(.06, .02), F.hell, 0, .4, -.25, 0, PI / 2], [ring(.06, .02), F.hell, 0, .45, -.3, 0, PI / 2], [kugel(.05), k, 0, .5, -.34]])));
    const kopf = new T.Group(); kopf.position.set(0, .5, .06); kopf.add(netz(form([[kasten(.46, .36, .36, .1), k, 0, .2, 0], [kasten(.38, .25, .05, .05), F.tinte, 0, .2, .175], [zyl(.015, .16, 8), F.hell, -.12, .44, 0, 0, 0, .25], [kugel(.045), c, -.14, .53, 0], ...[-1, 1].map(q => [zyl(.07, .05, 14), c, q * .245, .2, 0, 0, 0, PI / 2])])));
    const auf = new T.Mesh(form([[gr(kugel(.05), 1, 1.35, .4), a, -.085, .22, .205], [gr(kugel(.05), 1, 1.35, .4), a, .085, .22, .205], [box(.08, .018, .01), a, 0, .115, .205]]), leucht), zu = new T.Mesh(form([[box(.09, .018, .01), a, -.085, .2, .205], [box(.09, .018, .01), a, .085, .2, .205]]), leucht); zu.visible = false; kopf.add(auf, zu); g.add(kopf);
    return { g, kopf, auf, zu };
  };
  U.herz = () => netz(form([[herz(.16), F.rosa]]), leucht, false);
  function bewegeTier(s, dt, uhr, nacht) {
    const k = Sim.tierDa() ? [s.tier.koerper, s.tier.kette, s.tier.augen].join() : ''; if (k !== tierKey) { const alt = tier; if (tier) { sz.remove(tier.g); tier = null; U.tierKlick = null; } tierKey = k; if (k || Sim.tierDa()) { tier = Object.assign(U.baueTier(s.tier), alt ? { x: alt.x, z: alt.z } : { x: null }); tier.herz = U.herz(); tier.herz.visible = false; tier.g.add(tier.herz); const q = new T.Mesh(box(1.1, 1.3, 1.1)); q.position.y = .6; q.visible = false; q.userData = { tier: 1 }; tier.g.add(q); U.tierKlick = q; tier.g.scale.setScalar(1.25); sz.add(tier.g); } }
    if (!tier) return; const r = U.mass.r, heim = [r.x0 + 1.5, r.z1 - .55], t = tier; if (t.x == null || t.x > r.gang || Math.abs(t.z - heim[1]) > 3) { t.x = heim[0]; t.z = heim[1]; t.ziel = null; t.pause = 2; }
    const schlaeft = nacht > .55 && !(t.freut > 0); if (schlaeft) t.ziel = Math.hypot(t.x - heim[0], t.z - heim[1]) > .1 ? heim : null;
    // Es bleibt auf dem Streifen ganz vorn, wo sonst niemand läuft, und wartet, wenn doch jemand kommt
    else if (!t.ziel && (t.pause = (t.pause || 0) - dt) <= 0) { t.ziel = [r.x0 + 1.5 + Math.random() * Math.max(1, r.gang - r.x0 - 3.2), r.z1 - .75 + Math.random() * .35]; t.pause = 3 + Math.random() * 7; }
    const eng = s.team.concat(s.bots).some(w => Math.hypot(w.x - t.x, w.z - t.z) < .9), faehrt = t.ziel && !eng && !(t.freut > 0) && !ruhig; let dir = .6;
    if (faehrt) { const dx = t.ziel[0] - t.x, dz = t.ziel[1] - t.z, d = Math.hypot(dx, dz), v = Math.min(d, dt * .7); dir = Math.atan2(dx, dz); if (d < .05) t.ziel = null; else { t.x += dx / d * v; t.z += dz / d * v; } } else if (ruhig) t.ziel = null;
    let q = dir - t.g.rotation.y; q = Math.atan2(Math.sin(q), Math.cos(q)); t.g.rotation.y += q * Math.min(1, dt * 5);
    t.freut = Math.max(0, (t.freut || 0) - dt); const hopp = t.freut > 0 && !ruhig ? Math.abs(Math.sin(t.freut * 7)) * .22 : 0;
    t.g.position.set(t.x, .02 + hopp, t.z); t.kopf.rotation.y = schlaeft || faehrt ? 0 : Math.sin(uhr * .7) * .45; t.kopf.rotation.x = schlaeft ? .3 : 0; t.auf.visible = !schlaeft && uhr % 4.3 > .14; t.zu.visible = !t.auf.visible;
    t.herz.visible = t.freut > 0; t.herz.position.y = 1.35 + (1.6 - t.freut) * .3; t.herz.rotation.y = uhr * 2 - t.g.rotation.y;
  }
  U.freu = () => { if (tier) tier.freut = 1.6; };
  U.tierOrt = () => tier && { x: tier.x, y: 1.3, z: tier.z };

  // ---- Kostüme der besonderen Gäste, auf den Kopf und die Schultern einer normalen Figur gesetzt
  const KOSTUEM = {
    astro: () => [[kugel(.27), 0xdfe7ee, 0, 1.17, -.03], [gr(kugel(.2), 1, .8, .6), 0xd99a2b, 0, 1.18, .14], [kasten(.34, .44, .16, .04), 0xdfe7ee, 0, .8, -.22]],
    koch: () => [[zyl(.19, .16), 0xffffff, 0, 1.37], [kugel(.17), 0xffffff, -.08, 1.53], [kugel(.17), 0xffffff, .1, 1.53], [kugel(.15), 0xffffff, 0, 1.58, .05], [box(.26, .42, .03), 0xffffff, 0, .68, .18]],
    musik: () => [[zyl(.28, .03), 0x6b4226, 0, 1.3], [zyl(.17, .17), 0x6b4226, 0, 1.38], [zyl(.16, .1, 20), 0xc77a35, -.02, .72, .26, PI / 2], [zyl(.12, .1, 20), 0xc77a35, .15, .86, .26, PI / 2], [box(.5, .05, .04), 0x6b4226, .36, 1, .27, 0, 0, .65]],
    erfinder: () => [[kugel(.13), 0xf4f1ea, -.17, 1.26], [kugel(.13), 0xf4f1ea, .17, 1.26], [kugel(.12), 0xf4f1ea, 0, 1.36, -.06], ...[-.07, .07].map(a => [ring(.055, .014), F.tinte, a, 1.2, .17])],
    oma: () => [[kugel(.14), 0xe3e6ea, 0, 1.43, -.06], [new T.SphereGeometry(.19, 16, 10, 0, 6.29, 0, 1.5), 0xe3e6ea, 0, 1.2, -.02], ...[-.07, .07].map(a => [ring(.05, .012), F.gelb, a, 1.18, .17]), [box(.3, .22, .14), F.lila, .34, .6, .1]],
    kapitaen: () => [[zyl(.2, .1, 20, .24), 0xffffff, 0, 1.36], [zyl(.2, .05), F.tinte, 0, 1.3], [box(.24, .02, .14), F.tinte, 0, 1.28, .2], [gr(kugel(.14), 1, .9, .6), 0xffffff, 0, 1.06, .12], [kugel(.03), F.gelb, 0, 1.36, .22]],
    zauber: () => [[zyl(.3, .03), F.tinte, 0, 1.31], [zyl(.18, .36), F.tinte, 0, 1.5], [zyl(.185, .07), F.rot, 0, 1.36], [box(.03, .4, .03), F.tinte, .25, 1, .36, .5], [box(.035, .08, .035), 0xffffff, .25, 1.18, .46, .5]],
    detektiv: () => [[new T.SphereGeometry(.21, 16, 10, 0, 6.29, 0, 1.5), 0xa9855a, 0, 1.22], [box(.22, .02, .16), 0xa9855a, 0, 1.24, .2], [box(.22, .02, .16), 0xa9855a, 0, 1.24, -.2], [ring(.1, .02), F.tinte, .24, 1.02, .38], [zyl(.018, .16, 8), F.tinte, .24, .86, .38]],
  };
  U.kostuem = id => KOSTUEM[id] ? netz(form(KOSTUEM[id]())) : null;
  // Kulisse für die Dankesfotos: das Haus des Kunden, sonst ein Wohnhaus
  U.haus = k => { const h = haus(BUNT[k] ? k : 'wohnA', false), m = new T.Group(); m.add(netz(form(h.t)), new T.Mesh(form(h.f), nachtlicht)); return m; };
  U.baum = (x, z, zeit, g) => netz(form(baum(x, z, zeit, g).map(a => { const b = a.slice(); b[3] += .45; return b; })));

  // grau: wie trüb es gerade ist, 0 bis 1. scene.js dämpft damit Himmel und Sonne.
  U.grau = 0;
  U.bild = (s, dt, uhr, nacht, r, G, stufe, lebt, hoch) => {
    const zeit = Sim.jahreszeit(), fest = Sim.fest(), w = Sim.wetter(), k = [hoch, s.ort, G.gw, G.gx, zeit, fest && fest.id + fest.jahr, Object.keys(Sim.STAMM).filter(n => s.stamm[n]).length].join();
    if (k !== key) { key = k; baue(s, r, G, zeit, fest, hoch); if (partikel) { sz.remove(partikel.m); partikel.m.dispose(); partikel = null; } }
    U.grau += ({ regen: 1, wolken: .55, schnee: .5 }[w] || 0) > U.grau ? Math.min(dt * .3, ({ regen: 1, wolken: .55, schnee: .5 }[w] || 0) - U.grau) : -Math.min(dt * .3, U.grau - ({ regen: 1, wolken: .55, schnee: .5 }[w] || 0));
    nachtlicht.color.copy(tagF).lerp(nachtF, Math.min(1, nacht * 1.3 + U.grau * .25)); const d = ruhig || !lebt ? 0 : dt;
    gehe(d, uhr, nacht, w === 'regen'); niederschlag(w, d, uhr, stufe); feuerwerk(!!fest && fest.id === 'neujahr' && nacht > .5, d); bewegeTier(s, d, uhr, nacht);
  };
  window.Umwelt = U;
})();

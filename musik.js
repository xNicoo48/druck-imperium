// Ruhige Lo-fi-Musik: sechs kleine Lieder, alles im Browser erzeugt, keine Tondateien.
// klang.js ruft Musik.takt in jedem Bild auf und gibt den Ausgang vor. Neue Lieder einfach unten an LIEDER anhängen.
(function () {
  const ART = { m7: [3, 7, 10], m9: [3, 7, 10, 14], maj7: [4, 7, 11], maj9: [4, 7, 11, 14], 13: [4, 10, 14, 21] };
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, hz = n => 440 * Math.pow(2, (n - 69) / 12);
  const halb = t => NOTE[t[0]] + (t[1] === '#' ? 1 : t[1] === 'b' ? -1 : 0);
  // „Fm9“ wird zu Basston und Griff in der Mitte der Tastatur
  const griff = a => { const [, r, k] = a.match(/^([A-G][#b]?)(.+)$/), g = halb(r), b = 33 + (g + 3) % 12; return { bass: b < 36 ? b + 12 : b, toene: ART[k].map(x => 55 + (g + x + 5) % 12).sort((x, y) => x - y) }; };
  // Acht Achtel je Takt: Ton, „-“ hält, „.“ schweigt
  const melodie = t => { const n = []; t.replace(/\|/g, ' ').trim().split(/\s+/).forEach((x, i) => { if (x === '-') { if (n.length) n[n.length - 1].l++; } else if (x !== '.') n.push({ i, l: 1, n: 12 + halb(x) + 12 * x.slice(-1) }); }); return n; };
  const LIEDER = [
    { n: 'Erste Schicht', bpm: 74, stimme: 'piano', trommel: 0, a: 'Fmaj9 Em7 Dm9 Cmaj9', b: 'Am9 Dm9 G13 Cmaj9',
      ma: 'A4 . C5 E5 - . G5 - | D5 - . B4 - . G4 . | F4 . A4 C5 - . E5 - | D5 - - . G4 - - .', mb: 'C5 - B4 . A4 - . E5 | - - D5 . C5 - A4 . | B4 . D5 . E5 - D5 B4 | G4 - - - . . . .' },
    { n: 'Kaffee um vier', bpm: 80, stimme: 'vibra', trommel: 1, a: 'Abmaj9 Gm7 Cm9 Cm9', b: 'Fm9 Bb13 Ebmaj9 Cm9',
      ma: 'C5 - . Eb5 . G5 - . | F5 - D5 . Bb4 - . . | G4 . Bb4 C5 - . Eb5 . | D5 - . C5 Bb4 - G4 .', mb: 'Ab4 - C5 . Eb5 - G5 . | G5 - F5 . D5 - Bb4 . | Bb4 - D5 . F5 - . . | Eb5 . D5 . C5 - . .' },
    { n: 'Regen am Fenster', bpm: 64, stimme: 'floete', trommel: 2, a: 'Dm9 Bbmaj9 Gm9 Am7', b: 'Bbmaj9 Am7 Gm9 Dm9',
      ma: 'F5 - - E5 - - C5 - | D5 - - . A4 - - . | Bb4 - - D5 - - F5 - | E5 - - C5 - - . .', mb: 'F5 - . D5 - . C5 - | G4 - . C5 - - E5 - | D5 - - Bb4 - - A4 - | F4 - - - . . . .' },
    { n: 'Nachtschicht', bpm: 70, stimme: 'vibra', trommel: 0, a: 'Em9 Cmaj9 Am9 Bm7', b: 'Cmaj9 D13 Em9 Em9',
      ma: '. . G4 B4 - D5 F#5 - | E5 - . D5 B4 - . . | C5 . . E5 - . G5 - | F#5 - D5 . B4 - . .', mb: 'G5 - . E5 - . D5 - | F#5 - . E5 D5 - . . | B4 - . D5 - . F#5 - | E5 - - - . . . .' },
    { n: 'Sonntag in der Werkstatt', bpm: 77, stimme: 'zupf', trommel: 1, a: 'Gmaj9 Em9 Cmaj9 D13', b: 'Cmaj9 Bm7 Am9 D13',
      ma: 'B4 . D5 . F#5 - D5 . | G5 - F#5 . D5 - B4 . | E5 - . G5 - . D5 - | E5 - F#5 E5 - . B4 .', mb: 'G5 - E5 . D5 - . . | F#5 - D5 . A4 - . . | E5 . C5 . B4 - G4 . | F#4 - B4 - E5 - - .' },
    { n: 'Lichterkette', bpm: 67, stimme: 'piano', trommel: 2, a: 'Dmaj9 C#m7 Bm9 Amaj9', b: 'F#m9 Bm9 E13 Amaj9',
      ma: 'F#5 - . E5 - . C#5 - | B4 - . G#4 - . E5 - | D5 - . C#5 - . A4 - | G#4 - B4 . C#5 - - .', mb: 'A4 . C#5 . E5 - G#5 - | F#5 - D5 . C#5 - . . | C#5 - . G#5 - . F#5 - | E5 - - - . . . .' },
  ].map(l => ({ ...l, A: l.a.split(' ').map(griff), B: l.b.split(' ').map(griff), MA: melodie(l.ma), MB: melodie(l.mb) }));
  // Liegt ein langer Melodieton einen Halbton über einem Akkordton, schweigt dieser, solange die Melodie spielt
  for (const l of LIEDER) for (const k of 'AB') l['R' + k] = l[k].map((g, i) => g.toene.filter(x => !l['M' + k].some(n => n.i >> 3 === i && n.l > 1 && (n.n - x + 120) % 12 === 1)));
  // Aufbau in Abschnitten zu vier Takten. bass, trommel und melodie setzen nach und nach ein und wieder aus.
  const FORM = [['A'], ['A', 1, 0, 1], ['A', 1, 1, 1], ['B', 1, 1, 1], ['A', 1, 1, 0], ['A', 1, 1, 1], ['B', 1, 0, 1], ['B', 1, 1, 0], ['A', 1, 1, 1], ['B', 1, 1, 1], ['A', 1, 0, 1], ['A']];
  // Sechzehntel: große Trommel, Besen, Becken
  const TROMMEL = [['x......x..x.....', '....x.......x...', 'x.x.x.x.x.x.x.x.'], ['x.....x...x.....', '....x.......x..o', 'x.xox.x.x.xox.x.'], ['x.........x.....', '............x...', 'x...x...x...x...']];

  let c = null, ein, band, filter, hall, rauschen, knistern, bus = null, lied = -1, schritt = 0, bis = 0, offen = [], dran = false;
  const regler = v => { const g = c.createGain(); g.gain.value = v; return g; };
  function baue(ctx, ziel) {
    c = ctx; ein = regler(0); filter = c.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 5200; filter.Q.value = .3;
    // Altes Tonband: eine ganz kurze Verzögerung, die langsam schwankt
    band = c.createDelay(.05); band.delayTime.value = .012; for (const [f, h] of [[.45, .0011], [5.2, .00006]]) { const o = c.createOscillator(), g = regler(h); o.frequency.value = f; o.connect(g).connect(band.delayTime); o.start(); }
    const sanft = c.createDynamicsCompressor(); sanft.threshold.value = -20; sanft.ratio.value = 3; sanft.attack.value = .01; sanft.release.value = .25;
    filter.connect(band).connect(sanft).connect(ein).connect(ziel);
    // Kleiner Raum
    const n = c.sampleRate * 1.6 | 0, ir = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let v = 0; for (let i = 0; i < n; i++) { v = v * .6 + (Math.random() * 2 - 1) * .4; d[i] = v * Math.pow(1 - i / n, 3); } }
    hall = c.createConvolver(); hall.buffer = ir; const hg = regler(.3); hall.connect(hg).connect(filter);
    rauschen = c.createBuffer(1, c.sampleRate, c.sampleRate); { const d = rauschen.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    // Plattenknistern
    const kn = c.createBuffer(1, c.sampleRate * 7, c.sampleRate), d = kn.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * .006; for (let i = 0; i < 60; i++) { const p = Math.random() * (d.length - 200) | 0, h = .05 + Math.random() * .2; for (let k = 0; k < 60; k++) d[p + k] += (Math.random() * 2 - 1) * h * Math.exp(-k / 12); }
    const q = c.createBufferSource(); q.buffer = kn; q.loop = true; knistern = regler(.05); q.connect(knistern).connect(filter); q.start();
  }
  function osz(art, f, t, lang, laut, an, ziel, zitter) {
    const o = c.createOscillator(), g = c.createGain(); o.type = art; o.frequency.value = f; o.detune.value = (Math.random() - .5) * 7;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(laut, t + an); g.gain.setTargetAtTime(0, t + Math.max(an, zitter ? lang * .75 : an), zitter ? .14 : lang * .32);
    if (zitter) { const l = c.createOscillator(), h = regler(f * .006); l.frequency.value = 4.6; l.connect(h).connect(o.frequency); l.start(t); l.stop(t + lang + .9); }
    o.connect(g).connect(ziel); o.start(t); o.stop(t + lang * (zitter ? 1 : 1.9) + .9);
  }
  function geraeusch(t, lang, laut, art, f, ziel) {
    const q = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); q.buffer = rauschen; b.type = art; b.frequency.value = f; b.Q.value = .7;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(laut, t + .004); g.gain.setTargetAtTime(0, t + .004, lang / 3); q.connect(b).connect(g).connect(ziel); q.start(t, Math.random() * .5); q.stop(t + lang * 2 + .05);
  }
  const STIMME = {
    piano: (n, t, l, v, z) => { osz('sine', hz(n), t, l + .7, v, .008, z); osz('sine', hz(n) * 2, t, l * .5 + .3, v * .22, .006, z); osz('sine', hz(n) * 4, t, .16, v * .12, .003, z); },
    vibra: (n, t, l, v, z) => { osz('sine', hz(n), t, l + 1.2, v, .005, z); osz('sine', hz(n) * 3.98, t, .35, v * .16, .003, z); },
    floete: (n, t, l, v, z) => { osz('triangle', hz(n), t, l + .1, v * .8, .09, z, true); geraeusch(t, .14, v * .1, 'bandpass', hz(n) * 2, z); },
    zupf: (n, t, l, v, z) => { osz('triangle', hz(n), t, Math.min(1, l + .35), v * .95, .004, z); osz('sine', hz(n) * 2, t, .25, v * .25, .003, z); },
  };
  function starte(i, t) {
    if (bus) { const alt = bus; alt.gain.setTargetAtTime(0, c.currentTime, .15); setTimeout(() => alt.disconnect(), 2500); }
    bus = regler(1); bus.connect(filter); bus.connect(hall); lied = i; schritt = 0; bis = t;
  }
  // Alle Lieder kommen einmal dran, bevor sich eines wiederholt
  function waehle() { if (!offen.length) { offen = LIEDER.map((_, i) => i).filter(i => i !== lied); for (let i = offen.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [offen[i], offen[j]] = [offen[j], offen[i]]; } } return offen.pop(); }
  const fuenfzig = () => .88 + Math.random() * .24;
  function plane(l, k, t, nacht) {
    const sek = 60 / l.bpm / 4, [teil, bass, tr, mel] = FORM[k >> 6], takt = (k >> 4) % 4, s = k % 16, ak = l[teil][takt], letzter = k >> 6 === FORM.length - 1, toene = mel ? l['R' + teil][takt] : ak.toene;
    const u = t + (s % 2 ? sek * .22 : 0);   // leichter Swing
    if (s === 0 || (s === 10 && !letzter && l.trommel !== 2)) toene.forEach((n, i) => STIMME.piano(n, u + i * .014 + Math.random() * .008, sek * (s ? 4 : letzter ? 15 : 9), (s ? .034 : .05) * fuenfzig(), bus));
    if (s === 0 && (!bass || !tr)) toene.forEach(n => osz('triangle', hz(n), u, sek * 15, .011, .7, bus));   // weiche Fläche, wenn es sonst leer klingt
    if (bass && (s === 0 || s === 10)) { osz('sine', hz(ak.bass + (s && takt % 2 ? 7 : 0)), u, sek * (s ? 5 : 8), .115 * fuenfzig(), .015, bus), osz('triangle', hz(ak.bass + 12 + (s && takt % 2 ? 7 : 0)), u, sek * (s ? 3 : 5), .022, .015, bus); }   // die Oktave darüber hört man auch am Handy
    if (mel && s % 2 === 0) for (const n of l['M' + teil]) if (n.i === takt * 8 + s / 2) STIMME[l.stimme](n.n, u + Math.random() * .012, n.l * sek * 2, .105 * fuenfzig(), bus);
    if (!tr) return; const [g, b, h] = TROMMEL[l.trommel], d = nacht ? .6 : 1;
    if (g[s] === 'x') { const o = c.createOscillator(), e = c.createGain(); o.frequency.setValueAtTime(105, u); o.frequency.exponentialRampToValueAtTime(46, u + .09); e.gain.setValueAtTime(0, u); e.gain.linearRampToValueAtTime(.2 * d, u + .005); e.gain.setTargetAtTime(0, u + .02, .07); o.connect(e).connect(bus); o.start(u); o.stop(u + .5); }
    if (b[s] !== '.') geraeusch(u + .012, .2, (b[s] === 'o' ? .06 : .17) * d * fuenfzig(), 'bandpass', 1700, bus);
    if (h[s] !== '.') geraeusch(u, .05, (h[s] === 'o' ? .035 : .07) * d * fuenfzig(), 'bandpass', 5200, bus);
  }
  function takt(ctx, x, ziel) {
    if (!c) { if (!x.an) return; baue(ctx, ziel); }
    const t = c.currentTime; if (dran !== x.an + '' + x.laut + x.nacht) { dran = x.an + '' + x.laut + x.nacht; ein.gain.setTargetAtTime(x.an ? [.28, .55, 1.1][x.laut] : 0, t, .5); filter.frequency.setTargetAtTime(x.nacht ? 3200 : 5200, t, 2); }
    if (!x.an) return; if (!bus) starte(lied < 0 ? waehle() : lied, t + .3);
    const l = LIEDER[lied], ende = FORM.length * 64; if (bis < t) bis = t + .08;
    while (bis < t + (x.vor || .9)) { if (schritt >= ende) { const i = waehle(); schritt = 0; lied = i; bis += 5; return; } plane(l, schritt++, bis, x.nacht); bis += 60 / l.bpm / 4; }
  }
  window.Musik = { takt, LIEDER, FORM, spiele(i) { offen = offen.filter(j => j !== i); if (c) starte(i, c.currentTime + .4); else lied = i; }, naechstes() { Musik.spiele(waehle()); }, jetzt: () => lied };
})();

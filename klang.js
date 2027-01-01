// Druckergeräusche und ruhige Musik, alles im Browser erzeugt. ui.js ruft Klang.takt in jedem Bild auf.
(function () {
  let ak = null, werk, musik, motoren = [], luft, bis = 0, schritt = 0, zug = 0;
  const AKKORDE = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 59, 64], [55, 59, 62, 66]];   // Am7, Fmaj7, Cmaj7, Gmaj7
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);
  function baue(c) {
    ak = c; const regler = v => { const g = ak.createGain(); g.gain.value = v; return g; };
    werk = regler(0); musik = regler(0); werk.connect(ak.destination); musik.connect(ak.destination);
    // Schrittmotoren: leise Sägezähne hinter einem Tiefpass, die Tonhöhe folgt der Fahrt
    for (let i = 0; i < 3; i++) {
      const o = ak.createOscillator(), f = ak.createBiquadFilter(), g = regler(0);
      o.type = 'sawtooth'; o.frequency.value = 160; f.type = 'bandpass'; f.frequency.value = 620; f.Q.value = 1.2; o.connect(f).connect(g).connect(werk); o.start(); motoren.push({ o, g, t: 0 });
    }
    // Lüfter: Rauschen
    const b = ak.createBuffer(1, ak.sampleRate * 2, ak.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) d[i] = l = l * .96 + (Math.random() * 2 - 1) * .04;
    const q = ak.createBufferSource(), f = ak.createBiquadFilter(); luft = regler(0); q.buffer = b; q.loop = true; f.type = 'lowpass'; f.frequency.value = 900; q.connect(f).connect(luft).connect(werk); q.start();
  }
  function ton(f, t, lang, laut, art) {
    const o = ak.createOscillator(), g = ak.createGain(); o.type = art; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(laut, t + Math.min(lang * .4, art === 'sine' ? .9 : .02)); g.gain.exponentialRampToValueAtTime(.0001, t + lang);
    o.connect(g).connect(musik); o.start(t); o.stop(t + lang + .05);
  }
  function takt(c, x) {
    if (!ak) baue(c); if (ak.state !== 'running') return;
    const t = ak.currentTime, n = x.werk ? x.drucker : 0;
    if (t - zug > .08) { zug = t;
      werk.gain.setTargetAtTime(n ? 1 : 0, t, .25); musik.gain.setTargetAtTime(x.musik ? 1 : 0, t, .6); luft.gain.setTargetAtTime(Math.min(.22, .05 + n * .012), t, .4);
      motoren.forEach((m, i) => { m.g.gain.setTargetAtTime(i < n ? .011 : 0, t, .1); if (t > m.t) { m.t = t + .12 + Math.random() * .4 / Math.max(1, x.tempo); m.o.frequency.setTargetAtTime([110, 146, 196, 220, 293, 330][Math.random() * 6 | 0] * (1 + i * .5), t, .015); } });
    }
    if (!x.musik) { bis = 0; return; }
    if (bis < t) bis = t + .1;
    while (bis < t + 1) {   // Achtel vorausplanen, 66 Schläge je Minute
      const a = AKKORDE[(schritt >> 4) % 4], s = schritt % 16, l = 60 / 66 / 2;
      if (s === 0) { a.forEach(m => ton(hz(m), bis, l * 17, .014, 'sine')); ton(hz(a[0] - 12), bis, l * 15, .03, 'sine'); }
      if (s === 8) ton(hz(a[0] - 12), bis, l * 7, .02, 'sine');
      if (Math.random() < (x.nacht ? .22 : .42)) ton(hz(a[Math.random() * 4 | 0] + 12 * (1 + (Math.random() < .3))), bis, 1.6, .016, 'triangle');
      schritt++; bis += l;
    }
  }
  window.Klang = { takt };
})();

// Druckergeräusche, alles im Browser erzeugt. ui.js ruft Klang.takt in jedem Bild auf, die Musik spielt musik.js.
(function () {
  let ak = null, werk, motoren = [], luft, zug = 0;
  function baue(c) {
    ak = c; const regler = v => { const g = ak.createGain(); g.gain.value = v; return g; };
    werk = regler(0); werk.connect(ak.destination);
    // Schrittmotoren: leise Sägezähne hinter einem Tiefpass, die Tonhöhe folgt der Fahrt
    for (let i = 0; i < 3; i++) {
      const o = ak.createOscillator(), f = ak.createBiquadFilter(), g = regler(0);
      o.type = 'sawtooth'; o.frequency.value = 160; f.type = 'bandpass'; f.frequency.value = 620; f.Q.value = 1.2; o.connect(f).connect(g).connect(werk); o.start(); motoren.push({ o, g, t: 0 });
    }
    // Lüfter: Rauschen
    const b = ak.createBuffer(1, ak.sampleRate * 2, ak.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) d[i] = l = l * .96 + (Math.random() * 2 - 1) * .04;
    const q = ak.createBufferSource(), f = ak.createBiquadFilter(); luft = regler(0); q.buffer = b; q.loop = true; f.type = 'lowpass'; f.frequency.value = 900; q.connect(f).connect(luft).connect(werk); q.start();
  }
  function takt(c, x) {
    if (!ak) baue(c); if (ak.state !== 'running') return;
    const t = ak.currentTime, n = x.werk ? x.drucker : 0;
    if (t - zug > .08) { zug = t;
      werk.gain.setTargetAtTime(n ? 1 : 0, t, .25); luft.gain.setTargetAtTime(Math.min(.14, .04 + n * .006), t, .4);
      motoren.forEach((m, i) => { m.g.gain.setTargetAtTime(i < n ? .006 : 0, t, .1); if (t > m.t) { m.t = t + .3 + Math.random() * .9 / Math.max(1, x.tempo); m.o.frequency.setTargetAtTime([110, 146, 196, 220, 293, 330][Math.random() * 6 | 0] * (1 + i * .5), t, .06); } });
    }
    Musik.takt(ak, { an: x.musik, laut: x.laut, nacht: x.nacht }, ak.destination);
  }
  window.Klang = { takt };
})();

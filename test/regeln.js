// Prüft einzelne Spielregeln. Aufruf: node test/regeln.js
const S = require('../sim.js'), assert = require('assert');
const neu = () => { S.neu(); S.beiEreignis((a) => { ev[a] = (ev[a] || 0) + 1; }); return S.stand(); };
let ev = {}, s = neu(), d = s.drucker[0];
// Preisstufe, Zusätze, Einstellungen
const p0 = S.stueckpreis('anhaenger', 'pla', 1); S.setzePreis('anhaenger', 2); assert(Math.abs(S.stueckpreis('anhaenger', 'pla', 1) / p0 - 1.25) < 1e-9);
S.setzeTiefe(2); S.stelleEinz(d.id, 'inf', 2); S.stelleEinz(d.id, 'dt', S.besteTemp(d)); assert.equal(S.zusatz(d), '2t'); assert(S.zusatzWert('2t') > 1.2);
S.setzeTiefe(0); assert.equal(S.zusatz(d), ''); assert(S.stelleEinz(d.id, 'bunt', 1) !== true);
// Abnutzung, Wartung, Retten, Recycling
s.geld = 1e6; d.zust = .1; assert(S.risiko(d).verschleiss > .08); assert(S.warte(d.id) === true && d.zust === 1 && S.warte(d.id) !== true);
Object.assign(d, { fehl: true, grund: 'haftung', fort: .5 }); const g0 = s.geld; assert(S.rette(d.id, true) && !d.fehl && d.laeuft && d.fort === .5 && s.geld > g0);
s.f.recycl = 1; Object.assign(d, { fehl: true, fort: .5 }); const l0 = s.lager.pla; S.repariere(d.id); assert(s.lager.pla > l0);
// Endlosaufträge
s.ort = 3; s.drucker.forEach(x => x.st = 5); assert(S.startEndlos() === true && S.startEndlos() !== true);
const e = s.auftraege.find(a => a.endlos); d.produkt = e.p; e.da = e.n - 1; d.aus = 1; S.sammle(d.id); assert(s.endlos === 2 && s.leben.endlos === 1);
// Wochenziele
S.pruefeWoche(5); assert(s.woche.ziele.length === 3); s.leben.teile += s.woche.ziele[0].n; S.pruefeWoche(5); assert(s.woche.ziele[0].ok); S.pruefeWoche(6); assert(s.woche.nr === 6 && !s.woche.ziele[0].ok);
// Hart: nach drei Tagen im Minus pleite, dauerhafte Dinge bleiben
s = neu(); s.hart = 1; s.ort = 1; s.geld = 0; s.figuren.frosch = 1; s.drucker[0].fehl = true; ev = {};
for (let i = 0; i < 4 * 90 && !ev.pleite; i++) S.schritt(1);
assert(ev.pleite === 1 && ev.minus === 2); s = S.stand(); assert(s.hart === 1 && s.ort === 0 && s.figuren.frosch && s.geld > 0);
// Normal: nie im Minus
s = neu(); s.ort = 1; s.geld = 0; s.drucker.length = 1; S.schritt(400); assert(s.geld >= 0);
// Endlose Ziele
s.ziel = S.ZIELE.length + 2; assert(S.zielJetzt().umsatz === 27e10 && S.zielJetzt().geld > 0);
console.log('Regeln ok');
// Ereignisse: jede Wahl läuft durch und räumt auf
for (const id in S.EREIGNISSE) S.EREIGNISSE[id].wahl.forEach((o, i) => {
  s = neu(); s.geld = 1e5; s.ort = 2; for (let k = 0; k < 3; k++) S.stelleEin('pack');
  s.ereignis = { id, rest: 5, p: 'anhaenger', m: 'pla', r: 'Druckfix', w: s.team[0].name, wid: s.team[0].id };
  assert(!/\{|undefined/.test(S.ereignisText(s.ereignis)), id); assert(S.entscheide(i, true) === true && !s.ereignis); S.schritt(3); assert(s.geld >= 0);
  if (id === 'abwerben') assert.equal(s.team.length, i ? 2 : 3);
});
// Firmenvertrag: Tagesmenge geschafft zahlt, zweimal verfehlt kündigt
s = neu(); s.ort = 2; s.ruf = 100; s.drucker[0].fehl = true; s.hart = 1; s.geld = 1e6; ev = {};
s.vertraege.push({ id: 1, firma: 'F', p: 'anhaenger', n: 2, da: 2, tage: 4, rest: 4, patzer: 0, lohn: 1000, ruf: 5 });
S.schritt(91); assert(ev.vertragTag === 1 && s.vertraege[0].da === 0); S.schritt(180); assert(ev.vertragWeg === 1 && !s.vertraege.length);
// Treue, Talente, Übernahme
s.stamm['Café Lötkolben'] = 5; assert.equal(S.treue('Café Lötkolben'), 2);
s.geld = 1e5; S.stelleEin('tech'); const w = s.team[0]; assert(w.name && w.tal.length === 1 && S.punkte(w) === 0); w.ep = 250; assert(S.punkte(w) === 1 && S.lerneTalent(w.id, S.talenteFuer(w)[0]) === true && S.punkte(w) === 0);
s.ort = 3; s.geld = 1e9; assert(S.uebernimm(0) === true && s.gekauft === 1 && S.rivalName(s.rivalen[0]) === 'Druckfix 2');
console.log('Regeln Teil 2 ok');
// Umstellen, Deko, Förderstraße
s = neu(); s.ort = 2; s.geld = 1e6; s.f.greif = s.f.strasse = 1; S.kaufeDrucker('mini', 0); S.kaufeArm(1);
const a1 = s.drucker[1], g1 = s.arme[0]; assert(S.stelleUm('d', a1.id, 1) === true && a1.platz === 1 && g1.platz === 0 && S.stelleUm('d', a1.id, 99) !== true);
s.deko.pflanze = 1; const sp = S.platzPos(5); assert(S.stelleDeko('pflanze', sp.x, sp.z) !== true && S.stelleDeko('pflanze', S.raum().x0 + .8, 0) === true && S.stelleDeko('poster', 0, 0) !== true);
a1.aus = 3; a1.fehl = false; ev = {}; const t0 = s.stat.teile; for (let i = 0; i < 200 && s.leben.strasse < 3; i++) { S.schritt(.25); for (const t of s.strecke) { const [x, z] = S.bandPunkt(t), r = S.raum(); assert(x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1); } }
assert(s.leben.strasse >= 3 && s.stat.teile >= t0 + 3); s.ruf = 999; s.geld = 1e9; S.ziehUm(); assert(!s.strecke.length && !Object.keys(s.dekoOrt).length);
console.log('Regeln Teil 3 ok');
// Gemütlich: keine Fristen und Strafen, alles wartet. Hart: wie gehabt
for (const hart of [0, 1]) {
  s = neu(); s.hart = hart; s.ort = 2; s.geld = 1e6; s.ruf = 50; s.drucker[0].fehl = true; s.bisDrohne = 1; s.ereignis = { id: 'steuer', rest: 45, p: 'anhaenger', m: 'pla', r: 'x', w: 'y' };
  s.auftraege.push({ id: 90, p: 'topf', n: 5, da: 0, kunde: 'x', frist: 60, rest: 60, lohn: 1, ruf: 1 });
  s.vertraege.push({ id: 91, firma: 'F', p: 'topf', n: 5, da: 0, tage: 3, rest: 3, patzer: 0, lohn: 10, ruf: 5 });
  S.schritt(600); const da = [s.auftraege.length, s.vertraege.length, s.ereignis ? 1 : 0, s.drohne ? 1 : 0];
  if (hart) assert(da[0] === 0 && da[1] === 0 && s.ruf < 50); else { assert.deepEqual(da, [1, 1, 1, 1]); assert(s.ruf === 50 && s.angebote.length === 4 && s.drohne.rest > 0 && s.vertraege[0].rest === 3); assert(S.gibAb(90) === true && S.gibAb(91) === true && S.gibAb(91) !== true && s.ruf === 50 && !s.auftraege.length && !s.vertraege.length); }
}
// Gewitterluft erhöht das Risiko
s = neu(); { const vor = S.fehler(s.drucker[0]); s.feuchtZeit = 60; assert(S.fehler(s.drucker[0]) > vor); }
console.log('Regeln Teil 4 ok');

// Teil 5: Lager für fertige Teile
{
  let s = S.neu(); s.geld = 1e6; s.bisEreignis = s.bisDrohne = s.bisAngebot = 1e9; s.angebote = []; const d = s.drucker[0];
  const drucke = n => { d.aus = n; S.sammle(d.id, true); };
  let g = s.geld; drucke(5); assert(s.geld > g && S.fertigVon() === 0);                              // ohne Vorrat wie bisher
  assert(S.setzeVorrat('anhaenger', 1)); assert.strictEqual(S.vorratZiel('anhaenger'), 8);
  g = s.geld; const v = s.leben.teile; drucke(5); assert(s.geld === g && S.fertigVon('anhaenger') === 5 && s.leben.teile === v);
  drucke(5); assert(S.fertigVon() === 8 && s.leben.teile === v + 2 && s.geld > g);                   // der Überschuss wird verkauft
  s.angebote = [{ id: 900, p: 'anhaenger', n: 6, da: 0, kunde: 'x', frist: 100, bis: 100, lohn: 77, ruf: 2 }];
  assert(S.nimmAn(900) === true); S.schritt(.05); assert(!s.auftraege.length && S.fertigVon() === 2 && s.stat.auftraege === 1);
  s.auftraege = [{ id: 901, p: 'anhaenger', m: 'petg', n: 2, da: 0, kunde: 'x', rest: 100, lohn: 1, ruf: 0 }]; S.schritt(.05); assert.strictEqual(S.fertigVon(), 2);   // falsches Filament bleibt liegen
  s.auftraege = []; s.vertraege = [{ id: 902, p: 'anhaenger', n: 3, da: 0, rest: 3, tage: 3, lohn: 10, ruf: 1, patzer: 0 }]; S.schritt(.05); assert(s.vertraege[0].da === 2 && !S.fertigVon());
  s.vertraege = []; drucke(8); const soll = S.lagerErloes('anhaenger', 99); g = s.geld; assert(S.verkaufeLager('anhaenger', 99)); assert(Math.abs(s.geld - g - soll) < .01 && !S.fertigVon());
  assert(S.baueRegal() === true && S.fertigMax() === 120); for (const p of ['anhaenger', 'topf']) S.setzeVorrat(p, 4);
  drucke(100); d.produkt = 'topf'; drucke(50); assert.strictEqual(S.fertigVon(), 120);                // nie mehr als Platz
  const alt = JSON.parse(JSON.stringify(s)); delete alt.fertig; delete alt.vorrat; delete alt.regal; s = S.lade(alt); assert(S.fertigMax() === 80 && !S.fertigVon()); S.schritt(.1);
  console.log('Regeln Teil 5 ok');
}

// Teil 6: Packer beladen die Förderstraße direkt am Drucker und laufen nicht über die Bänder
{
  const s = S.neu(); s.geld = 1e9; s.ort = 2; s.f.strasse = 1; s.lager.pla = 160; s.bisEreignis = s.bisDrohne = 1e9;
  for (let i = 0; i < 18; i++) S.kaufeDrucker('mini'); S.stelleEin('pack'); const b = S.bahnen(), w = s.team[0]; let stuecke = 0, drauf = 0;
  for (let i = 0; i < 3000; i++) { S.schritt(.1); stuecke = Math.max(stuecke, s.strecke.length); if (w.x > b.x0 && b.reihen.some(z => Math.abs(w.z - z) < .4)) drauf++; }
  assert(s.leben.strasse > 50 && stuecke > 3 && drauf === 0, [s.leben.strasse, stuecke, drauf].join());
  console.log('Regeln Teil 6 ok');
}

// Teil 7: Farbe je Drucker, Farbaufträge, Modefarbe, Wunschaufträge, wartender Drucker
{
  let s = S.neu(); s.geld = 1e7; s.bisEreignis = s.bisDrohne = s.bisAngebot = s.bisWunsch = 1e9; S.kaufeDrucker('mini'); const [a, b] = s.drucker;
  const drucke = (d, n) => { d.aus = n; S.sammle(d.id, true); }, still = () => s.drucker.forEach(d => { d.fort = 0; d.laeuft = false; });
  assert(S.setzeFarbe(a.id, 'blau') && a.farbe === 'blau' && b.farbe === ''); S.setzeFarbe(a.id, 'rot', true); assert(a.farbe === 'rot' && b.farbe === 'rot');
  S.setzeFarbe(b.id, 'blau'); s.auftraege = [{ id: 1, p: 'anhaenger', f: 'blau', n: 3, da: 0, kunde: 'x', rest: 99, lohn: 9, ruf: 1 }];
  assert.strictEqual(S.druckenFuer(s.auftraege[0]), 1); drucke(a, 5); assert.strictEqual(s.auftraege[0].da, 0); drucke(b, 3); assert(!s.auftraege.length);
  const ohne = S.stueckpreis('anhaenger', 'pla', 1, '', 'lila'); s.mode = { f: 'lila', bis: 99 }; assert(Math.abs(S.stueckpreis('anhaenger', 'pla', 1, '', 'lila') / ohne - 1.15) < 1e-9);
  // Wunschauftrag: nur wer Filament und Farbe trifft, liefert. Der Disponent lässt die Finger davon.
  s.angebote = [{ id: 2, p: 'anhaenger', f: 'blau', wunsch: { i: 5, m: ['petg', 'asa'], pr: null }, n: 2, da: 0, kunde: 'Stadtgärtnerei', frist: 1e9, bis: 1e9, lohn: 50, ruf: 6 }];
  s.ort = 1; S.stelleEin('buero'); b.fil = 'petg'; still(); S.schritt(3); assert.strictEqual(s.angebote.length, 1);
  assert(S.nimmAn(2) === true && S.normale().length === 0); b.fil = 'pla'; drucke(b, 2); assert.strictEqual(s.auftraege[0].da, 0);
  const kap = s.kapseln; b.fil = 'petg'; drucke(b, 2); assert(!s.auftraege.length && s.kapseln === kap + 1 && s.leben.wunsch === 1);
  s.bisWunsch = 0; s.angebote = []; s.stat.auftraege = 5; S.schritt(.1); assert(s.angebote.some(x => x.wunsch && x.f && x.n >= 2), 'Wunsch kommt');
  // Wartet, solange die Tafel offen ist
  still(); s.lager.pla = s.lager.petg = 9; S.halte(a.id); S.schritt(2); assert(a.fort === 0 && b.laeuft); S.halte(null); S.schritt(1); assert(a.laeuft);
  // Alter Spielstand: Farbe je Produkt wandert an die Drucker und in den Bestand
  const alt = JSON.parse(JSON.stringify(s)); alt.farben = { anhaenger: 'gelb' }; alt.drucker.forEach(d => delete d.farbe); alt.fertig = { 'anhaenger:pla:1:': 4 }; delete alt.mode;
  s = S.lade(alt); assert(s.drucker.every(d => d.farbe === 'gelb') && s.fertig['anhaenger:pla:1::gelb'] === 4); S.schritt(.5);
  console.log('Regeln Teil 7 ok');
}

// Teil 8: Farbige Teile gehen an den Farbauftrag, auch wenn ein älterer Auftrag nur das Filament verlangt
{
  const s = S.neu(), d = s.drucker[0]; s.bisAngebot = s.bisWunsch = 1e9;
  const pruefe = (norm, dr, soll) => { Object.assign(d, { produkt: 'topf', fil: 'pla', farbe: 'rosa' }, dr); s.auftraege = [{ id: 1, p: 'topf', n: 5, da: 0, kunde: 'x', rest: 5, lohn: 1, ruf: 0, ...norm }, { id: 2, p: 'topf', f: 'rosa', n: 5, da: 0, kunde: 'y', rest: 99, lohn: 1, ruf: 0 }]; d.aus = 3; S.sammle(d.id, true); assert.deepStrictEqual(s.auftraege.map(a => a.da), soll); };
  pruefe({}, {}, [0, 3]); pruefe({ m: 'petg' }, { fil: 'petg' }, [0, 3]); pruefe({}, { fil: 'tpu', farbe: '' }, [0, 3]); pruefe({}, { farbe: 'blau' }, [3, 0]); pruefe({}, { farbe: '' }, [3, 0]);
  s.auftraege.length = 0; console.log('Regeln Teil 8 ok');
}

// Teil 9: Der Grund, warum ein Teil nicht zählt, stimmt immer mit dem überein, was wirklich geliefert wird
{
  const s = S.neu(), d = s.drucker[0]; s.bisAngebot = s.bisWunsch = 1e9; let n = 0;
  for (const auf of [{}, { f: 'lila' }, { m: 'petg' }, { f: 'lila', m: 'petg' }, { f: 'lila', wunsch: { i: 8, m: null, pr: 0 } }, { f: 'lila', wunsch: { i: 5, m: ['petg', 'asa'], pr: null } }])
    for (const fil of ['pla', 'petg', 'glitzer']) for (const profil of [0, 1]) for (const farbe of ['', 'lila', 'rot']) for (const bunt of [0, 1]) for (const produkt of ['topf', 'vase']) {
      Object.assign(d, { fil, profil, farbe, bunt, produkt, aus: 1, laeuft: false, fehl: false }); const a = { id: 1, p: 'topf', n: 9, da: 0, kunde: 'x', rest: 9, lohn: 1, ruf: 0, ...auf }; s.auftraege = [a];
      const ok = !S.fehltFuer(d, a).length; S.sammle(d.id, true); assert.strictEqual(a.da === 1, ok, JSON.stringify([auf, fil, profil, farbe, bunt, produkt])); n++;
    }
  console.log('Regeln Teil 9 ok', n);
}

// Teil 10: Projekte nehmen nur, was fehlt, merken sich die Farben und bleiben im Album
{
  const s = S.neu(), d = s.drucker[0]; s.bisAngebot = s.bisWunsch = 1e9; S.setzeAufheben(0); for (const P of S.PROJEKTE) for (const [p] of P.teile) assert(S.PRODUKTE[p]); for (const p in S.PRODUKTE) assert(S.ANLASS[p], p);
  const l = S.projekte(); assert.deepStrictEqual(l.map(x => x.i).slice(0, 2), [0, 1]); assert(l[l.length - 1].fehlt.length && typeof S.starteProjekt(l[l.length - 1].i) === 'string');
  assert.strictEqual(S.starteProjekt(0), true); assert(typeof S.starteProjekt(1) === 'string'); const lohn = s.projekt.lohn, g = s.geld;
  const drucke = (produkt, farbe, n) => { for (let i = 0; i < n; i++) { Object.assign(d, { produkt, farbe, aus: 1, laeuft: false, fehl: false }); S.sammle(d.id, true); } };
  s.auftraege = [{ id: 5, p: 'haken', n: 1, da: 0, kunde: 'x', rest: 9, lohn: 1, ruf: 0 }]; drucke('haken', 'rot', 1); assert(!s.auftraege.length && s.projekt.teile[0].da === 0);
  s.geld = g; drucke('haken', 'rot', 4); assert(s.geld === g && s.projekt.teile[0].da === 4); drucke('haken', 'rot', 1); assert(s.geld > g); S.lade(JSON.parse(JSON.stringify(S.stand())));
  const t = S.stand(), e = t.drucker[0]; for (let i = 0; i < 3; i++) { Object.assign(e, { produkt: 'anhaenger', farbe: 'blau', aus: 1 }); S.sammle(e.id, true); }
  assert(!t.projekt && t.geld > g + lohn && t.leben.projekte === 1); assert.deepStrictEqual(t.werke[0], { mal: 1, ton: [['rot', 'rot', 'rot', 'rot'], ['blau', 'blau', 'blau']] }); assert.strictEqual(S.projekte()[0].i, 1);
  assert.strictEqual(S.auswahl(), 0); t.geld = 1e4; S.kaufeDrucker('mini'); t.drucker[1].produkt = 'knopf'; assert(Math.abs(S.auswahl() - .03) < 1e-9);
  console.log('Regeln Teil 10 ok');
}
// Teil 11: Tüfteleien kosten nur Splitter, wirken und überstehen Laden und Neugründung
{
  const s = S.neu(), d = s.drucker[0], kg = S.kg(d), pr = S.stueckpreis('anhaenger', 'pla'), g = s.geld, strom = S.tageskosten().strom;
  assert(typeof S.tueftle('kern') === 'string'); s.splitter = 400;
  for (const k in S.TUEFTEL) { let vor = s.splitter, p = S.tueftelPreis(k); assert.strictEqual(S.tueftle(k), true); assert.strictEqual(s.splitter, vor - p); }
  assert(s.geld === g && Math.abs(S.kg(d) - kg * .95) < 1e-9 && Math.abs(S.stueckpreis('anhaenger', 'pla') / pr - 1.01) < 1e-9 && Math.abs(S.tageskosten().strom - strom * .85) < 1e-9);
  S.tueftle('kern'); S.tueftle('kern'); assert(typeof S.tueftle('kern') === 'string'); for (let i = 0; i < 9; i++) assert.strictEqual(S.tueftle('schliff'), true);
  const alt = JSON.parse(JSON.stringify(s)); S.lade(alt); assert.strictEqual(S.tueftel('schliff'), 10); S.gruendeNeu(true); assert.strictEqual(S.tueftel('kern'), 3);
  delete alt.tueftel; S.lade(alt); assert.strictEqual(S.tueftel('kern'), 0); assert(S.stueckpreis('anhaenger', 'pla') > 0);
  console.log('Regeln Teil 11 ok');
}
// Teil 12: Druckzeiten bleiben gemütlich, alte Drucker lohnen sich, Löhne passen zur Menge, Überschuss geht ins Lager
{
  const s = S.neu(), d = s.drucker[0]; s.bisAngebot = s.bisWunsch = 1e9; const neu = art => ({ ...d, art, id: 99, profil: 1, teile: 0 });
  for (const f of S.FORSCHUNG) s.f[f.id] = f.max || 1;
  const zeit = (x, p) => S.PRODUKTE[p].zeit * S.DRUCKER[x.art].platte / S.tempo(x) / S.RUHE;   // echte Sekunden je Durchgang
  for (const a in S.DRUCKER) { const p = S.DRUCKER[a].tech === 'pla' ? 'vase' : Object.keys(S.PRODUKTE).find(p => S.PRODUKTE[p].tech === S.DRUCKER[a].tech); assert(zeit({ ...neu(a), fil: S.DRUCKER[a].tech === 'pla' ? 'pla' : null, st: 5, teile: 9999 }, p) > 4, a); }
  assert(zeit({ ...neu('band'), st: 5, teile: 9999 }, 'vase') > 9);
  const t = (a, st, teile) => S.tempo({ ...neu(a), st, teile }); assert(t('mini', 5, 2500) > t('kern', 2, 0) && t('kern', 5, 2500) > t('vier', 2, 0) && t('band', 5, 0) < 4 * t('mini', 5, 0));
  // Lohn je Teil höchstens gut das Vierfache des normalen Preises
  for (let i = 0; i < 400; i++) { s.angebote = []; s.bisAngebot = 0; s.ort = i % 4; S.schritt(.01); for (const a of s.angebote) if (!a.wunsch) assert(a.lohn / a.n < S.grundpreis(a.p) * S.wert(a.p, a.m || (S.PRODUKTE[a.p].nur || [])[0]) * 4.3 * (1 + .25) + 5, a.p + ' ' + a.lohn / a.n / S.grundpreis(a.p)); }
  // Auftrag fertig, Drucker läuft weiter: erst Lager bis zur kleinsten Stufe, dann Verkauf
  const q = S.neu(), e = q.drucker[0]; q.bisAngebot = q.bisWunsch = 1e9; const drucke = n => { Object.assign(e, { produkt: 'topf', farbe: '', aus: n, laeuft: false, fehl: false }); S.sammle(e.id, true); };
  drucke(3); assert.strictEqual(S.fertigVon('topf'), 0);
  const auftrag = n => q.auftraege.push({ id: 900 + n, p: 'topf', n, da: 0, kunde: 'x', rest: 9e9, lohn: 1, ruf: 0 });
  auftrag(2); drucke(5); assert(!q.auftraege.length); assert.strictEqual(S.fertigVon('topf'), 3); drucke(20); assert.strictEqual(S.fertigVon('topf'), 8);
  S.setzeProdukt(e.id, 'haken'); assert(!q.selbst.topf); assert.strictEqual(S.fertigVon('topf'), 8);
  S.setzeVorrat('topf', 0); S.verkaufeLager('topf', 99); auftrag(1); drucke(4); assert.strictEqual(S.fertigVon('topf'), 0);
  delete q.selbst.topf; S.setzeAufheben(0); auftrag(1); drucke(4); assert.strictEqual(S.fertigVon('topf'), 0);
  const alt = JSON.parse(JSON.stringify(q)); delete alt.selbst; delete alt.aufheben; for (const x of alt.drucker) { delete x.teile; delete x.je; } S.lade(alt); assert(S.stand().aufheben === 1 && S.tempo(S.stand().drucker[0]) > 0); S.schritt(60);
  console.log('Regeln Teil 12 ok');
}
// Teil 13: Räume und Gemütlichkeit
{
  const A = require('assert'); S.neu(); const s = S.stand(); s.geld = 1e9;
  const lager = S.lagerMax(), regal = S.fertigMax(), kreide = S.forschPreis(S.FORSCHUNG[0]), x0 = S.raum().x0;
  A.equal(S.gemuet(), 0); A.equal(S.raum().links, x0);
  A.equal(S.baueZimmer('lager'), true); A.equal(typeof S.baueZimmer('labor'), 'string');   // Garage: nur ein Raum
  A.equal(S.raum().links, x0 - 4); A.ok(S.lagerMax() > lager && S.fertigMax() > regal);
  A.equal(S.baueZimmer('lager'), true); A.equal(S.baueZimmer('lager'), true); A.equal(typeof S.baueZimmer('lager'), 'string');
  s.ruf = 999; A.equal(S.ziehUm(), true); A.equal(s.zimmer.lager, 3); A.equal(S.baueZimmer('labor'), true); A.ok(S.forschPreis(S.FORSCHUNG[0]) < kreide);
  for (let o = 0; o < 4; o++) { s.ort = o; const r = S.raum(); A.ok(r.z0 + (o + 1) * 4.2 <= r.z1, 'Räume passen an Ort ' + o); } s.ort = 1;
  const p = S.gemuetPunkte(); A.equal(S.kaufeDeko('sofa'), true); A.equal(S.gemuetPunkte(), p + 2);
  const o = S.zimmerOrt()[0]; A.equal(S.stelleDeko('sofa', o.x, o.z), true); A.notEqual(S.stelleDeko('sofa', S.raum().x0, o.z), true); A.notEqual(S.stelleDeko('uhr', 0, 0), true);
  const alt = JSON.parse(JSON.stringify(s)); delete alt.zimmer; S.lade(alt); A.deepEqual(S.stand().zimmer, {}); A.ok(S.gemuet() >= 0);
  console.log('Regeln Teil 13 ok');
}
// Teil 14: Druckplan, Roboter, Verpackungsmaschine
{
  const A = require('assert'); S.neu(); const s = S.stand(); s.geld = 1e9; s.ruf = 999; s.lager.pla = 1e3; s.bisAngebot = s.bisWunsch = s.bisEreignis = s.bisDrohne = 1e9; for (const f of ['topf', 'vase']) S.forsche(f);
  const d = s.drucker[0], dreh = (n, f) => { for (let i = 0; i < n * 10; i++) { S.schritt(.1); s.lager.pla = 1e3; if (d.fehl) S.repariere(d.id); f && f(); } };
  A.equal(typeof S.plane(d.id, { p: 'vase', n: 3 }), 'string'); A.equal(S.forsche('schlange'), true);
  S.setzeProdukt(d.id, 'anhaenger'); S.sammle(d.id);
  A.equal(S.plane(d.id, { p: 'vase', f: 'rosa', n: 2 }), true); A.equal(S.plane(d.id, { p: 'topf', n: 3 }), true); A.equal(S.plane(d.id, { p: 'topf', n: 3 }), true); A.equal(typeof S.plane(d.id, { p: 'topf', n: 3 }), 'string'); S.planWeg(d.id, 2);
  dreh(200); A.ok(S.planWartet(d) && d.produkt === 'anhaenger', 'wartet, bis die Ablage leer ist');
  const v = s.verkauft.vase || 0, t = s.verkauft.topf || 0; dreh(500, () => S.sammle(d.id));
  A.equal(s.verkauft.vase - v, 2); A.equal(s.verkauft.topf - t, 3); A.ok(d.produkt === 'anhaenger' && !d.farbe && !d.jetzt && !d.basis);   // danach wieder wie vorher
  // Auftrag einplanen: passt nach dem Wechsel, und der Posten endet mit dem Auftrag
  s.angebote = [{ id: 901, p: 'vase', f: 'blau', n: 4, da: 0, kunde: 'Test', frist: 1e6, bis: 1e6, lohn: 100, ruf: 1 }]; S.nimmAn(901); A.equal(S.planeAuftrag(901), true); A.equal(typeof S.planeAuftrag(901), 'string'); A.equal(S.geplantBei(s.auftraege[0]), d);
  dreh(500, () => S.sammle(d.id)); A.ok(!s.auftraege.some(a => a.id === 901) && d.produkt === 'anhaenger');
  // Von Hand umstellen beendet den laufenden Posten
  S.plane(d.id, { p: 'vase', n: 50 }); dreh(40, () => S.sammle(d.id)); A.equal(d.produkt, 'vase'); S.setzeProdukt(d.id, 'topf'); dreh(40, () => S.sammle(d.id)); A.ok(d.produkt === 'topf' && !d.jetzt);
  // Roboter bringt Teile weg und lädt
  A.equal(typeof S.kaufeRobo(), 'string'); S.forsche('robo'); A.equal(S.kaufeRobo(), true); A.equal(typeof S.kaufeRobo(), 'string'); const b = s.bots[0]; let lud = 0; const takt = S.packTakt;
  dreh(700, () => { if (b.ziel === 'laden' && !b.weg.length) lud = 1; A.ok(b.akku >= 0 && isFinite(b.x + b.z)); }); A.ok(b.teile > 10 && lud && S.packTakt > takt, 'Roboter ' + b.teile);
  S.forsche('packm'); for (let i = 0; i < 3; i++) A.equal(S.kaufePackm(), true); A.equal(typeof S.kaufePackm(), 'string');
  S.ziehUm(); S.ziehUm(); S.forsche('strasse'); A.equal(S.kaufeRobo(), true); const g = b.teile; for (const x of s.drucker) S.setzeProdukt(x.id, 'topf'); dreh(300); A.ok(b.teile + s.bots[1].teile > g, 'mit Band');
  // Disponent plant ab Stufe 3 selbst, aber keine Großaufträge
  S.forsche('schlange'); S.forsche('schlange'); S.stelleEin('buero'); const o = { da: 0, n: 3, kunde: 'Test', frist: 1e6, bis: 1e6, lohn: 9, ruf: 1 }; s.angebote = [{ ...o, id: 902, p: 'vase', gross: true }, { ...o, id: 903, p: 'vase', f: 'gelb' }]; dreh(5);
  A.ok(s.angebote.some(a => a.id === 902) && !s.angebote.some(a => a.id === 903)); dreh(400); A.ok(!s.auftraege.some(a => a.id === 903), 'Auftrag von allein fertig');
  const alt = JSON.parse(JSON.stringify(s)); delete alt.bots; delete alt.packm; alt.drucker.forEach(x => { delete x.plan; delete x.jetzt; delete x.basis; }); S.lade(alt); S.schritt(20); A.deepEqual(S.stand().bots, []);
  console.log('Regeln Teil 14 ok');
}
// Teil 15: Großaufträge bringen insgesamt mehr, je Teil aber nicht mehr Geld oder Ruf als normale
{
  const A = require('assert'), sum = { n: [0, 0, 0, 0], g: [0, 0, 0, 0] };
  for (let k = 0; k < 20; k++) {
    S.neu(); const s = S.stand(); s.ort = 2; s.ruf = 200; s.stat.teile = 500; s.leben.auftraege = 50; s.stat.auftraege = 20; s.bisWunsch = 1e9;
    for (let i = 0; i < 300; i++) { s.angebote = []; s.bisAngebot = 0; S.schritt(.1); for (const a of s.angebote) if (!a.wunsch && !a.endlos) { const x = sum[a.gross ? 'g' : 'n']; x[0]++; x[1] += a.lohn / (S.stueckpreis(a.p, a.m || 'pla', 1) * a.n); x[2] += a.ruf / a.n; x[3] += a.lohn / S.stueckpreis(a.p, a.m || 'pla', 1); } }
  }
  const je = (q, i) => sum[q][i] / sum[q][0]; A.ok(sum.g[0] > 200);
  for (const i of [1, 2]) A.ok(je('g', i) < je('n', i) && je('g', i) > je('n', i) * .6, 'je Teil ' + i); A.ok(je('g', 3) > je('n', 3) * 1.5, 'insgesamt mehr');
  console.log('Regeln Teil 15 ok');
}
// Teil 16: Feste, Gäste, Dankespost, Werkstatttier
{
  const A = require('assert'), am = (j, m, t) => S.setzeDatum(() => new Date(j, m - 1, t, 12)); S.neu(); let s = S.stand();
  for (const [j, m, t, f] of [[2026, 12, 31, 'neujahr2027'], [2027, 1, 6, 'neujahr2027'], [2027, 1, 7, ''], [2027, 3, 28, 'ostern2027'], [2026, 4, 5, 'ostern2026'], [2027, 10, 31, 'halloween2027'], [2027, 12, 27, 'weihnacht2027'], [2027, 12, 28, '']]) { am(j, m, t); const x = S.fest(); A.equal(x ? x.id + x.jahr : '', f); A.equal(S.kalender().length, 8); }
  am(2027, 1, 1); A.equal(S.jahreszeit(), 'winter'); const k = s.kapseln; A.equal(S.nimmPaeckchen(), true); A.equal(typeof S.nimmPaeckchen(), 'string'); A.equal(s.kapseln, k + 1); am(2026, 12, 31); A.equal(typeof S.nimmPaeckchen(), 'string'); am(2027, 12, 31); A.equal(S.paeckchenDa(), true); A.equal(S.festeVon('neujahr'), 1);
  for (let t = 0; t < 40; t++) { s.t = t * 90; for (const m of [1, 4, 7, 10]) { am(2027, m, 9); A.ok(S.WETTER[S.wetter()]); } } am(2027, 7, 15); A.equal(S.fest(), null);
  // Tier: Teile werden eingebaut, aber erst nach Aufträgen
  const dreh = (n, f) => { const d = s.drucker[0]; for (let i = 0; i < n * 5; i++) { S.schritt(.2); s.lager.pla = 9; if (d.fehl) S.repariere(d.id); S.sammle(d.id); f && f(); } };
  s.bisAngebot = s.bisWunsch = s.bisEreignis = s.bisDrohne = 1e9; s.angebote = []; A.equal(S.tierDa(), false); A.equal(S.streichle(), false); A.equal(S.baueTier(), true); A.equal(typeof S.baueTier(), 'string');
  const id = s.drucker[0].id, g = S.gemuetPunkte(); for (const [p, f] of [['anhaenger', 'blau'], ['knopf', ''], ['haken', 'rosa']]) { S.setzeProdukt(id, p); S.setzeFarbe(id, f); dreh(150); } A.ok(S.tierDa()); A.equal(s.tier.koerper, 'rosa'); A.equal(s.tier.kette, 'blau'); A.equal(S.gemuetPunkte(), g + 3);
  const sp = s.splitter; A.equal(S.streichle(), 'fund'); A.equal(S.streichle(), true); A.equal(s.splitter, sp + 1); A.equal(S.nenneTier('<b>Pixel&'), true); A.equal(s.tier.name, 'bPixel'); A.equal(typeof S.nenneTier(' <> '), 'string');
  // Gäste bestellen nur, was schon druckbar ist, und hinterlassen einen Brief
  s.stat.auftraege = 5; s.leben.wunsch = 1; let gast = null; for (let i = 0; i < 400 && !gast; i++) { s.angebote = []; s.bisWunsch = 0; S.schritt(.1); gast = s.angebote.find(a => a.wunsch && a.wunsch.g); }
  A.ok(gast && S.kannProdukt(s.drucker[0], gast.p) === true && S.wunschText(gast).t); s.angebote = [gast]; s.bisWunsch = 1e9; A.equal(S.nimmAn(gast.id), true); gast.n = 2; S.setzeProdukt(id, gast.p); S.setzeFarbe(id, gast.f); const vor = s.post.length; dreh(120);
  A.equal(s.gaeste[gast.wunsch.g], 1); A.equal(s.post.length, vor + 1); A.ok(s.post[0].neu && S.postText(s.post[0]) === S.GAESTE[gast.wunsch.g].dank); S.liesPost(); A.ok(!s.post[0].neu);
  // Erste Lieferung an Stammkunden bringt immer Post. Was im Stand liegt, verträgt auch die Prüfung fremder Dateien.
  s.auftraege = [{ id: 950, p: gast.p, n: 1, da: 0, kunde: 'Theater am Kanal', rest: 1e6, frist: 1e6, lohn: 9, ruf: 1 }]; dreh(40); A.equal(s.post[0].k, 'Theater am Kanal'); A.ok(!/[<>&]/.test(JSON.stringify([s.post, s.tier, s.gaeste, s.feste])));
  const alt = JSON.parse(JSON.stringify(s)); for (const x of ['post', 'gaeste', 'feste', 'tier']) delete alt[x]; S.lade(alt); s = S.stand(); S.schritt(30); A.deepEqual(s.post, []); A.equal(s.tier, null); S.setzeDatum();
  console.log('Regeln Teil 16 ok');
}
// Teil 17: Jedes Lied geht auf: 32 Achtel je Melodie, kein Ton reibt sich mit dem Akkord darunter
{
  const A = require('assert'); global.window = global.window || {}; require('../musik.js'); const M = window.Musik; A.ok(M.LIEDER.length >= 6);
  for (const l of M.LIEDER) for (const [m, k, t] of [['MA', 'A', l.ma], ['MB', 'B', l.mb]]) {
    A.equal(l[k].length, 4); A.ok(l['R' + k].every(x => x.length >= 3)); A.deepEqual(t.split('|').map(x => x.trim().split(/\s+/).length), [8, 8, 8, 8], l.n);
    for (const n of l[m]) { const g = l[k][n.i >> 3]; A.ok(n.n >= 60 && n.n <= 82, l.n + n.n); if (n.l > 1) for (const x of [g.bass, ...l['R' + k][n.i >> 3]]) A.notEqual((n.n - x + 120) % 12, 1, `${l.n} ${m} Takt ${(n.i >> 3) + 1}: ${n.n}`); }
  }
  console.log('Regeln Teil 17 ok');
}

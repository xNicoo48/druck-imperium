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

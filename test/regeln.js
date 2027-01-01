// Prüft einzelne Spielregeln. Aufruf: node test/regeln.js
const S = require('../sim.js'), assert = require('assert');
const neu = () => { S.neu(); S.beiEreignis((a) => { ev[a] = (ev[a] || 0) + 1; }); return S.stand(); };
let ev = {}, s = neu(), d = s.drucker[0];
// Preisstufe, Zusätze, Einstellungen
const p0 = S.stueckpreis('anhaenger', 'pla', 1); S.setzePreis('anhaenger', 2); assert(Math.abs(S.stueckpreis('anhaenger', 'pla', 1) / p0 - 1.25) < 1e-9);
S.setzeTiefe(2); S.stelleEinz(d.id, 'inf', 2); S.stelleEinz(d.id, 'dt', S.besteTemp(d)); assert.equal(S.zusatz(d), '2t'); assert(S.zusatzWert('2t') > 1.2);
S.setzeTiefe(0); assert.equal(S.zusatz(d), ''); assert(S.stelleEinz(d.id, 'bunt', 1) !== true);
// Abnutzung, Wartung, Retten, Recycling
s.geld = 1e6; d.zust = .1; assert(S.risiko(d).verschleiss > .15); assert(S.warte(d.id) === true && d.zust === 1 && S.warte(d.id) !== true);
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

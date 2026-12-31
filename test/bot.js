// Spielt mit einem einfachen Bot durch und prüft Invarianten. Aufruf: node test/bot.js [Läufe]
const S = require('../sim.js'), assert = require('assert');
const laeufe = +process.argv[2] || 3;
for (let l = 0; l < laeufe; l++) {
  const marken = [], ev = {};
  if (!(l % 2)) S.neu();                       // jeder zweite Lauf startet mit den Patenten des vorigen
  S.beiEreignis(a => { ev[a] = (ev[a] || 0) + 1; });
  let ort = 0, fil = 0;
  const mark = t => marken.push(`${(S.stand().t / 60).toFixed(0)}min ${t}`);
  for (let i = 0; i < 3600 * 6 / .5 && !S.stand().gewonnen; i++) {
    S.schritt(.5);
    let s = S.stand();
    assert(Number.isFinite(s.geld) && s.geld >= -1e-6, 'Geld ' + s.geld);
    for (const m in s.lager) assert(s.lager[m] >= -1e-9 && s.lager[m] <= S.lagerMax() + 1e-6, 'Lager');
    assert(new Set(s.drucker.map(d => d.platz)).size === s.drucker.length && s.drucker.every(d => d.platz < S.plaetze()));
    if (s.drohne && i % 40 === 0) S.fangeDrohne();
    for (const b in s.booster) if (s.booster[b] && !s.aktiv[b]) S.zuende(b);
    if (i % 6) continue;                       // Mensch handelt alle 3 s
    const d = s.drucker.filter(d => d.aus > 2 || d.fehl || (d.aus && !s.team.length))[0];
    if (d) { S.repariere(d.id); S.sammle(d.id, true); }
    for (const m in s.lager) if (!s.f.auto && s.lager[m] < S.lagerMax() * .15 && s.drucker.some(d => S.DRUCKER[d.art].tech === m)) S.kaufeMaterial(m, Math.min(S.lagerMax() * .3, s.geld * .5 / S.kgPreis(m)));
    if (s.angebote[0]) S.nimmAn(s.angebote[0].id);
    if (s.ort < 3) S.ziehUm(); else S.eroeffne();
    if (s.ort > ort) mark(S.ORTE[ort = s.ort].n); if (s.filialen > fil) mark(S.FILIALEN[(fil = s.filialen) - 1].n);
    const spar = s.ort === 3 && s.filialen ? .1 : .6;
    for (const f of S.FORSCHUNG) if (S.forschPreis(f) < s.geld * (f.max ? spar * .6 : .8)) S.forsche(f.id);
    for (const k in S.DEKO) if (!s.deko[k] && S.DEKO[k].preis < s.geld * .2) S.kaufeDeko(k);
    const bau = s.drucker.filter(d => d.st < 5 && S.stufenPreis(d) < s.geld * .3).sort((a, b) => S.stufenPreis(a) - S.stufenPreis(b))[0];
    if (bau) S.verbessere(bau.id);
    while (s.kapseln) S.oeffneKapsel();
    if (S.kapselPreis() < s.geld * .05 && Object.keys(s.figuren).length < 12) S.kaufeKapsel();
    for (const k in S.FIGUREN) if (!s.figuren[k]) S.baueFigur(k);
    for (const p of new Set(s.drucker.map(d => d.produkt))) {      // Farben der Reihe nach testen
      const f = s.farben[p], alle = Object.keys(S.FARBEN);
      if (f && S.entdeckt(p, f) && S.farbWert(p, f) < .2) S.setzeFarbe(p, alle.find(x => !S.entdeckt(p, x)));
      else if (!f) S.setzeFarbe(p, alle[0]);
    }
    if (s.ort && !s.team.some(w => w.art === 'buero')) S.stelleEin('buero');
    const packer = s.team.filter(w => w.art === 'pack').length, tech = s.team.length - packer;
    if (packer < s.drucker.length / 4 && s.drucker.length > 2) S.stelleEin('pack');
    if (tech < s.drucker.length / 14 && s.drucker.length > 5) S.stelleEin('tech');
    const frei = Object.keys(S.DRUCKER).filter(S.druckerFrei), beste = frei.sort((a, b) => S.DRUCKER[b].preis - S.DRUCKER[a].preis);
    for (const a of beste) if (S.DRUCKER[a].preis < s.geld * .7) {
      if (S.kaufeDrucker(a) === true) break;
      const alt = s.drucker.filter(d => S.DRUCKER[d.art].preis < S.DRUCKER[a].preis / 2).sort((x, y) => S.DRUCKER[x.art].preis - S.DRUCKER[y.art].preis)[0];
      if (alt && s.drucker.length >= S.plaetze()) S.verkaufeDrucker(alt.id);
      break;
    }
    if (i % 60 === 0) for (const d of s.drucker) {
      const a = s.auftraege.find(a => S.PRODUKTE[a.p].tech === S.DRUCKER[d.art].tech && d.id % 2);
      const wert = p => S.stueckpreis(p) / S.PRODUKTE[p].zeit;
      const b = Object.keys(S.PRODUKTE).filter(p => S.produktFrei(p) && S.PRODUKTE[p].tech === S.DRUCKER[d.art].tech).sort((x, y) => wert(y) - wert(x))[0];
      S.setzeProdukt(d.id, a ? a.p : b);
    }
  }
  const s = S.stand();
  console.log('  Erfolge', Object.keys(s.erfolge).length + '/' + S.ERFOLGE.length, 'Aufgaben', s.leben.aufgaben, 'Drohnen', s.leben.drohnen, 'Patente', S.patentGewinn(), 'Sterne', Object.keys(s.sterne).length, 'Figuren', Object.keys(s.figuren).length, 'Lieblingsfarben', S.liebling(), 'Messe', s.leben.silber + '/' + s.leben.gold);
  const kopie = JSON.parse(JSON.stringify(s)); S.lade(kopie); S.schritt(1);   // Speichern und Laden
  console.log(`Lauf ${l + 1}: ${marken.join(', ')} | gewonnen ${s.gewonnen} | Aufträge ${s.stat.auftraege} | Ruf ${s.ruf} | €/min ${Math.round(S.proMinute())} | Ziel ${s.ziel}/${S.ZIELE.length}`, JSON.stringify(ev));
  if (!(l % 2)) { assert(S.gruendeNeu() === true); for (const k of ['preis', 'tempo', 'plan', 'start', 'preis', 'tempo']) S.kaufePatent(k); assert(S.stand().patente >= 0); }
}
// Spielstände aus früheren Versionen müssen weiter laden
for (const datei of ['altstand', 'altstand2']) {
  const alt = JSON.parse(require('fs').readFileSync(`${__dirname}/${datei}.json`)).spiel, n = alt.drucker.length, teile = alt.stat.teile, deko = Object.keys(alt.deko || {}).length;
  S.lade(alt); S.schritt(700);
  const s = S.stand();
  assert(s.drucker.length === n && s.leben.teile >= teile && Object.keys(s.deko).length === deko && s.aufgaben.length === 3 && s.drucker.every(d => S.tempo(d) > 0));
  assert(Object.values(s.leben).every(Number.isFinite) && Number.isFinite(s.geld));
  S.nimmGeschenk('x'); assert(S.nimmGeschenk('x') !== true); assert(S.oeffneKapsel() === true);
}
console.log('Alte Spielstände laden');

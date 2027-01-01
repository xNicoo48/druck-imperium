// Spielt mit einem einfachen Bot durch und prüft Invarianten. Aufruf: node test/bot.js [Läufe]
const S = require('../sim.js'), assert = require('assert');
const laeufe = +process.argv[2] || 3;
for (let l = 0; l < laeufe; l++) {
  const marken = [], ev = {};
  if (!(l % 2)) S.neu();                       // jeder zweite Lauf startet mit den Patenten des vorigen
  S.beiEreignis(a => { ev[a] = (ev[a] || 0) + 1; });
  let ort = 0, fil = 0;
  const mark = t => marken.push(`${(S.stand().t / 60).toFixed(0)}min ${t}`);
  const nutzt = {};
  for (let i = 0; i < 3600 * 6 / .5 && !S.stand().gewonnen; i++) {
    S.schritt(.5);
    let s = S.stand();
    assert(Number.isFinite(s.geld) && s.geld >= -1e-6, 'Geld ' + s.geld);
    for (const m in s.lager) assert(s.lager[m] >= -1e-9 && s.lager[m] <= S.lagerMax() + 1e-6, 'Lager');
    assert(S.belegt().size === s.drucker.length + s.arme.length && [...S.belegt()].every(p => p >= 0 && p < S.plaetze()), 'Stellplätze');
    assert(s.arme.every(g => g.band.every(b => b.n > 0) && g.band.length < 9 && (!g.zu || g.phase)), 'Greifarm');
    if (s.drohne && i % 40 === 0) S.fangeDrohne();
    for (const b in s.booster) if (s.booster[b] && !s.aktiv[b]) S.zuende(b);
    if (i % 6) continue;                       // Mensch handelt alle 3 s
    const d = s.drucker.filter(d => d.aus > 2 || d.fehl || (d.aus && !s.team.length))[0];
    if (d) { S.repariere(d.id); S.sammle(d.id, true); }
    for (const m in s.lager) if (!s.f.auto && s.lager[m] < S.lagerMax() * .15 && s.drucker.some(d => S.stoff(d) === m)) S.kaufeMaterial(m, Math.min(S.lagerMax() * .3, s.geld * .5 / S.kgPreis(m)));
    if (s.angebote[0]) S.nimmAn(s.angebote[0].id);
    for (const a of [...s.auftraege]) { a.seit ??= s.t; if (s.t - a.seit > 400 && !a.endlos) S.gibAb(a.id); }   // gemütlich laufen Aufträge nicht ab
    if (s.stat.teile > 30 && !s.tier) S.baueTier(); S.nimmPaeckchen(); S.streichle();
    if (s.ereignis) S.entscheide(Math.floor(Math.random() * S.EREIGNISSE[s.ereignis.id].wahl.length), true);
    for (const v of s.vertragAngebote) if (S.nimmVertrag(v.id) === true) break;
    for (const w of s.team) if (S.punkte(w) > 0) S.lerneTalent(w.id, S.talenteFuer(w)[0]);
    if (s.ort < 3) S.ziehUm(); else S.eroeffne();
    if (s.ort > ort) mark(S.ORTE[ort = s.ort].n); if (s.filialen > fil) mark(S.FILIALEN[(fil = s.filialen) - 1].n);
    const spar = s.ort === 3 && s.filialen ? .1 : .6;
    for (const f of S.FORSCHUNG) if (S.forschPreis(f) < s.geld * (f.max ? spar * .6 : .8)) S.forsche(f.id);
    for (const k in S.DEKO) if (!s.deko[k] && S.DEKO[k].preis < s.geld * .2) S.kaufeDeko(k);
    for (const k in S.ZIMMER) if (S.zimmerPreis(k) < s.geld * .3) S.baueZimmer(k);
    const bau = s.drucker.filter(d => d.st < 5 && S.stufenPreis(d) < s.geld * .3).sort((a, b) => S.stufenPreis(a) - S.stufenPreis(b))[0];
    if (bau) S.verbessere(bau.id);
    while (s.kapseln) S.oeffneKapsel();
    if (S.kapselPreis() < s.geld * .05 && Object.keys(s.figuren).length < 12) S.kaufeKapsel();
    for (const k in S.FIGUREN) if (!s.figuren[k]) S.baueFigur(k);
    for (const k in S.TUEFTEL) S.tueftle(k);
    for (const d of s.drucker) {      // Farben der Reihe nach testen, bestellte zuerst
      const f = d.farbe, p = d.produkt, alle = Object.keys(S.FARBEN), a = s.auftraege.find(a => a.f && a.p === p && !a.wunsch && !S.druckenFuer(a));
      if (a) S.setzeFarbe(d.id, a.f);
      else if (s.auftraege.some(a => a.f === f && a.p === p)) continue;
      else if (!f || (S.entdeckt(p, f) && S.farbWert(p, f) < .2)) S.setzeFarbe(d.id, alle.find(x => !S.entdeckt(p, x)) || alle.find(x => S.farbWert(p, x) === .2));
    }
    if (s.ort && !s.team.some(w => w.art === 'buero')) S.stelleEin('buero');
    if (s.drucker.length > 2 && s.arme.length < 1 + s.ort && S.armPreis() < s.geld * .3 && S.plaetze() > s.drucker.length + s.arme.length) S.kaufeArm();
    for (const g of s.arme) { if (S.armStufenPreis(g) && S.armStufenPreis(g) < s.geld * .1) S.verbessereArm(g.id); if (!S.nachbarn(g).length && i % 60 === 0) S.versetzeArm(g.id, i % 120 ? 1 : -1, 0); }
    if (s.ort && S.packmPreis() && S.packmPreis() < s.geld * .2) S.kaufePackm(); if (S.roboPreis() < s.geld * .2) S.kaufeRobo();
    const packer = s.team.filter(w => w.art === 'pack').length, tech = s.team.length - packer;
    if (packer < s.drucker.length / 4 && s.drucker.length > 2) S.stelleEin('pack');
    if (tech < s.drucker.length / 14 && s.drucker.length > 5) S.stelleEin('tech');
    const frei = Object.keys(S.DRUCKER).filter(S.druckerFrei), beste = frei.sort((a, b) => S.DRUCKER[b].preis - S.DRUCKER[a].preis);
    for (const a of beste) if (S.DRUCKER[a].preis < s.geld * .7) {
      if (S.kaufeDrucker(a) === true) break;
      const alt = s.drucker.filter(d => S.DRUCKER[d.art].preis < S.DRUCKER[a].preis / 2).sort((x, y) => S.DRUCKER[x.art].preis - S.DRUCKER[y.art].preis)[0];
      if (alt && s.drucker.length + s.arme.length >= S.plaetze()) S.verkaufeDrucker(alt.id);
      break;
    }
    if (i % 60 === 0) for (const d of s.drucker) {
      const a = s.auftraege.find(a => S.kannProdukt(d, a.p) === true && (!a.m || S.kannFilament(d, a.m) === true) && d.id % 2);
      // Beste Kombination aus Produkt, Filament und Profil je Druckzeit, Material und Fehlerrisiko eingerechnet
      let best = null;
      for (const p in S.PRODUKTE) if (S.kannProdukt(d, p) === true) for (const m of d.fil ? S.filamenteFuer(d, p) : [null]) for (let pr = 0; pr < 4; pr++) {
        if (m && pr > S.FILAMENTE[m].voll) continue;
        const w = (S.stueckpreis(p, m, pr) - S.PRODUKTE[p].kg * S.kgPreis(m || S.DRUCKER[d.art].tech)) / S.PRODUKTE[p].zeit * S.PROFILE[pr].tempo * (m ? S.FILAMENTE[m].tempo : 1) * (1 - 2.5 * Math.min(.4, S.fehler(d, m, pr)));
        if (!best || w > best.w) best = { p, m, pr, w };
      }
      if (a) { S.setzeProdukt(d.id, a.p); if (a.m) S.setzeFilament(d.id, a.m); }
      else { S.setzeProdukt(d.id, best.p); if (best.m) S.setzeFilament(d.id, best.m); S.setzeProfil(d.id, best.pr); }
      for (const u in S.UMBAU) if (S.umbauDa(d, u) === false && S.umbauPreis(d, u) < s.geld * .15 && s.f.asa) S.ruesteNach(d.id, u);
      assert(!d.fil || (S.kannFilament(d, d.fil) === true && d.profil <= S.FILAMENTE[d.fil].voll && (!S.PRODUKTE[d.produkt].nur || S.PRODUKTE[d.produkt].nur.includes(d.fil))), 'Filament passt nicht');
      const k = d.produkt + '/' + (d.fil || '-') + '/' + d.profil; nutzt[k] = (nutzt[k] || 0) + 1;
    }
  }
  const s = S.stand();
  console.log('  Erfolge', Object.keys(s.erfolge).length + '/' + S.ERFOLGE.length, 'Aufgaben', s.leben.aufgaben, 'Drohnen', s.leben.drohnen, 'Patente', S.patentGewinn(), 'Sterne', Object.keys(s.sterne).length, 'Figuren', Object.keys(s.figuren).length, 'Lieblingsfarben', S.liebling(), 'Arme', s.arme.length + ': ' + s.leben.arm + ' Teile', 'Messe', s.leben.silber + '/' + s.leben.gold);
  console.log('  Filamente', JSON.stringify(s.filamente), 'Meistgenutzt', Object.entries(nutzt).sort((a, b) => b[1] - a[1]).slice(0, 9).map(x => x.join(' ')).join(', '));
  const kopie = JSON.parse(JSON.stringify(s)); S.lade(kopie); S.schritt(1);   // Speichern und Laden
  console.log(`Lauf ${l + 1}: ${marken.join(', ')} | gewonnen ${s.gewonnen} | Aufträge ${s.stat.auftraege} | Ruf ${s.ruf} | €/min ${Math.round(S.proMinute())} | Ziel ${s.ziel}/${S.ZIELE.length}`, JSON.stringify(ev));
  if (!(l % 2)) { assert(S.gruendeNeu() === true); for (const k of ['preis', 'tempo', 'plan', 'start', 'preis', 'tempo']) S.kaufePatent(k); assert(S.stand().patente >= 0); }
}
// Spielstände aus früheren Versionen müssen weiter laden
for (const datei of ['altstand', 'altstand2', 'altstand3']) {
  const alt = JSON.parse(require('fs').readFileSync(`${__dirname}/${datei}.json`)).spiel, n = alt.drucker.length, teile = alt.stat.teile, deko = Object.keys(alt.deko || {}).length;
  S.lade(alt); S.schritt(700);
  const s = S.stand();
  assert(s.drucker.length === n && s.leben.teile >= teile && Object.keys(s.deko).length === deko && s.aufgaben.length === 3 && s.drucker.every(d => S.tempo(d) > 0));
  assert(Object.values(s.leben).every(Number.isFinite) && Number.isFinite(s.geld) && Object.keys(S.STOFF).every(m => s.lager[m] >= 0 && s.kurs[m] > 0));
  S.nimmGeschenk('x'); assert(S.nimmGeschenk('x') !== true); assert(S.oeffneKapsel() === true);
}
console.log('Alte Spielstände laden');

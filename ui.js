// Oberfläche: Tafeln, Eingaben, Speichern, Töne und die Spielschleife.
(function () {
  const $ = id => document.getElementById(id), S = Sim, KEY = 'druck-imperium-1', STAND = KEY + ':stand:';
  let name = '';   // Spielername des laufenden Spiels, leer heißt noch nicht benannt
  const rein = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const zahl = (n, k = 0) => n.toLocaleString('de-DE', { maximumFractionDigits: k, minimumFractionDigits: 0 });
  const kurz = n => { const a = Math.abs(n); return a >= 1e9 ? zahl(n / 1e9, 2) + ' Mrd.' : a >= 1e6 ? zahl(n / 1e6, 2) + ' Mio.' : a >= 1e5 ? zahl(n / 1e3) + ' Tsd.' : zahl(a >= 100 ? Math.floor(n) : n, a >= 100 ? 0 : a % 1 > .005 ? 1 : 0); };
  const eur = n => kurz(n) + '\u00a0€';
  const zeit = t => { t = Math.max(0, Math.ceil(t / S.RUHE));   // Spielsekunden in echte
    return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  const esc = t => String(t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const TAFELN = { laden: 'Shop', auftraege: 'Aufträge', forschung: 'Forschung', material: 'Lager', team: 'Team', betrieb: 'Betrieb', buch: 'Nachschlagebuch' };
  // Jede Tafel beginnt mit ihrer Übersicht, alles Weitere liegt auf eigenen Seiten mit Zurück-Knopf
  const HAUPT = { laden: 'drucker', auftraege: 'kunden', forschung: 'neu', material: 'lager', team: 'start', betrieb: 'lage', buch: 'start', info: 'start' }, reiter = { ...HAUPT };
  const UNTER = {
    laden: { raeume: 'Räume', deko: 'Einrichtung', look: 'Wände und Boden', booster: 'Booster', sammlung: 'Sammlung', tier: 'Werkstatttier' },
    auftraege: { projekte: 'Projekte', werke: 'Deine Werke', vertraege: 'Verträge', endlos: 'Endlosaufträge', woche: 'Wochenziele', aufgaben: 'Aufgaben', stamm: 'Stammkunden', post: 'Dankespost' },
    forschung: { besser: 'Verbesserungen', tuefteln: 'Tüfteln' }, material: { teile: 'Fertige Teile', kunde: 'Filamentkunde' }, team: { leute: 'Deine Leute' },
    betrieb: { zahlen: 'Zahlen', filialen: 'Filialen', markt: 'Markt', erfolge: 'Erfolge', patente: 'Patente', kalender: 'Feste und Wetter', einstellungen: 'Einstellungen' },
    buch: { auftraege: 'Aufträge und Farben', filament: 'Welches Filament?', sammeln: 'Kapseln und Splitter', lager: 'Lager und Vorrat', preise: 'Was bringt mehr Geld?', fehler: 'Fehldrucke und Wartung', helfer: 'Helfer und Förderbänder', raeume: 'Räume und Gemütlichkeit', welt: 'Wetter, Feste und Besuch', wachsen: 'Ruf, Forschung, Umzug' },
  };
  const heute = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const AUFGABE = { teile: a => `Verkaufe ${zahl(a.n)}× ${S.PRODUKTE[a.p].n}`, auftrag: a => a.n > 1 ? `Erfülle ${a.n} Aufträge` : 'Erfülle einen Auftrag', hand: a => `Leere ${a.n} Drucker von Hand`, drohne: () => 'Fange eine Lieferdrohne', ausbau: a => a.n > 1 ? `Baue Drucker ${a.n}-mal aus` : 'Baue einen Drucker aus', umsatz: a => `Nimm ${eur(a.n)} ein`, fix: a => `Beseitige ${a.n} Fehldrucke` };
  const wochenNr = () => Math.floor((Date.now() / 864e5 + 3) / 7);
  const hochkant = matchMedia('(max-width: 760px) and (min-height: 501px)'), flach = matchMedia('(max-height: 500px)'), finger = matchMedia('(pointer: coarse)').matches;
  const GRAFIK = { auto: 'automatisch', schoen: 'schön', sparsam: 'sparsam' };
  let grafik = 'auto', nachschub = null, wischTipp = false;
  let tempo = 1, tafel = null, gewaehlt = null, bilder = {}, gedrueckt = false, letzteHtml = '', ton = true, werk = true, musik = true, laut = 1;

  // ---- Töne
  let ak;
  function piep(f, d = .09, art = 'triangle', v = .06, spaeter = 0) {
    if (!ton || !ak || ak.state !== 'running') return;
    const o = ak.createOscillator(), g = ak.createGain(), t = ak.currentTime + spaeter;
    o.type = art; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g).connect(ak.destination); o.start(t); o.stop(t + d);
  }
  let grossZuletzt = -1e6;
  const klang = { geld: () => { piep(587, .3, 'sine', .05); piep(880, .4, 'sine', .03, .08); }, kauf: () => { piep(330, .25, 'sine', .05); piep(494, .35, 'sine', .04, .1); }, nein: () => piep(196, .3, 'sine', .05), fehl: () => piep(165, .5, 'sine', .035),
    gross: () => { const t = performance.now(); if (!selbst && t - grossZuletzt < 15000) return; grossZuletzt = t; [392, 494, 587].forEach((f, i) => piep(f, .9, 'sine', .035, i * .16)); } };
  addEventListener('pointerdown', () => { try { ak = ak || new AudioContext(); if (ak.state === 'suspended') ak.resume().catch(() => {}); } catch {} gedrueckt = true; }, true);
  for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => setTimeout(() => { gedrueckt = false; }), true);

  // ---- Hinweise
  // Immer nur eine Meldung, der Rest wartet. Antworten auf eigene Handgriffe (selbst) kommen sofort,
  // leise Meldungen nur, wenn gerade lange Ruhe war.
  let warte = [], selbst = false, letzterHinweis = -1e6;
  function hinweis(t, art = '', leise = false) {
    const h = $('hinweise'), jetzt = performance.now();
    if (leise && !selbst && (h.firstChild || warte.length || jetzt - letzterHinweis < 30000)) return;
    if (selbst || art === 'schlecht') { h.replaceChildren(); zeigeHinweis(t, art); return; }
    if (h.firstChild) { if (h.firstChild.textContent !== t && !warte.some(w => w[0] === t)) warte.push([t, art]); if (warte.length > 2) warte.shift(); return; }
    zeigeHinweis(t, art);
  }
  function zeigeHinweis(t, art) {
    const h = $('hinweise'), d = document.createElement('div'); d.textContent = t.replace(/ (%|€)/g, '\u00a0$1'); d.className = art; h.append(d); letzterHinweis = performance.now();
    setTimeout(() => { if (!d.isConnected) return; d.remove(); letzterHinweis = performance.now(); setTimeout(() => { if (!h.firstChild && warte.length) zeigeHinweis(...warte.shift()); }, 1200); }, 4600);
  }
  // Verkäufe laufen zusammen und steigen nur alle paar Sekunden als ein Betrag auf
  let flugSumme = 0, flugZeit = 0;
  function erloes(summe, x, z) {
    flugSumme += summe; const jetzt = performance.now(); if (!selbst && jetzt - flugZeit < 3000) return;
    flug('+' + eur(flugSumme), x, z); flugSumme = 0; flugZeit = jetzt;
  }
  function flug(t, x, z) {
    const f = $('flug'); if (f.children.length > 10 || document.hidden) return;
    const p = Welt.aufSchirm(x, 2.2, z), e = document.createElement('span');
    e.textContent = t; e.style.left = p.x + 'px'; e.style.top = p.y + 'px'; f.append(e); setTimeout(() => e.remove(), 2000);
  }
  function frage(titel, text, knoepfe) {
    const d = $('dialog');
    d.innerHTML = `<h2>${titel}</h2><p>${text}</p><div class="knoepfe">${knoepfe.map((k, i) => `<button class="k ${i ? '' : 'h'}" data-i="${i}">${k[0]}</button>`).join('')}</div>`;
    d.onclick = e => { const b = e.target.closest('[data-i]'); if (b) { d.close(); const f = knoepfe[b.dataset.i][1]; if (f) { selbst = true; try { f(); } finally { selbst = false; } } } };
    if (!d.open) d.showModal();
  }

  let letzterFehl = 0;
  const grundZuletzt = {};
  S.beiEreignis((art, d) => {
    const P = p => S.PRODUKTE[p].n;
    if (art === 'eingelagert' && selbst) flug(`${d.n}× ins Lager`, d.ort.x, d.ort.z);
    if (art === 'verkauf' && d.summe) Welt.versand(d.n - d.imAuftrag);
    if (art === 'verkauf') { if (d.summe) erloes(d.summe, d.ort.x, d.ort.z); else if (selbst) flug(`${d.imAuftrag}× Auftrag`, d.ort.x, d.ort.z); }
    else if (art === 'projekt') { const P = S.PROJEKTE[d.p.i]; klang.gross(); Welt.abholung(d.p.i); setTimeout(() => { if ($('dialog').open) { hinweis(`„${P.n}“ ist fertig: +${eur(d.p.lohn)}`, 'gut'); return; } frage(P.n, `${szene(d.p.i, d.p.teile.map(t => t.ton), 'gross-bild')}${P.wer}: „${P.danke}“<br><br>Du bekommst <b>${eur(d.p.lohn)}</b>, <b>${d.p.ruf} Ruf</b>, <b>${S.PROJEKTSPLITTER} Splitter</b> und <b>eine Kapsel</b>.`, [['Schön'], ['Nächstes Projekt', () => oeffne('auftraege', 'projekte')]]); }, 300); }
    else if (art === 'auftragFertig') {
      const gast = d.a.wunsch && d.a.wunsch.g, selbstAb = gast || (S.STAMM[d.a.kunde] && !d.a.gross && !d.a.endlos); Welt.abholung(selbstAb ? d.a.id : null, gast); klang.gross();
      hinweis(`${selbstAb ? `${gast ? d.a.kunde : S.STAMM[d.a.kunde].wer} holt ${d.a.n}× ${P(d.a.p)} ab` : `Die Post bringt ${d.a.n}× ${P(d.a.p)} zu ${d.a.kunde}`}: +${eur(d.a.lohn)}, +${d.a.ruf} Ruf`, 'gut');
    }
    else if (art === 'auftragWeg') hinweis(`Auftrag für ${d.a.kunde} verpasst: −2 Ruf`, 'schlecht');
    else if (art === 'aufgabe') { hinweis(`Aufgabe erledigt: +${eur(d.a.geld)}${d.a.booster ? ` und ${S.BOOSTER[d.a.booster].n}` : d.a.kapsel ? ' und eine Kapsel' : ''}`, 'gut', true); }
    else if (art === 'farbe') { const f = S.FARBEN[d.f].n; hinweis(d.wert >= .2 ? `Lieblingsfarbe gefunden: ${P(d.p)} in ${f} bringt 20 % mehr` : d.wert ? `${P(d.p)} in ${f} kommt gut an: 8 % mehr` : `${P(d.p)} in ${f} ändert nichts am Preis`, d.wert ? 'gut' : ''); if (d.wert) klang.gross(); if (d.wert >= .2) Welt.konfetti(); }
    else if (art === 'stern') { hinweis(`Stern für ${S.ORTE[d.o].n}: ${d.z.t}. Dazu gibt es eine Kapsel.`, 'gut'); klang.gross(); Welt.konfetti(); }
    else if (art === 'disponent') hinweis(`Disponent nimmt an: ${d.a.n}× ${P(d.a.p)}`, '', true);
    else if (art === 'messe') { hinweis('Maker-Messe! Nimm heute mehr ein als sonst und hol dir Kapseln.', 'gut'); klang.gross(); }
    else if (art === 'messeEnde') { const m = S.MESSE[d.i]; hinweis(m ? `Messe vorbei: ${m.n}, ${m.kapseln > 1 ? m.kapseln + ' Kapseln' : 'eine Kapsel'}` : 'Messe vorbei. Für Bronze hat es diesmal nicht gereicht.', m ? 'gut' : ''); if (m) { klang.gross(); Welt.konfetti(); } }
    else if (art === 'selbstlager') hinweis(`${P(d.p)}: Es ist nichts mehr bestellt. Die nächsten ${zahl(d.n)} kommen ins Lager.`, '', true);
    else if (art === 'routine') hinweis(`${S.DRUCKER[d.d.art].n} ist eingespielt, Stufe ${d.r}: 5 % schneller`, 'gut', true);
    else if (art === 'figur') {
      const f = S.FIGUREN[d.id]; klang.gross(); if (d.neu) Welt.konfetti();
      const rest = S.stand().kapseln;
      frage(f.n, `<span class="figur">${bild('f_' + d.id)}</span><b>${S.SELTEN[f.s].n}</b>, Reihe ${f.set}. ${d.neu ? 'Neu in deiner Sammlung: alle Preise dauerhaft +1 %.' : `Die hast du schon, dafür gibt es ${d.splitter} Splitter. Einlösen kannst du sie unter „Forschung“ beim Tüfteln.`}${d.reihe ? ' Die Reihe ist komplett: alle Drucker +3 % Tempo.' : ''}`, [...(rest ? [[`Noch eine öffnen (${rest})`, () => S.oeffneKapsel()]] : []), ['Schließen']]);
    }
    else if (art === 'erfolg') { hinweis(`Erfolg „${d.e.n}“: alle Preise dauerhaft +1 %`, 'gut'); klang.gross(); }
    else if (art === 'meister') { hinweis(`${P(d.p)}: Meisterstufe ${d.st}, Preis +4 %`, 'gut', true); }
    else if (art === 'ausgebaut') { const o = S.platzPos(d.d.platz); Welt.konfetti(o.x, 1.6, o.z, 26); }
    else if (art === 'armGebaut') { const o = S.platzPos(d.g.platz); Welt.konfetti(o.x, 1.6, o.z, 26); if (!S.nachbarn(d.g).length) hinweis('Hier hat der Greifarm keinen Nachbarn. Versetz ihn neben einen Drucker.'); }
    else if (art === 'deko') { hinweis(`${S.DEKO[d.id].n} aufgestellt${S.DEKO[d.id].info ? ': ' + S.DEKO[d.id].info : ''}`, 'gut'); Welt.konfetti(); }
    else if (art === 'zimmer') { const o = S.zimmerOrt().find(z => z.id === d.id); hinweis(`${S.ZIMMER[d.id].n} ${d.st > 1 ? 'ausgebaut' : 'gebaut'}: ${S.zimmerInfo(d.id, d.st)}`, 'gut'); Welt.konfetti(o.x, 1.6, o.z, 40); klang.gross(); }
    else if (art === 'gast') hinweis(`Besonderer Besuch: ${d.a.kunde} wartet vor der Tür`, '', true);
    else if (art === 'post') hinweis(`${S.STAMM[d.b.k] ? S.STAMM[d.b.k].wer : d.b.k} hat dir ein Foto geschickt`, 'gut', true);
    else if (art === 'paeckchen') { klang.gross(); Welt.konfetti(); hinweis(`${S.FESTE[d.f.id].n}: Im Päckchen war eine Kapsel`, 'gut'); }
    else if (art === 'tier') { klang.gross(); Welt.konfetti(); frage('Dein Werkstatttier ist fertig', `${tierBild ? `<img class="tierbild" src="${tierBild(S.stand().tier)}" alt="">` : ''}Alle Teile sitzen, und es blinzelt dich an. Wie soll es heißen?<br>${nameFeld()}`, [['So soll es heißen', nenne]]); }
    else if (art === 'geplant') hinweis(`${d.a.n - d.a.da}× ${P(d.a.p)} eingeplant bei ${S.DRUCKER[d.d.art].n}`, 'gut', true);
    else if (art === 'robo') { const o = S.ladePlatz(d.n - 1); hinweis('Dein Roboter ist startklar', 'gut'); Welt.konfetti(o.x, 1, o.z, 26); klang.gross(); }
    else if (art === 'packm') { const o = S.raum().dock; hinweis(d.st > 1 ? 'Verpackungsmaschine ausgebaut' : 'Die Verpackungsmaschine steht am Versandtisch', 'gut'); Welt.konfetti(o.x + 1.3, 1.6, o.z, 26); klang.gross(); }
    else if (art === 'gemuet') hinweis(`Deine Werkstatt ist jetzt: ${S.GEMUET[d.st][1]}`, 'gut');
    else if (art === 'booster') { hinweis(`${S.BOOSTER[d.id].n} läuft`, 'gut'); klang.gross(); }
    else if (art === 'drohne') hinweis(S.gemuetlich() ? 'Eine Lieferdrohne kreist über der Werkstatt. Tipp sie an, wenn du magst.' : 'Eine Lieferdrohne ist da. Fang sie, bevor sie wegfliegt!', '', S.gemuetlich());
    else if (art === 'gefangen') { const o = Welt.drohnenOrt && Welt.drohnenOrt(); if (o) Welt.konfetti(o.x, o.y, o.z, 40); hinweis(`Paket gefangen: ${d.geld ? '+' + eur(d.geld) : d.ruf ? `+${d.ruf} Ruf` : S.BOOSTER[d.booster].n}`, 'gut'); klang.geld(); }
    else if (art === 'geschenk') { Welt.konfetti(); klang.gross(); frage(`Tagesgeschenk ${d.tag} von 7`, `Du bekommst ${eur(d.geld)}${d.booster.length ? `, ${d.booster.map(b => S.BOOSTER[b].n).join(', ')}` : ''}${d.kapseln ? `, ${d.kapseln > 1 ? d.kapseln + ' Kapseln' : 'eine Kapsel'}` : ''}. Morgen wartet das nächste. Verpasst du einen Tag, geht es trotzdem hier weiter.`, [['Danke']]); }
    else if (art === 'ereignis') { hinweis(`${S.EREIGNISSE[d.e.id].n}: ${S.gemuetlich() ? 'Entscheide, wenn du Zeit hast' : 'Deine Entscheidung ist gefragt'}`); piep(520, .5, 'sine', .035); }
    else if (art === 'entschieden') hinweis(d.selbst ? d.t : `${d.n}: nicht entschieden. ${d.t}`);
    else if (art === 'ereignisGeld') { hinweis(`−${eur(-d.b)}`, 'schlecht'); klang.nein(); }
    else if (art === 'treue') { hinweis(`${d.k}: Treuestufe ${d.t}, zahlt ab jetzt ${d.t * 5} % mehr`, 'gut'); klang.gross(); }
    else if (art === 'teamStufe') hinweis(`${d.w.name} ist jetzt Stufe ${d.st}${S.punkte(d.w) > 0 ? '. Wähl unter „Team“ ein Talent' : ''}`, 'gut', true);
    else if (art === 'vertragAngebot') hinweis('Eine Firma bietet dir einen Vertrag an', '', true);
    else if (art === 'vertragTag') { if (!d.gut && !S.gemuetlich()) hinweis(`${d.v.firma}: Tagesmenge verfehlt. Beim nächsten Mal endet der Vertrag.`, 'schlecht'); }
    else if (art === 'vertragWeg') { hinweis(`${d.v.firma} kündigt den Vertrag`, 'schlecht'); klang.nein(); }
    else if (art === 'vertragFertig') { hinweis(`Vertrag mit ${d.v.firma} erfüllt: ${eur(d.b)} Bonus`, 'gut'); klang.gross(); }
    else if (art === 'uebernommen') { hinweis(`${d.n} gehört jetzt dir: alle Preise +3 %`, 'gut'); klang.gross(); Welt.konfetti(); }
    else if (art === 'gerettet') { hinweis(d.geld ? `Perfekt repariert: der Druck läuft weiter, dazu ${eur(d.geld)}` : 'Gerettet: der Druck läuft weiter', 'gut'); klang.gross(); }
    else if (art === 'gewartet') { if (tafel === 'info') hinweis('Gewartet: läuft wieder wie neu', 'gut'); }
    else if (art === 'erweitert') { hinweis(`Expansion ${d.n}: alle Filialen verdienen noch mehr`, 'gut'); klang.gross(); Welt.konfetti(); }
    else if (art === 'endlos') hinweis(`Endlosauftrag Stufe ${d.L} läuft`);
    else if (art === 'endlosWeg') { hinweis(`Endlosauftrag Stufe ${d.a.endlos} nicht geschafft. Du kannst es gleich wieder versuchen.`, 'schlecht'); klang.nein(); }
    else if (art === 'endlosPatent') { hinweis('Fünf Endlosaufträge geschafft: ein Patent', 'gut'); klang.gross(); Welt.konfetti(); }
    else if (art === 'wochenziel') { hinweis('Wochenziel geschafft: 2 Kapseln', 'gut'); klang.gross(); }
    else if (art === 'woche') { hinweis('Alle Wochenziele geschafft: 3 Kapseln und ein Patent', 'gut'); klang.gross(); Welt.konfetti(); }
    else if (art === 'minus') { hinweis(`Dein Konto ist im Minus. Noch ${d.n} ${d.n > 1 ? 'Tage' : 'Tag'} bis zur Pleite.`, 'schlecht'); klang.nein(); }
    else if (art === 'pleite') { schliesse(); Welt.leereKunden(); Welt.umzug(); klang.fehl(); frage('Pleite', 'Du warst drei Tage im Minus. Die Bank schließt deinen Betrieb, und du fängst wieder in der Garage an. Einrichtung, Figuren, Erfolge und Patente behältst du.', [['Neu anfangen']]); }
    else if (art === 'neugruendung') { schliesse(); Welt.leereKunden(); Welt.umzug(); klang.gross(); hinweis(`Neu gegründet: +${d.n} Patente`, 'gut'); }
    else if (art === 'ziel') { hinweis(d.z.geld ? `Ziel erreicht: +${eur(d.z.geld)}` : 'Letztes Ziel erreicht', 'gut'); klang.gross(); }
    else if (art === 'umgebaut') hinweis(`${S.UMBAU[d.u].n} eingebaut`, 'gut');
    else if (art === 'fehldruck' && d.d.grund !== 'haftung' && performance.now() - (grundZuletzt[d.d.grund] || -1e6) > 45000) { grundZuletzt[d.d.grund] = performance.now(); hinweis(`Fehldruck bei ${S.DRUCKER[d.d.art].n}: ${S.GRUND[d.d.grund].n}`, '', true); klang.fehl(); }
    else if (art === 'fehldruck') { if (performance.now() - letzterFehl > 1500) { klang.fehl(); letzterFehl = performance.now(); } }
    else if (art === 'mode') hinweis(`${S.FARBEN[d.f].n} ist in Mode: ${S.MODE * 100} % mehr für solche Teile`, '', true);
    else if (art === 'wunsch') hinweis(`${S.STAMM[d.a.kunde].wer} hat einen Wunschauftrag für dich`, '', true);
    else if (art === 'trend') hinweis(`${P(d.p)} liegt im Trend: 60 % mehr pro Stück`, '', true);
    else if (art === 'erforscht') hinweis(`${d.f.n} erforscht`, 'gut');
    else if (art === 'spende') hinweis('Ein Nachbar schenkt dir 1 kg Filament.', 'gut');
    else if (art === 'umzug') { schliesse(); Welt.umzug(); hinweis(`Willkommen in der neuen ${S.ORTE[S.stand().ort].n}`, 'gut'); klang.gross(); setTimeout(() => Welt.konfetti(), 3400); }
    else if (art === 'filiale') { hinweis(`Filiale ${d.f.n} eröffnet`, 'gut'); klang.gross(); }
    else if (art === 'gewonnen') {
      schliesse(); Welt.feiere(); klang.gross();
      const s = S.stand();
      setTimeout(() => frage('Dein Imperium druckt im Orbit', `Alle sechs Filialen stehen, am Tag ${S.tag()}: ${zahl(s.stat.teile)} Teile verkauft, ${zahl(s.stat.auftraege)} Aufträge erfüllt, ${eur(s.stat.umsatz)} Umsatz. Ab jetzt wächst dein Imperium ohne Ende weiter: mit Endlosaufträgen und Expansionen.`, [['Weiter wachsen'], ['Patente ansehen', () => { reiter.betrieb = 'patente'; oeffne('betrieb'); }]]), 6000);
    }
  });

  // ---- Tafeln
  const knopf = (akt, text, ok, extra = '') => `<button class="k ${ok ? 'h' : 'aus'}" data-akt="${akt}" ${extra}>${text}</button>`;
  const bahn = (id, w, f = '') => `<i class="bahn"${f && ` style="--f:${f}"`}><i data-live="${id}" style="width:${w}%"></i></i>`;
  const bild = b => bilder[b] ? `<img src="${bilder[b]}" alt="">` : '<span></span>';
  // Bausteine der Übersichten: dunkle Bühne oben, Kacheln und Zeilen zu den Unterseiten
  const buehne = (links, titel, text, art = '') => `<div class="buehne ${art}">${links}<p><b>${titel}</b>${text}</p></div>`;
  const wachsen = (b, fort, name) => `<div class="werk" role="img" aria-label="${name}"><div style="transform:${b.lage || 'none'}"><img src="${b.src}" alt=""><img src="${b.src}" alt="" style="clip-path:inset(${(b.u - (b.u - b.o) * fort).toFixed(1)}% 0 0 0)"></div></div>`;
  // Solange eine Seite offen ist, behält jede Liste ihre Reihenfolge. Sonst rutscht beim Kaufen die Zeile unter dem Finger weg.
  // id: Schlüssel eines Eintrags, holen: liefert auch Einträge, die inzwischen herausgefallen sind
  let gemerkt = {};
  const fest = (n, liste, id = x => x, holen) => {
    const m = gemerkt[n] = gemerkt[n] || [], da = new Map(liste.map(x => [id(x), x]));
    for (const k of da.keys()) if (!m.includes(k)) m.push(k);
    return m.filter(k => da.has(k) || holen).map(k => da.has(k) ? da.get(k) : holen(k));
  };
  const kacheln = (t, l) => `<div class="rezept">${l.map(([id, n, wert, zeichen, z]) => `<button data-akt="reiter:${t}:${id}">${zeichen}<span><small>${n}</small>${wert}</span>${z ? `<em>${z}</em>` : ''}</button>`).join('')}</div>`;
  const zeichen = (pfad, f) => `<i class="zeichen" style="--f:${f}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${pfad}"/></svg></i>`;
  const Z = { brief: 'M3 6h18v12H3zM3 7l9 7 9-7', splitter: 'M12 3l6 6-6 12L6 9zM6 9h12M12 3l-2 6 2 12 2-12z', haken: 'M5 12l5 5L19 7', kalender: 'M4 6h16v14H4zM4 11h16M8 3v5M16 3v5', liste: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01', herz: 'M12 20C4 14 3 10 5 7c2-3 6-2 7 1 1-3 5-4 7-1 2 3 1 7-7 13z', vertrag: 'M6 3h9l4 4v14H6zM9 12h7M9 16h5', welt: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18', kuchen: 'M12 3v9l7 5A9 9 0 1112 3zM15 3a8 8 0 016 7h-6z', pokal: 'M7 4h10v6a5 5 0 01-10 0zM7 6H4c0 4 1 5 3 5M17 6h3c0 4-1 5-3 5M12 15v5M8 20h8', patent: 'M12 3l2.600 5.500 6 .8-4.400 4.200 1.100 6L12 16.600 6.700 19.500l1.100-6L3.400 9.300l6-.8z', zahlen: 'M5 20V12M12 20V5M19 20v-9', rahmen: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4', regler: 'M4 7h9M17 7h3M15 5v4M4 17h3M11 17h9M9 15v4', hoch: 'M12 20V5M6 11l6-6 6 6', buch: 'M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14' };
  const STERN = '<svg class="stern" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1l2.7 6 6.3.7-4.7 4.4 1.3 6.4-5.6-3.200-5.6 3.200 1.3-6.4L1 7.700 7.300 7z"/></svg>';
  const stufen = (l, max) => `<div class="stufen" role="img" aria-label="Stufe ${l} von ${max}">${'<i class="an"></i>'.repeat(l)}${'<i></i>'.repeat(max - l)}</div>`;
  const serie = (s, a) => { const n = s.drucker.filter(d => d.art === a).length, i = S.serie(a), z = S.SERIE[i]; return n ? `<p>${n} im Einsatz${i ? `, Serienbonus +${i * 5}\u00a0%` : ''}${z ? `, nächster bei ${z}` : ''}</p>` : ''; };
  const druckzeit = d => S.PRODUKTE[d.produkt].zeit / S.tempo(d) / S.RUHE;
  const schritt3 = (k, v, um, ab) => `<div class="stell"><button class="k" data-akt="einz:${k}:${ab}" aria-label="weniger">−</button><b>${v}</b><button class="k" data-akt="einz:${k}:${um}" aria-label="mehr">+</button></div>`;
  // ---- Drucker: eine kurze Übersicht, jede Auswahl hat ihre eigene Seite
  const SEITEN = { plan: 'Druckplan', produkt: 'Produkt', filament: 'Filament', farbe: 'Farbe', qualitaet: 'Qualität', preis: 'Preis und Vorrat', technik: 'Ausbau und Wartung' };
  const nameFeld = () => `<input id="tiername" class="feld" maxlength="16" autocomplete="off" aria-label="Name deines Werkstatttiers" value="${esc(S.stand().tier.name)}">`, nenne = () => { const f = $('tiername'); if (f) S.nenneTier(f.value); };
  const streichle = () => { const r = S.streichle(); if (!r) return; Welt.freu(); klang.kauf(); if (r === 'fund') hinweis(`${esc(S.stand().tier.name)} hat beim Herumfahren einen Splitter gefunden`, 'gut'); };
  let foto = null, tierBild = null;
  let teilBild = null, projektBild = null, planNeu = { p: '', f: '', n: 10 };
  const proz = x => Math.round(x * 100) + '\u00a0%';
  // Was eine Einstellung in einer echten Minute bringt, Material und Fehldrucke abgezogen
  const proMin = (d, anders) => { const x = { ...d, ...anders }; return 60 / druckzeit(x) * (S.stueckpreis(x.produkt, x.fil, x.profil, S.zusatz(x), S.farbeVon(x)) * (1 - S.fehler(x, x.fil, x.profil)) - S.kg(x) * S.kgPreis(S.stoff(x))); };
  const kippe = (akt, an, n, t, geht = true) => `<button class="kippe" role="switch" aria-checked="${an}" data-akt="${akt}" ${geht ? '' : 'disabled'}><span><b>${n}</b>${t}</span><i></i></button>`;
  const liedTafel = () => !musik ? '' : `<h3>Lautstärke der Musik</h3><div class="wahl drei knapp" role="group" aria-label="Lautstärke der Musik">${['Leise', 'Normal', 'Laut'].map((n, i) => `<button data-akt="laut:${i}" aria-pressed="${laut === i}"><b>${n}</b></button>`).join('')}</div>
      <h3>Lieder</h3><p class="leise">Sie laufen von selbst abwechselnd. Tippe auf eines, um es gleich zu hören.</p><div class="wahl knapp" role="group" aria-label="Lieder">${Musik.LIEDER.map((l, i) => `<button data-akt="lied:${i}" aria-pressed="${Musik.jetzt() === i}"><b>${l.n}</b></button>`).join('')}</div>`;
  const weiter = (seite, n, t, warn, tafel = 'info') => `<button class="weiter" data-akt="reiter:${tafel}:${seite}"><span><b>${n}</b><small class="${warn ? 'minus' : ''}">${t}</small></span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 4l6 6-6 6"/></svg></button>`;
  const DRUCKERSEITE = {
    start(s, d) {
      const D = S.DRUCKER[d.art], P = S.PRODUKTE[d.produkt], Fi = S.FILAMENTE[d.fil], G = S.GRUND[d.grund] || S.GRUND.haftung, gleich = s.drucker.filter(x => x.art === d.art).length;
      const b = teilBild ? teilBild(d) : { src: bilder[d.produkt] || '', o: 15, u: 85, lage: 'none' }, fort = d.fehl || d.leer ? 0 : !d.laeuft && d.aus ? 1 : d.fort, farbe = S.farbeVon(d);
      const postenText = j => `${S.PRODUKTE[j.p].n}${j.f ? ' in ' + S.FARBEN[j.f].n : ''}`, naechst = d.plan[0] || d.basis, geplant = d.plan.length + (d.jetzt ? 1 : 0);
      const stand = S.planWartet(d) && !d.fehl ? `<b>Gleich geht es weiter</b>Sobald die Ablage leer ist${naechst ? `, folgt ${postenText(naechst)}` : ''}.` : d.fehl ? `<b>Fehldruck: ${G.n}</b>${G.tipp}` : d.leer ? `<b>${S.STOFF[S.stoff(d)].n} ist leer</b>Der Drucker wartet auf Nachschub.` : !d.laeuft && d.aus ? '<b>Ablage voll</b>Sammle die Teile ein, dann geht es weiter.' : `<b>${eur(S.stueckpreis(d.produkt, d.fil, d.profil, S.zusatz(d), farbe))} je Teil</b>${(k => k > 1 ? `${k} Stück in ${zahl(druckzeit(d) * k, 1)} s` : `${zahl(druckzeit(d), 1)} s Druckzeit`)(d.laeuft && d.je || S.DRUCKER[d.art].platte)}<small>Pausiert, solange du hier bist</small>`;
      const knopfreihe = d.fehl ? '<button class="k h" data-akt="rette">Selbst reparieren</button><button class="k" data-akt="fix">Nur abräumen</button>' : d.leer ? '<button class="k h" data-tafel="material">Material kaufen</button>' : '';
      const einsammeln = d.aus && !d.fehl ? `<button class="k h" data-akt="sammle"><span data-live="aus">${d.aus}</span> ${d.aus > 1 ? 'Teile' : 'Teil'} einsammeln</button>` : '';
      const kachel = (seite, n, wert, zeichen) => `<button data-akt="reiter:info:${seite}">${zeichen}<span><small>${n}</small>${wert}</span></button>`;
      const vor = S.vorratStufe(d.produkt), rest = S.PROFILE[d.profil];
      return `${buehne(wachsen(b, fort, `${P.n}, ${Math.round(fort * 100)} % gedruckt`), ...stand.split('</b>').map(x => x.replace('<b>', '')), d.fehl ? 'kaputt' : '')}
        ${knopfreihe || einsammeln ? `<div class="aktion ${d.fehl ? 'zwei' : ''}">${knopfreihe}${einsammeln}</div>` : ''}${fuerWen(s, d)}
        <div class="rezept">${kachel('produkt', 'Produkt', P.n, bild(d.produkt))}${Fi ? kachel('filament', 'Filament', Fi.n, bild('s_' + d.fil)) : ''}${kachel('farbe', 'Farbe', d.bunt ? 'Bunt' : d.farbe ? S.FARBEN[d.farbe].n : 'Natur', `<i class="klecks ${d.bunt ? 'bunt' : ''}" style="${!d.bunt && farbe ? `background:${S.FARBEN[farbe].f}` : ''}"></i>`)}${kachel('qualitaet', 'Qualität', rest.n, `<i class="schichten s${d.profil}"></i>`)}${Fi ? '' : kachel('preis', 'Preis und Vorrat', S.PREISE[S.preisStufe(d.produkt)].n, '<i class="klecks geld">€</i>')}</div>
        ${!Fi ? '' : weiter('preis', 'Preis und Vorrat', `${['Günstiger', 'Normaler', 'Hoher'][S.preisStufe(d.produkt)]} Preis, ${vor ? `${zahl(S.vorratZiel(d.produkt))} auf Vorrat` : 'kein Vorrat'}`)}
        ${S.planMax() ? weiter('plan', 'Druckplan', d.jetzt ? `Noch ${zahl(Math.max(0, d.jetzt.n))}× ${postenText(d.jetzt)}${d.plan.length ? `, danach ${d.plan.length} weitere` : ''}` : geplant ? `${geplant} geplant` : 'Nacheinander Verschiedenes drucken') : ''}
        ${weiter('technik', 'Ausbau und Wartung', d.zust < .5 ? `Abgenutzt: Zustand ${proz(d.zust)}` : `Stufe ${d.st} von 5, Zustand ${proz(d.zust)}`, d.zust < .5)}
        ${gleich > 1 ? `<div class="aktion unten"><button class="k" data-akt="alle">Alle ${gleich} ${D.n} so einstellen</button><p class="leise">Produkt${Fi ? ', Filament' : ''} und Qualität. Die Farben bleiben.</p></div>` : ''}`;
    },
    plan(s, d) {
      const max = S.planMax(), was = j => `${S.PRODUKTE[j.p].n}${j.m && j.m !== 'pla' ? ' aus ' + S.FILAMENTE[j.m].n : ''}${j.f ? ' in ' + tupf(j.f) : ''}`, fuer = j => { const a = j.a && s.auftraege.find(a => a.id === j.a); return a ? `<p>Für ${S.STAMM[a.kunde] ? S.STAMM[a.kunde].wer : esc(a.kunde)}</p>` : ''; };
      if (!max) return '<p class="leise">Den Druckplan schaltest du unter „Forschung“ bei den Verbesserungen frei.</p><div class="aktion"><button class="k h" data-akt="seite:forschung:besser">Zu den Verbesserungen</button></div>';
      const l = Object.keys(S.PRODUKTE).filter(p => S.kannProdukt(d, p) === true); if (!l.includes(planNeu.p)) planNeu = { p: d.produkt, f: '', n: 10 };
      const voll = d.plan.length >= max, auf = s.auftraege.filter(a => S.fehltFuer(d, a).length && !S.geplantBei(a) && S.planbar(a).includes(d));
      return '<p class="leise">Der Drucker arbeitet die Liste ab und wechselt, sobald seine Ablage leer ist.</p>' + (d.jetzt ? `<h3>Gerade</h3><div class="zeile">${bild(d.jetzt.p)}<div><h4>${was(d.jetzt)}</h4><p>noch <b data-live="pn">${zahl(Math.max(0, d.jetzt.n))}</b> Stück</p>${fuer(d.jetzt)}</div><button class="k" data-akt="planweg:-1">Beenden</button></div>` : '') +
        (d.plan.length ? `<h3>Danach</h3>${d.plan.map((j, i) => `<div class="zeile">${bild(j.p)}<div><h4>${zahl(j.n)}× ${was(j)}</h4>${fuer(j)}</div><div class="knoepfe spalte">${i ? `<button class="k" data-akt="planvor:${i}">Früher</button>` : ''}<button class="k" data-akt="planweg:${i}">Entfernen</button></div></div>`).join('')}` : '') +
        (d.jetzt || d.plan.length ? `<p class="leise">Zum Schluss druckt er wieder ${d.basis ? was(d.basis) : was({ p: d.produkt, m: d.fil, f: d.farbe })}.</p>` : '') +
        (voll ? '<p class="leise">Der Plan ist voll.</p>' : (auf.length ? `<h3>Aufträge einplanen</h3>${auf.map(a => `<div class="zeile">${bild(a.p)}<div><h4>${a.n - a.da}× ${was(a)}</h4><p>Für ${S.STAMM[a.kunde] ? S.STAMM[a.kunde].wer : esc(a.kunde)}</p></div>${knopf('planauf:' + a.id + ':' + d.id, 'Einplanen', true)}</div>`).join('')}` : '') +
          `<h3>Selbst planen</h3><div class="auswahl planwahl" role="group" aria-label="Produkt">${l.map(p => `<button data-akt="planp:${p}" aria-pressed="${planNeu.p === p}">${bild(p)}<b>${S.PRODUKTE[p].n}</b></button>`).join('')}</div>
          <div class="tupfen" role="group" aria-label="Farbe">${[['', { n: 'Natur', f: '' }], ...Object.entries(S.FARBEN)].map(([f, x]) => `<button data-akt="planf:${f}" aria-pressed="${planNeu.f === f}" aria-label="${x.n}" title="${x.n}"><i style="${f ? 'background:' + x.f : ''}"></i></button>`).join('')}</div>
          <div class="aktion planende"><div class="stell"><button class="k" data-akt="plann:-5" aria-label="weniger">−</button><b>${planNeu.n} Stück</b><button class="k" data-akt="plann:5" aria-label="mehr">+</button></div><button class="k h" data-akt="plandazu">${S.PRODUKTE[planNeu.p].n}${planNeu.f ? ' in ' + S.FARBEN[planNeu.f].n : ''} einplanen</button></div>`);
    },
    produkt(s, d) {
      const D = S.DRUCKER[d.art], l = Object.entries(S.PRODUKTE).filter(([p, x]) => x.tech === D.tech && S.produktFrei(p)).map(([p, x]) => {
        const geht = S.kannProdukt(d, p) === true, m = !d.fil ? null : !x.nur || x.nur.includes(d.fil) ? d.fil : S.filamenteFuer(d, p)[0];
        return { p, x, geht, m, w: geht ? proMin(d, { produkt: p, fil: m, profil: m ? Math.min(d.profil, S.FILAMENTE[m].voll) : d.profil }) : -1 };
      }).sort((a, b) => b.geht - a.geht);
      return `<p class="leise">Was pro Minute übrig bleibt. ${S.auswahl() ? `Deine ${S.sorten()} verschiedenen Produkte bringen <b class="plus">${proz(S.auswahl())} mehr</b>.` : 'Druckst du Verschiedenes, zahlen alle Kunden mehr.'}</p><div class="wahl schlicht">${l.map(({ p, x, geht, m, w }) => {
        const best = s.auftraege.some(a => a.p === p) || s.projekt && s.projekt.teile.some(t => t.p === p && t.da < t.n) || s.vertraege.some(v => v.p === p && v.da < v.n), q = s.nachfrage[p];
        const marke = best ? '<em class="gut">Bestellt</em>' : s.trend && s.trend.p === p ? '<em class="gut">Im Trend</em>' : geht && q < .75 ? `<em>Nachfrage ${proz(q)}</em>` : '';
        return `<button data-akt="produkt:${p}" aria-pressed="${d.produkt === p}" class="${geht ? '' : 'zu-kalt'}">${marke}${bild(p)}<b>${x.n}</b>${geht ? `<small><span data-live="p${p}">${eur(w)}</span> pro Minute</small>${m !== d.fil ? `<small>wechselt zu ${S.FILAMENTE[m].n}</small>` : ''}` : `<small>Braucht ${x.nur ? x.nur.slice(0, 2).map(m => S.FILAMENTE[m].n).join(' oder ') : 'einen anderen Drucker'}</small>`}</button>`; }).join('')}</div>`;
    },
    filament(s, d) {
      const P = S.PRODUKTE[d.produkt], l = Object.entries(S.FILAMENTE).filter(([m]) => S.filamentFrei(m)).map(([m, f]) => ({ m, f, k: S.kannFilament(d, m), passt: !P.nur || P.nur.includes(m) })).sort((a, b) => (b.k === true && b.passt) - (a.k === true && a.passt));
      // Empfohlen ist, was ein Auftrag verlangt, sonst was am meisten bringt. Bei Wunschaufträgen wird nichts verraten.
      const geeignet = l.filter(x => x.k === true && x.passt), mitWunsch = s.auftraege.some(a => a.p === d.produkt && a.wunsch && a.wunsch.m), best = s.auftraege.find(a => a.p === d.produkt && a.m && geeignet.some(x => x.m === a.m));
      const ertrag = m => proMin(d, { fil: m, profil: Math.min(d.profil, S.FILAMENTE[m].voll) }), tipp = best ? best.m : mitWunsch || geeignet.length < 2 ? null : geeignet.reduce((a, x) => ertrag(x.m) > ertrag(a) * 1.01 ? x.m : a, geeignet[0].m);
      const warum = !tipp ? '' : best ? `${S.STAMM[best.kunde] ? S.STAMM[best.kunde].wer : esc(best.kunde)} hat ${P.n} aus ${S.FILAMENTE[tipp].n} bestellt.` : P.passt === tipp ? `${P.n} aus ${S.FILAMENTE[tipp].n} ist besonders gefragt, Kunden zahlen dafür 20 % mehr.` : tipp === 'pla' ? 'PLA druckt am schnellsten und kostet wenig. Für dieses Produkt bringt das gerade am meisten.' : `${S.FILAMENTE[tipp].n} ist ${S.FILAMENTE[tipp].plus}. Kunden zahlen dafür so viel mehr, dass es gerade am meisten bringt.`;
      return fuerWen(s, d) + (tipp ? `<p class="leise"><b>Empfohlen: ${S.FILAMENTE[tipp].n}.</b> ${warum}</p>` : mitWunsch ? '<p class="leise">Für den Wunschauftrag: Lies, was der Kunde braucht, und such das Filament mit der passenden Stärke.</p>' : '') + `<div class="auswahl">${l.map(({ m, f, k, passt }) => {
        const geht = k === true && passt, pr = Math.min(d.profil, f.voll), fe = geht ? S.fehler(d, m, pr) : 0;
        return `<button data-akt="filament:${m}" aria-pressed="${d.fil === m}" ${geht ? '' : 'disabled'}>${bild('s_' + m)}<span><b>${f.n}${m === tipp ? ' <em class="rat">Empfohlen</em>' : ''}</b><small>${k !== true ? k : !passt ? `Nicht geeignet für ${P.n}.` : f.plus}</small>${geht && P.passt === m ? '<small class="plus">Für dieses Produkt besonders gefragt</small>' : ''}${fe >= .08 ? `<small class="minus">${proz(fe)} Fehldrucke</small>` : ''}</span>${geht ? `<span class="wert2"><b data-live="fp${m}">${eur(proMin(d, { fil: m, profil: pr }))}</b><small>pro Minute</small></span>` : ''}</button>`;
      }).join('')}</div>${Object.keys(S.FILAMENTE).some(m => !S.filamentFrei(m)) ? '<p class="leise">Weitere Filamente schaltest du unter „Forschung“ frei.</p>' : ''}`;
    },
    farbe(s, d) {
      const P = S.PRODUKTE[d.produkt], n = s.drucker.filter(x => x.produkt === d.produkt).length, natur = S.naturFarbe(d.produkt, d.fil);
      const marken = f => { const w = f && S.entdeckt(d.produkt, f) ? S.farbWert(d.produkt, f) : null;
        if (f && s.auftraege.some(a => a.f === f && a.p === d.produkt)) return '<small class="plus">bestellt</small>';
        if (f && s.mode && s.mode.f === f) return `<small class="plus">in Mode</small>`;
        return `<small>${!f ? natur ? `wie ${S.FARBEN[natur].n}` : 'wie gedruckt' : w == null ? 'neu testen' : w ? `+${Math.round(w * 100)} %` : 'neutral'}</small>`; };
      return fuerWen(s, d) + `<div class="farben" role="group" aria-label="Farbe">${[['', { n: 'Natur', f: '' }], ...Object.entries(S.FARBEN)].map(([f, x]) => `<button data-akt="farbe:${f}" aria-pressed="${d.farbe === f}"><i style="${f ? 'background:' + x.f : ''}"></i>${x.n}${marken(f)}</button>`).join('')}</div>
        <p class="leise">${d.bunt ? 'Der Mehrfarbdruck ist an, deshalb zählt die einzelne Farbe gerade nicht.' : d.farbe && !S.entdeckt(d.produkt, d.farbe) ? `Farbtest: <b data-live="ft">${s.probe[d.produkt + ':' + d.farbe] || 0}</b> von ${S.PROBE} Teilen verkauft. Danach weißt du, ob Kunden mehr dafür zahlen.` : 'Zu jedem Produkt gibt es eine Lieblingsfarbe, für die Kunden mehr zahlen.'}</p>
        ${n > 1 ? `<div class="aktion"><button class="k" data-akt="farbealle">Alle ${n} mit diesem Produkt so färben</button></div>` : ''}`;
    },
    qualitaet(s, d) {
      const Fi = S.FILAMENTE[d.fil];
      const profile = `<div class="auswahl profil">${S.PROFILE.map((x, i) => { const geht = !Fi || i <= Fi.voll, fe = S.fehler(d, d.fil, i); return `<button data-akt="profil:${i}" aria-pressed="${d.profil === i}" ${geht ? '' : 'disabled'}><i class="schichten s${i}"></i><span><b>${x.n}</b><small>${geht ? `${eur(S.stueckpreis(d.produkt, d.fil, i, S.zusatz(d), S.farbeVon(d)))} je Teil, ${zahl(druckzeit({ ...d, profil: i }), 1)} s` : `Zu schnell für ${Fi.n}`}</small>${geht && fe >= .08 ? `<small class="minus">${proz(fe)} Fehldrucke</small>` : ''}</span>${geht ? `<span class="wert2"><b>${eur(proMin(d, { profil: i }))}</b><small>pro Minute</small></span>` : ''}</button>`; }).join('')}</div>`;
      if (!Fi) return fuerWen(s, d) + profile;
      const bunt = d.art === 'vier' ? kippe(`einz:bunt:${d.bunt ? 0 : 1}`, !!d.bunt, 'Mehrfarbdruck', S.stufe('bunt') ? 'Preis +35 %, dauert etwas länger' : 'Erst „Mehrfarbdruck“ erforschen, ab 44 Ruf', S.stufe('bunt')) : '';
      const [u, o] = Fi.duese.split('–').map(Number), g = Math.round((u + o) / 2) + d.dt, gut = d.dt === S.besteTemp(d), pm = x => (x >= 1 ? '+' : '−') + Math.abs(Math.round((x - 1) * 100)) + ' %';
      const erw = s.einst < 1 ? '' : `<h3>Füllung</h3><div class="wahl drei">${S.INFILL.map((x, i) => `<button data-akt="einz:inf:${i}" aria-pressed="${d.inf === i}"><b>${x.n}</b><small>${i === 1 ? 'Normal' : `Preis ${pm(x.wert)}`}</small>${i === 1 ? '' : `<small>Tempo ${pm(x.tempo)}</small>`}</button>`).join('')}</div>${kippe(`einz:stu:${d.stu ? 0 : 1}`, !!d.stu, 'Stützen', 'Weniger Fehldrucke, etwas langsamer')}`;
      const prof = s.einst < 2 ? '' : `<h3>Düse und Tempo</h3><div class="stellen"><div><span>Düse</span>${schritt3('dt', g + ' °C', d.dt + 5, d.dt - 5)}</div><div><span>Tempo</span>${schritt3('mm', proz(d.mm), (d.mm + .1).toFixed(1), (d.mm - .1).toFixed(1))}</div></div><p class="leise ${gut ? 'plus' : ''}">${gut ? 'Temperatur genau getroffen: 3 % mehr Geld.' : d.dt < S.besteTemp(d) ? 'Zu kalt für dieses Tempo.' : 'Zu heiß für dieses Tempo.'}</p>`;
      return fuerWen(s, d) + profile + bunt + erw + prof + `<h3>Wie genau willst du einstellen?</h3><div class="wahl drei knapp">${S.EINST.map((n, i) => `<button data-akt="tiefe:${i}" aria-pressed="${s.einst === i}">${n}</button>`).join('')}</div>`;
    },
    preis(s, d) {
      const P = S.PRODUKTE[d.produkt], ms = S.meister(d.produkt);
      return `<p class="leise">Gilt für alle Drucker mit ${P.n}.</p><h3>Preis</h3><div class="wahl drei">${S.PREISE.map((x, i) => `<button data-akt="preis:${i}" aria-pressed="${S.preisStufe(d.produkt) === i}"><b>${x.n}</b><small>${i === 1 ? 'Marktpreis' : i ? '+25 %' : '−20 %'}</small></button>`).join('')}</div>
        <p class="leise">Nachfrage gerade <b data-live="nf">${proz(s.nachfrage[d.produkt])}</b>. Günstig hält sie hoch, teuer drückt sie schneller.</p>
        <h3>Vorrat im Lager</h3>${vorratWahl(s, d.produkt)}<p class="leise">Gerade im Lager: <b data-live="fv">${zahl(S.fertigVon(d.produkt))}</b>. Der Vorrat geht an neue Aufträge, alles darüber wird verkauft.</p>
        <h3>Meisterstufe ${ms} von 5</h3><div class="aktion">${stufen(ms, 5)}<p class="leise">${ms < 5 ? `Jede Stufe bringt 4 % mehr. Die nächste kommt bei ${zahl(S.MEISTER[ms])} verkauften Teilen.` : 'Besser kann man es nicht machen.'}</p></div>`;
    },
    technik(s, d) {
      const D = S.DRUCKER[d.art], rest = s.drucker.filter(x => x.art === d.art && x.st < 5), Fi = d.fil;
      return `<div class="zeile text"><div><h4>Ausbau, Stufe ${d.st} von 5</h4><p>${d.st < 5 ? `Nächste Stufe: etwa <b class="plus">+${eur(Math.max(0, proMin(d, { st: d.st + 1 }) - proMin(d)))} pro Minute</b>, weniger Fehldrucke` : 'Voll ausgebaut'}</p>${stufen(d.st, 5)}</div>${d.st < 5 ? knopf('ausbau', eur(S.stufenPreis(d)), s.geld >= S.stufenPreis(d), 'aria-label="Drucker ausbauen"') : ''}</div>
        ${rest.length > 1 ? `<div class="aktion"><button class="k" data-akt="ausbaualle">Alle ${rest.length} ausbauen, ${eur(rest.reduce((a, x) => a + S.stufenPreis(x), 0))}</button></div>` : ''}
        <div class="zeile text"><div><h4>Eingespielt, Stufe ${S.routine(d)} von 5</h4><p>Jede Stufe: 5 % schneller und weniger Fehldrucke. ${S.routine(d) < 5 ? `Nächste bei ${zahl(S.ROUTINE[S.routine(d)])} Teilen, bisher ${zahl(d.teile || 0)}.` : 'Mehr geht nicht.'} Beim Verkauf geht das verloren.</p>${stufen(S.routine(d), 5)}</div></div>
        <div class="zeile text"><div><h4>Zustand <span data-live="zu">${Math.round(d.zust * 100)} %</span></h4><p class="${d.zust < .5 ? 'minus' : ''}">${d.zust < .5 ? 'Abgenutzt, macht mehr Fehldrucke.' : 'Alles in Ordnung.'} Techniker warten ab 40 % von selbst.</p></div>${knopf('warte', `Wartung<br><span data-live="wp">${eur(S.wartungPreis(d))}</span>`, d.zust <= .97 && s.geld >= S.wartungPreis(d))}${bahn('zb', d.zust * 100)}</div>
        ${Fi ? '<h3>Nachrüsten</h3>' + Object.entries(S.UMBAU).map(([u, x]) => {
          const da = S.umbauDa(d, u); if (da === null) return '';
          const p = S.umbauPreis(d, u), offen = s.drucker.filter(z => z.art === d.art && S.umbauDa(z, u) === false).length, geht = u !== 'heizung' || S.bauraum(d) > 0;
          return `<div class="zeile text"><div><h4>${x.n}</h4><p>${x.info}</p></div>${da ? '<b class="plus">Eingebaut</b>' : `<div class="knoepfe" style="flex-direction:column">${knopf('umbau:' + u, geht ? eur(p) : 'Erst Gehäuse', geht && s.geld >= p, `aria-label="${x.n} einbauen"`)}${offen > 1 && geht ? `<button class="k" data-akt="umbaualle:${u}">Alle ${offen}<br>${eur(p * offen)}</button>` : ''}</div>`}</div>`;
        }).join('') : ''}
        <div class="aktion unten zwei"><button class="k" data-akt="umstellen">Umstellen</button><button class="k" data-akt="weg">Verkaufen, ${eur(S.erstattung(d))}</button></div>`;
    },
  };
  // ---- Nachschlagebuch. Zahlen kommen wo möglich aus sim.js, damit es nicht veraltet
  const BUCH = {
    auftraege: () => `<h3>So zählt ein Teil für einen Auftrag</h3><ol><li>Nimm die Anfrage unter „Aufträge“ an.</li><li>Tippe auf einen Drucker und wähle das bestellte Produkt.</li><li>Steht eine Farbe dabei, stell am Drucker genau diese Farbe ein. Steht ein Filament dabei, dann auch das.</li></ol>
      <p>Ohne Farbe oder Filament im Auftrag ist beides egal. Am Drucker steht in Grün „Zählt für“, wenn alles passt. Sonst sagt er dir, was noch fehlt.</p>
      <h3>Großaufträge</h3><p>Hier sind mehr Teile auf einmal bestellt. Unterm Strich gibt es dafür mehr Geld und Ruf, je Teil aber etwas weniger als bei normalen Aufträgen.</p>
      <h3>Wunschaufträge</h3><p>Hier beschreibt der Kunde nur, was das Teil aushalten soll. Welches Filament passt, findest du selbst heraus. Dafür gibt es zusätzlich eine Kapsel.</p>
      <h3>Projekte</h3><p>Du hilfst jemandem mit mehreren Teilen und hast beliebig viel Zeit. Die Farben suchst du dir selbst aus.</p>`,
    filament: () => `<p>Jedes Filament kann etwas anderes. Am Drucker ist unter „Filament“ eines als empfohlen markiert. Der Grund steht darüber.</p>` + Object.entries(S.FILAMENTE).map(([m, f]) => {
      const l = Object.values(S.PRODUKTE).filter(p => p.tech === 'pla' && p.passt === m).map(p => p.n), frei = S.filamentFrei(m);
      return `<div class="sorte ${frei ? '' : 'gesperrt'}">${bild('s_' + m)}<div><h4>${f.n}</h4><p>${f.plus}</p>${l.length ? `<p>Besonders gefragt für ${l.join(', ')}</p>` : ''}${f.raum ? `<p>Bauraum: ${S.BAURAUM[f.raum]}</p>` : ''}${frei ? '' : '<p>Erst erforschen</p>'}</div></div>`; }).join('') + `<p>Ist ein Filament für ein Produkt besonders gefragt, zahlen Kunden 20 % mehr.</p><div class="aktion"><button class="k" data-akt="seite:material:kunde">Alle Werte ansehen</button></div>`,
    sammeln: s => `<h3>Kapseln</h3><p>Kapseln bekommst du zum Beispiel für fertige Projekte, Wunschaufträge, Aufgaben und Tagesgeschenke. Im Shop kannst du auch welche kaufen. Öffnen kannst du sie links am Bildschirm.</p>
      <h3>Figuren</h3><p>In jeder Kapsel steckt eine Figur. Jede neue macht alle Preise dauerhaft 1 % besser, eine volle Reihe macht alle Drucker 3 % schneller.</p>
      <h3>Splitter</h3><p>Splitter bekommst du für Figuren, die du schon hast, und ${S.PROJEKTSPLITTER} für jedes fertige Projekt. Du hast gerade <b>${zahl(s.splitter)}</b>.</p><p>Einlösen kannst du sie an zwei Stellen: beim Tüfteln für dauerhafte Verbesserungen oder in der Sammlung für eine Figur, die dir fehlt.</p>
      <div class="aktion zwei"><button class="k h" data-akt="seite:forschung:tuefteln">Zum Tüfteln</button><button class="k" data-akt="seite:laden:sammlung">Zur Sammlung</button></div>`,
    lager: () => `<h3>Was kommt ins Lager?</h3><p>Fertige Teile gehen zuerst an passende Aufträge. Hast du für ein Produkt einen Vorrat eingestellt, füllt sich danach das Regal. Alles Weitere wird verkauft. Ist ein Auftrag fertig und der Drucker läuft einfach weiter, kommt auch davon erst einmal etwas ins Lager.</p>
      <h3>Wofür ist Vorrat gut?</h3><p>Kommt ein Auftrag herein, für den schon Teile im Regal liegen, werden sie sofort geliefert. Farbe und Filament müssen dabei genauso stimmen wie beim Drucken.</p>
      <h3>Filament</h3><p>Ist ein Filament leer, wartet der Drucker. Preise ändern sich täglich, an günstigen Tagen lohnt sich ein voller Vorrat.</p><div class="aktion"><button class="k" data-akt="seite:material:teile">Fertige Teile ansehen</button></div>`,
    preise: () => `<h3>Verschiedenes drucken</h3><p>Verkaufst du viel vom Gleichen, sinkt die Nachfrage und damit der Preis. Sie erholt sich, wenn du wechselst.</p>
      <h3>Farben</h3><p>Kunden haben für jedes Produkt Lieblingsfarben. Probier Farben aus: Die beste bringt 20 % mehr, zwei weitere 8 %. Ist eine Farbe in Mode, kommen ${Math.round(S.MODE * 100)} % dazu.</p>
      <h3>Qualität</h3><p>Feine Schichten bringen mehr pro Teil, grobe gehen schneller. Die Zahl „pro Minute“ zeigt dir, was sich gerade mehr lohnt.</p>
      <h3>Meisterstufen</h3><p>Je öfter du ein Produkt verkaufst, desto besser wird es bezahlt: 4 % mehr je Stufe.</p>`,
    fehler: () => `<p>Geht ein Druck schief, tippst du auf den Drucker. Du kannst ihn selbst reparieren oder abräumen.</p>` + Object.values(S.GRUND).map(g => `<h3>${g.n}</h3><p>${g.tipp}</p>`).join(''),
    helfer: () => `<h3>Team</h3><p>Packer sammeln Teile ein und bringen sie zum Versand. Techniker reparieren und warten die Drucker. Ein Disponent nimmt passende Aufträge für dich an.</p>
      <h3>Greifarme</h3><p>Ein Greifarm leert nur die Drucker direkt links und rechts neben sich. Stell ihn also zwischen zwei Drucker.</p>
      <h3>Förderbänder</h3><p>Sie bringen die Teile von den Greifarmen zum Versand und ins Lager. Das Team muss dann weniger laufen.</p>
      <h3>Druckplan</h3><p>Damit druckt ein Drucker nacheinander Verschiedenes, zum Beispiel erst 10 Vasen und dann einen Auftrag. Er wechselt, sobald seine Ablage leer ist. Wer leert, treibt also auch den Plan voran. Ab Stufe 3 plant dein Disponent normale Aufträge selbst ein. Großaufträge, Wunschaufträge und Projekte bleiben bei dir.</p>
      <h3>Roboter</h3><p>Sie holen Teile ab wie Packer, brauchen aber nur Strom. Zwischendurch fahren sie zum Laden hinten links an die Wand.</p>
      <h3>Verpackungsmaschine</h3><p>Was Team, Greifarme und Roboter bringen, wird verpackt und bringt im freien Verkauf mehr. Von Hand Eingesammeltes zählt nicht dazu.</p><div class="aktion"><button class="k" data-tafel="team">Zum Team</button></div>`,
    raeume: () => `<h3>Gemütlichkeit</h3><p>Einrichtung, Räume und alles vor der Tür machen deine Werkstatt gemütlicher. Je höher die Stufe, desto öfter kommen neue Kunden, und ihre Aufträge bringen 2 % mehr je Stufe.</p><ol>${S.GEMUET.map(([p, n]) => `<li>${n}${p ? `, ab ${p} Punkten` : ''}</li>`).join('')}</ol>
      <h3>Räume</h3><p>In der Garage ist Platz für einen Raum, nach jedem Umzug für einen mehr. Jeder Raum hat drei Ausbaustufen und zieht immer mit um.</p>${Object.values(S.ZIMMER).map(z => `<p><b>${z.n}:</b> ${z.info(Math.round(z.je * 100))} je Stufe</p>`).join('')}
      <div class="aktion zwei"><button class="k h" data-akt="seite:laden:raeume">Zu den Räumen</button><button class="k" data-akt="seite:laden:deko">Zur Einrichtung</button></div>`,
    welt: () => `<h3>Draußen</h3><p>Jahreszeit und Feste richten sich nach dem echten Kalender. Das Wetter wechselt alle paar Spieltage. Beides ist nur zum Anschauen und kostet dich nichts.</p>
      <h3>Nachbarschaft</h3><p>Belieferst du Stammkunden zum ersten Mal, zieht ihr Laden in deine Straße. Tippe auf ein Haus, um zu sehen, was dort gern gekauft wird.</p>
      <h3>Besondere Gäste</h3><p>Nach deinem ersten Wunschauftrag schaut ab und zu jemand Besonderes vorbei. Bei diesen Aufträgen zählt nur das Produkt und die Farbe.</p>
      <h3>Dankespost</h3><p>Zufriedene Kunden schicken manchmal ein Foto. Du findest sie unter „Aufträge“.</p>
      <h3>Werkstatttier</h3><p>Druck die Teile für einen kleinen Roboter, dann wohnt er bei dir. Die Farben der Teile werden seine Farben. Streichelst du ihn, hat er einmal am Tag einen Splitter für dich.</p>
      <div class="aktion zwei"><button class="k h" data-akt="seite:laden:tier">Zum Werkstatttier</button><button class="k" data-akt="seite:betrieb:kalender">Zu den Festen</button></div>`,
    wachsen: () => `<h3>Ruf</h3><p>Ruf bekommst du für Aufträge und Projekte. Du gibst ihn nicht aus, er schaltet Forschung und größere Räume frei.</p>
      <h3>Forschung</h3><p>Hier kommen neue Produkte, Filamente und Drucker her. Erst wenn du etwas erforscht hast, bestellen Kunden es auch.</p>
      <h3>Umzug</h3><p>Ist die Werkstatt voll, ziehst du unter „Betrieb“ um. Drucker und Einrichtung kommen mit.</p>
      <h3>Steuerung</h3>${STEUERUNG}`,
  };
  // ---- Tipps: jeder kommt einmal, sobald das Thema zum ersten Mal auftaucht. wenn liefert den Text oder nichts.
  const TIPPS = [
    { id: 'farbe', t: 'Auftrag mit Farbe', buch: 'auftraege', wenn: s => { const a = s.auftraege.find(a => a.f && !a.wunsch); return a && `Bestellt ist ${S.PRODUKTE[a.p].n} in ${S.FARBEN[a.f].n}. Stell am Drucker unter „Farbe“ genau diese Farbe ein, sonst zählt das Teil nicht.`; } },
    { id: 'stoff', t: 'Auftrag mit Filament', buch: 'auftraege', wenn: s => { const a = s.auftraege.find(a => a.m); return a && `Dieser Kunde möchte ${S.FILAMENTE[a.m].n}. Wähl es am Drucker unter „Filament“ aus, dann zählen die Teile.`; } },
    { id: 'wunsch', t: 'Ein Wunschauftrag', buch: 'auftraege', wenn: s => [...s.auftraege, ...s.angebote].some(a => a.wunsch && !a.wunsch.g) && 'Der Kunde sagt nur, was das Teil aushalten soll. Das passende Filament suchst du selbst aus. Als Dank gibt es eine Kapsel.' },
    { id: 'kapsel', t: 'Deine erste Kapsel', buch: 'sammeln', wenn: s => s.kapseln > 0 && s.stat.teile >= 10 && 'Darin steckt eine Figur für deine Sammlung. Jede neue macht alle Preise dauerhaft 1 % besser. Öffne sie hier links.' },
    { id: 'splitter', t: 'Du hast Splitter', buch: 'sammeln', wenn: s => s.splitter > 0 && 'Damit verbesserst du deine Werkstatt dauerhaft, unter „Forschung“ beim Tüfteln. Oder du baust dir eine fehlende Figur.' },
    { id: 'filament', t: 'Neues Filament', buch: 'filament', wenn: s => { const m = Object.keys(S.FILAMENTE).find(m => m !== 'pla' && S.filamentFrei(m)); return m && `${S.FILAMENTE[m].n} ist ${S.FILAMENTE[m].plus}. Kauf es im Lager und wähl es am Drucker aus. Das empfohlene Filament ist dort markiert.`; } },
    { id: 'fehler', t: 'Ein Fehldruck', buch: 'fehler', wenn: s => s.drucker.some(d => d.fehl) && 'Das passiert ab und zu. Tippe auf den Drucker, dann kannst du ihn reparieren oder abräumen.' },
    { id: 'leer', t: 'Filament ist leer', buch: 'lager', wenn: s => { const d = s.drucker.find(d => d.leer); return d && `${S.STOFF[S.stoff(d)].n} ist aufgebraucht, der Drucker wartet. Kauf unter „Lager“ etwas nach.`; } },
    { id: 'lager', t: 'Teile im Lager', buch: 'lager', wenn: () => S.fertigVon() > 0 && 'Diese Teile warten auf passende Aufträge. Kommt einer, werden sie sofort geliefert.' },
    { id: 'projekt', t: 'Hilf bei einem Projekt', buch: 'auftraege', wenn: s => s.leben.auftraege >= 2 && !s.projekt && !s.leben.projekte && 'Unter „Aufträge“ braucht jemand mehrere Teile für etwas Schönes. Es gibt keine Frist, und die Farben suchst du aus.' },
    { id: 'nachfrage', t: 'Die Nachfrage sinkt', buch: 'preise', wenn: s => { const d = s.drucker.find(d => s.nachfrage[d.produkt] < .6); return d && `Du verkaufst gerade viel ${S.PRODUKTE[d.produkt].n}, darum sinkt der Preis. Druck zwischendurch etwas anderes, dann erholt er sich.`; } },
    { id: 'alt', t: 'Ein Drucker nutzt sich ab', buch: 'fehler', wenn: s => s.drucker.some(d => d.zust < .5) && 'Abgenutzte Drucker machen mehr Fehldrucke. Eine Wartung findest du am Drucker unter „Ausbau und Wartung“.' },
    { id: 'raum', t: 'Platz für einen Raum', buch: 'raeume', wenn: s => S.zimmerPlatz() > 0 && !Object.keys(s.zimmer).length && s.geld >= 2500 && 'Neben der Werkstatt kannst du anbauen: Lagerraum, Pausenraum, Labor oder Verkaufsladen. Du findest sie im Shop unter „Räume“.' },
    { id: 'fest', t: 'Heute wird gefeiert', buch: 'welt', wenn: s => s.stat.teile >= 10 && S.fest() && `${S.FESTE[S.fest().id].gruss} Schau auf die Wiese vor deiner Werkstatt. Links wartet ein Päckchen auf dich.` },
    { id: 'post', t: 'Du hast Post', buch: 'welt', wenn: s => s.post.length > 0 && 'Jemand hat dir zum Dank ein Foto geschickt. Du findest es unter „Aufträge“ bei der Dankespost.' },
    { id: 'gast', t: 'Besonderer Besuch', buch: 'welt', wenn: s => { const a = s.angebote.find(a => a.wunsch && a.wunsch.g); return a && `${a.kunde} steht vor der Tür und möchte etwas Bestimmtes. Filament und Profil sind egal, nur Produkt und Farbe zählen.`; } },
    { id: 'tier', t: 'Ein Tier für die Werkstatt', buch: 'welt', wenn: s => s.leben.auftraege >= 3 && !s.tier && 'Aus selbst gedruckten Teilen kannst du einen kleinen Roboter bauen, der bei dir wohnt. Du findest ihn im Shop unter „Werkstatttier“.' },
    { id: 'plan', t: 'Dein Druckplan', buch: 'helfer', wenn: () => S.planMax() > 0 && 'Tippe auf einen Drucker und dann auf „Druckplan“. Dort legst du fest, was er nacheinander druckt. Aufträge kannst du auch direkt auf ihrer Karte einplanen.' },
    { id: 'arm', t: 'Dein Greifarm', buch: 'helfer', wenn: s => s.arme.length > 0 && 'Er leert die Drucker direkt links und rechts neben sich. Am meisten bringt er zwischen zwei Druckern.' },
  ];
  let tipps = true, tipp = null, tippAb = 0;
  function zeigeTipp() {
    const s = S.stand();
    if (tipp && (!tipps || tutor >= 0)) tipp = null;
    if (!tipp && tipps && tutor < 0 && !tafel && !umbau && performance.now() > tippAb && !$('dialog').open) { const neu = TIPPS.find(x => !s.tipps[x.id] && x.wenn(s)); if (neu) { tipp = { ...neu, x: neu.wenn(s) }; s.tipps[neu.id] = 1; } }
    return tipp;
  }
  function tippWeg(mehr) { const b = tipp && tipp.buch; tipp = null; tippAb = performance.now() + 25000; einstieg(); if (mehr && b) oeffne('buch', b); }

  // ---- Projekte
  const szene = (i, toene, klasse = '') => `<div class="szene ${klasse}">${projektBild ? `<img src="${projektBild(i, toene)}" alt="">` : ''}</div>`;
  const projektKarte = s => {
    const p = s.projekt, P = p && S.PROJEKTE[p.i];
    if (!p) { const neu = S.projekte().find(x => !x.fehlt.length); return neu ? `<div class="projekt">${szene(neu.i, [])}<div><h4>${S.PROJEKTE[neu.i].n}</h4><p>${S.PROJEKTE[neu.i].wer}: „${S.PROJEKTE[neu.i].t}“</p><div class="knoepfe"><button class="k h" data-akt="projekt:${neu.i}">Ich helfe</button><button class="k" data-akt="reiter:auftraege:projekte">Andere Projekte</button></div></div></div>` : ''; }
    return `<div class="projekt">${szene(p.i, p.teile.map(t => t.ton))}<div><h4>${P.n}</h4><p>${P.wer}: „${P.t}“</p><div class="bedarf">${p.teile.map(t => { const fertig = t.da >= t.n, d = s.drucker.some(d => d.produkt === t.p); return `<span class="${fertig ? 'fertig' : ''}">${bild(t.p)}<b>${t.da}/${t.n} ${S.PRODUKTE[t.p].n}</b><small>${fertig ? 'fertig' : d ? 'wird gedruckt' : 'druckt noch keiner'}</small></span>`; }).join('')}</div><p class="lohn">Dafür gibt es <b>${eur(p.lohn)}</b>, <b>${p.ruf} Ruf</b>, <b>${S.PROJEKTSPLITTER} Splitter</b> und <b>eine Kapsel</b></p></div></div>`;
  };
  const projektTafel = s => (s.projekt ? projektKarte(s) + '<div class="aktion"><button class="still" data-akt="projektweg">Projekt doch abgeben</button></div><h3>Danach</h3>' : '<p class="leise">Such dir aus, wem du hilfst. Es gibt keine Frist, und welche Farbe die Teile haben, entscheidest du.</p>') + S.projekte().filter(x => !s.projekt || x.i !== s.projekt.i).map(x => { const P = S.PROJEKTE[x.i], zu = x.fehlt.length; return `<div class="projekt ${zu ? 'zu-frueh' : ''}">${szene(x.i, [])}<div><h4>${P.n}${x.mal ? ', noch einmal' : ''}</h4><p>${P.wer}: „${P.t}“</p><p>${P.teile.map(([p, n]) => `${n}× ${S.PRODUKTE[p].n}`).join(', ')}</p>${zu ? `<p class="fehlt">Kommt später: Dir fehlt noch ${x.fehlt.map(p => S.PRODUKTE[p].n).join(' und ')}.</p>` : `<p class="lohn"><b>${eur(S.projektLohn(x.i))}</b>, <b>${S.projektRuf()} Ruf</b>, <b>${S.PROJEKTSPLITTER} Splitter</b> und <b>eine Kapsel</b></p>${s.projekt ? '' : `<div class="knoepfe"><button class="k h" data-akt="projekt:${x.i}">Ich helfe</button></div>`}`}</div></div>`; }).join('');
  const werkeTafel = s => { const l = Object.keys(s.werke); return l.length ? `<p class="leise">${l.length} von ${S.PROJEKTE.length} Projekten, gebaut aus deinen Drucken in deinen Farben.</p>` + l.reverse().map(i => `<div class="projekt">${szene(+i, s.werke[i].ton)}<div><h4>${S.PROJEKTE[i].n}</h4><p>${S.PROJEKTE[i].wer}: „${S.PROJEKTE[i].danke}“</p></div></div>`).join('') : '<p class="leise">Hier hängt ein Bild von jedem Projekt, das du fertig machst. Noch ist die Wand leer.</p>'; };
  const endlosTafel = s => {
    const a = s.auftraege.find(a => a.endlos);
    return `<p class="leise">Ab der Fabrik bestellt der Weltmarkt bei dir. Nach jeder Stufe wird der nächste Auftrag größer und die Zeit knapper, das hört nie auf. Wer scheitert, versucht dieselbe Stufe noch einmal.</p>
      <div class="zeile text"><div><h4>Stufe ${s.endlos}</h4><p>Jede Stufe bringt eine Kapsel, jede fünfte ein Patent.</p><p>Bestwert: <b>Stufe ${s.leben.endlos}</b></p></div>${a ? `<b><span data-live="ez">${a.da}</span>/${a.n}<br>${zeit(a.rest).length ? `<span data-live="er">${zeit(a.rest)}</span>` : ''}</b>` : knopf('endlos', s.ort < 3 ? 'Ab der Fabrik' : 'Auftrag starten', s.ort >= 3)}${a ? bahn('eb', a.da / a.n * 100) : ''}</div>
      ${a ? `<div class="zeile">${bild(a.p)}<div><h4>${a.n}× ${S.PRODUKTE[a.p].n}</h4><p><b>${eur(a.lohn)}</b> und <b>${a.ruf} Ruf</b></p><p>Stell passende Drucker auf ${S.PRODUKTE[a.p].n} um.</p></div><span></span></div>` : ''}`;
  };
  const gesicht = n => `<i class="kopf" style="--f:${['#ff5a1f', '#2f9c95', '#8a4fd0', '#2f6fd6', '#3f9d57', '#d93a3a', '#b98a4a'][[...n].reduce((a, c) => a + c.charCodeAt(0), 0) % 7]}" aria-hidden="true">${n.replace(/^(Frau|Herr|Dr\.|Direktor) /, '')[0]}</i>`;
  const abgeben = id => S.gemuetlich() ? `<p><button class="still" data-akt="gibab:${id}">Doch lieber abgeben</button></p>` : '';
  // Lager für fertige Teile
  const vorratWahl = (s, p) => `<div class="wahl vorrat" role="group" aria-label="Vorrat ${S.PRODUKTE[p].n}">${S.VORRAT.map((v, i) => `<button data-akt="vorrat:${p}:${i}" aria-pressed="${S.vorratStufe(p) === i}">${i ? zahl(S.vorratZiel(p, i)) : 'Keiner'}</button>`).join('')}</div>`;
  const tupf = f => `<i class="tupf" style="background:${S.FARBEN[f].f}"></i>${S.FARBEN[f].n}`;
  // Sagt, was am Drucker noch fehlt. Beim Wunschauftrag nur welche Einstellung, nicht die Lösung.
  const MANGEL = {
    filament: (d, a) => a.wunsch ? 'ein anderes Filament' : `${S.FILAMENTE[a.m].n} statt ${S.FILAMENTE[d.fil].n}`,
    profil: () => 'ein anderes Druckprofil', farbe: (d, a) => `die Farbe ${S.FARBEN[a.f].n}`, bunt: () => 'den Mehrfarbdruck aus',
  };
  const mangel = (d, a) => S.fehltFuer(d, a).map(x => MANGEL[x](d, a)).join(' und ');
  // Welcher Drucker könnte das übernehmen? Am liebsten einer, auf den gerade kein Auftrag wartet.
  const umsteller = p => { const s = S.stand(), zu = d => s.auftraege.some(a => a.p === d.produkt && !S.fehltFuer(d, a).length) ? 1 : 0; return s.drucker.filter(d => S.kannProdukt(d, p) === true).sort((a, b) => zu(a) - zu(b))[0]; };
  const planKnopf = a => { const d = S.planMax() && S.geplantBei(a); return d ? `<p class="plus">Eingeplant bei ${S.DRUCKER[d.art].n}</p>` : S.planMax() && S.planbar(a).length ? `<button class="k h" data-akt="planauf:${a.id}">Einplanen</button>` : ''; };
  const passend = a => {
    const n = S.druckenFuer(a); if (n) return `<p class="plus">${n > 1 ? `${n} Drucker drucken` : 'Ein Drucker druckt'} passend</p>`; if (S.planMax() && S.geplantBei(a)) return planKnopf(a); const plan = planKnopf(a);
    const d = S.stand().drucker.filter(d => d.produkt === a.p).sort((x, y) => S.fehltFuer(x, a).length - S.fehltFuer(y, a).length)[0];
    return d ? `<p class="fehlt">${S.PRODUKTE[a.p].n} wird gedruckt, zählt aber nicht. Der Drucker braucht noch ${mangel(d, a)}.</p>${plan}` : umsteller(a.p) ? `<p>Das kannst du schon drucken, gerade tut es keiner.</p><p>${plan} <button class="still" data-akt="umstell:${a.p}">${plan ? 'Selbst umstellen' : 'Drucker dafür umstellen'}</button></p>` : '<p class="fehlt">Dafür fehlt dir gerade der passende Drucker.</p>';
  };
  // Am Drucker: wohin gehen seine Teile?
  const fuerWen = (s, d) => {
    const z = a => `${S.STAMM[a.kunde] ? S.STAMM[a.kunde].wer : esc(a.kunde)}`;
    const l = [...s.auftraege.filter(a => a.p === d.produkt).map(a => S.fehltFuer(d, a).length ? `<p class="fehlt">Zählt nicht für ${z(a)}: braucht noch ${mangel(d, a)}.</p>` : `<p class="plus">Zählt für ${z(a)}: <span data-live="fw${a.id}">${a.da}</span> von ${a.n} geliefert</p>`),
      ...s.angebote.filter(a => a.p === d.produkt && !S.fehltFuer(d, a).length).map(a => `<p class="fehlt">${z(a)} sucht genau das. Nimm das Angebot unter Aufträge an, dann wird geliefert.</p>`)];
    if (s.projekt) for (const t of s.projekt.teile) if (t.p === d.produkt && t.da < t.n) l.push(`<p class="plus">Zählt für „${S.PROJEKTE[s.projekt.i].n}“: <span data-live="fp${t.p}">${t.da}</span> von ${t.n}</p>`);
    return l.length ? `<div class="block fuerwen">${l.join('')}</div>` : '';
  };
  const imLager = (a, n) => { const da = S.lagerFuer(a); return da ? `<p class="plus">${da >= n ? 'Alles schon im Lager' : `${zahl(da)} davon im Lager`}</p>` : ''; };
  const teileTafel = s => {
    const da = S.fertigVon(), max = S.fertigMax(), druckt = p => s.drucker.some(d => d.produkt === p);
    const liste = fest('teile', Object.keys(S.PRODUKTE).filter(p => S.fertigVon(p) || s.vorrat[p] || druckt(p)).sort((a, b) => S.fertigVon(b) - S.fertigVon(a)), undefined, p => p);
    return `<p class="leise">Was du auf Vorrat hältst, geht sofort an passende Aufträge. Alles darüber wird verkauft.</p>
      ${kippe(`aufheben:${s.aufheben ? 0 : 1}`, !!s.aufheben, 'Überschuss aufheben', 'Ist ein Auftrag fertig und der Drucker läuft weiter, füllt sich das Lager von selbst')}
      <div class="zeile text"><div><h4><span data-live="fm">${zahl(da)}</span> von ${zahl(max)} belegt</h4><p>${s.regal < S.REGALSTUFEN ? `Ausbau auf ${zahl(Math.round(max / (1 + .5 * s.regal) * (1.5 + .5 * s.regal)))} Plätze` : 'Voll ausgebaut'}</p></div>${s.regal < S.REGALSTUFEN ? knopf('regal', `Ausbauen<br>${eur(S.regalPreis())}`, s.geld >= S.regalPreis()) : ''}${bahn('fb', da / max * 100)}</div>` +
      liste.map(p => { const n = S.fertigVon(p), teil = Math.ceil(n / 2); if (n) gemerkt['voll' + p] = 1; return `<div class="zeile teil">${bild(p)}<div><h4>${S.PRODUKTE[p].n}</h4><p><b data-live="ft${p}">${zahl(n)}</b> im Lager${druckt(p) ? '' : ', druckt gerade keiner'}</p><p>Nachfrage <span data-live="fn${p}">${Math.round(s.nachfrage[p] * 100)} %</span>${s.trend && s.trend.p === p ? ', <b class="plus">im Trend</b>' : ''}</p></div><span></span>
        <div class="wahlzeile"><p>Auf Vorrat halten</p>${vorratWahl(s, p)}</div>${n || gemerkt['voll' + p] ? `<div class="knoepfe"><button class="k ${n > 1 ? '' : 'aus'}" data-akt="ausverkauf:${p}:halb">Hälfte verkaufen<br><span data-live="fh${p}">${eur(S.lagerErloes(p, teil))}</span></button><button class="k ${n ? '' : 'aus'}" data-akt="ausverkauf:${p}:alle">Alle verkaufen<br><span data-live="fa${p}">${eur(S.lagerErloes(p, n))}</span></button></div>` : ''}</div>`; }).join('');
  };
  const vertragsTafel = s => `<p class="leise">Firmen wollen jeden Tag eine feste Menge. Schaffst du sie, gibt es Tageslohn und am Ende einen Bonus. ${S.gemuetlich() ? 'Schaffst du sie mal nicht, gibt es einen Teil des Lohns und der Vertrag läuft einfach einen Tag länger.' : 'Verfehlst du sie zweimal, ist der Vertrag weg.'}</p>` + (s.ort < 2 ? '<p class="leise">Firmen melden sich, sobald du in der Halle arbeitest.</p>' : `<h3>${s.vertraege.length} von ${S.vertragMax()} Verträgen</h3>` + (s.vertraege.map(v => `<div class="zeile">${bild(v.p)}<div><h4>${v.firma}</h4><p>${zahl(v.n)}× ${S.PRODUKTE[v.p].n} am Tag, noch ${v.rest} ${v.rest > 1 ? 'Tage' : 'Tag'}</p><p><b>${eur(v.lohn)}</b> am Tag${v.patzer ? ', <span class="minus">einmal verfehlt</span>' : ''}</p>${abgeben(v.id)}</div><b data-live="vz${v.id}">${zahl(v.da)}/${zahl(v.n)}</b>${bahn('vb' + v.id, v.da / v.n * 100)}</div>`).join('') || '<p class="leise">Noch keiner.</p>') + '<h3>Angebote</h3>' + (s.vertragAngebote.map(v => `<div class="zeile">${bild(v.p)}<div><h4>${v.firma}</h4><p>${zahl(v.n)}× ${S.PRODUKTE[v.p].n} am Tag, ${v.tage} Tage lang</p><p><b>${eur(v.lohn)}</b> am Tag, am Ende <b>${eur(v.lohn * v.tage * .3)}</b> und <b>${v.ruf} Ruf</b></p></div>${knopf('vertrag:' + v.id, 'Zusagen', s.vertraege.length < S.vertragMax())}</div>`).join('') || '<p class="leise">Gerade kein Angebot. Bald meldet sich eine Firma.</p>'));
  const postTafel = s => s.post.length ? s.post.map(b => `<article class="brief">${foto ? `<img src="${foto(b)}" alt="">` : ''}<p>„${S.postText(b)}“</p><small>${S.STAMM[b.k] ? `${S.STAMM[b.k].wer}, ${esc(b.k)}` : esc(b.k)}<br>${b.n}× ${S.PRODUKTE[b.p].n}${b.f ? ` in ${S.FARBEN[b.f].n}` : ''}, Tag ${b.tag}</small></article>`).join('') : '<p class="leise">Hier sammeln sich Fotos von zufriedenen Kunden. Das erste kommt, sobald du jemanden aus deinen Stammkunden belieferst.</p>';
  const DATUM = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long' });
  const kalenderTafel = s => { const k = S.kalender(), f = S.fest();
    return `<div class="gemuet"><p><b>${S.JAHRESZEIT[S.jahreszeit()]}</b><span>${S.WETTER[S.wetter()]}</span></p><small>${f ? S.FESTE[f.id].gruss : `Als Nächstes: ${S.FESTE[k[0].id].n} ab ${DATUM.format(k[0].von)}.`}</small></div>` + (S.paeckchenDa() ? '<div class="aktion"><button class="k h" data-akt="paeckchen">Festpäckchen öffnen</button></div>' : '') +
      k.map(x => `<div class="zeile text"><div><h4>${S.FESTE[x.id].n}</h4><p>${DATUM.format(x.von)} bis ${DATUM.format(x.bis)}</p></div>${x.jetzt ? '<b class="plus">Jetzt</b>' : S.festeVon(x.id) ? '<b class="plus">Mitgefeiert</b>' : ''}</div>`).join('') + '<p class="leise">Zu jedem Fest liegt einmal ein Päckchen für dich bereit. Verpasst du eines, kommt das Fest nächstes Jahr wieder.</p>'; };
  const tierTafel = s => { const t = s.tier;
    if (!t) return buehne(`<div class="werk">${tierBild ? `<img class="voll-da" src="${tierBild({})}" alt="">` : ''}</div>`, 'Ein kleiner Roboter', 'Druck seine Teile, dann wohnt er in deiner Werkstatt.') + S.TIER.map(([p, n, was]) => `<div class="zeile">${bild(p)}<div><h4>${n}× ${S.PRODUKTE[p].n}</h4><p>${was}</p></div></div>`).join('') + '<p class="leise">Die Farben der Teile werden seine Farben. Du brauchst nur die Teile, kein Geld.</p><div class="aktion"><button class="k h" data-akt="tierbau">Mit dem Bauen anfangen</button></div>';
    if (t.teile) return buehne(`<div class="werk">${tierBild ? `<img class="voll-da" src="${tierBild({ koerper: t.teile[2].f, augen: t.teile[1].f, kette: t.teile[0].f })}" alt="">` : ''}</div>`, 'Im Bau', 'Passende Teile werden von selbst eingebaut, sobald kein Auftrag sie braucht.') + t.teile.map((x, i) => `<div class="zeile">${bild(x.p)}<div><h4>${S.PRODUKTE[x.p].n}</h4><p>${S.TIER[i][2]}${x.f ? `, ${tupf(x.f)}` : ''}</p></div>${x.da >= x.n ? '<b class="plus">Fertig</b>' : `<b>${x.da}/${x.n}</b>`}</div>`).join('');
    const wahl = (was, n) => `<h3>${n}</h3><div class="tupfen" role="group" aria-label="${n}">${[['', { n: 'Wie gebaut', f: was === 'koerper' ? '#ffc53d' : '#1c2b3f' }], ...Object.entries(S.FARBEN)].map(([f, x]) => `<button data-akt="tierfarbe:${was}:${f}" aria-pressed="${(t[was] || '') === f}" aria-label="${x.n}" title="${x.n}"><i style="background:${x.f}"></i></button>`).join('')}</div>`;
    return buehne(`<div class="werk">${tierBild ? `<img class="voll-da" src="${tierBild(t)}" alt="">` : ''}</div>`, esc(t.name), t.lieb ? `Du hast es schon ${zahl(t.lieb)}-mal gestreichelt.` : 'Es freut sich, wenn du es streichelst.') + '<div class="aktion zwei"><button class="k h" data-akt="streicheln">Streicheln</button><button class="k" data-akt="tiername">Anderer Name</button></div>' + wahl('koerper', 'Gehäuse') + wahl('kette', 'Ketten') + '<p class="leise">In der Werkstatt kannst du es auch direkt antippen. Nachts schläft es.</p>'; };
  const stammTafel = s => '<p class="leise">Wer oft gut bedient wird, zahlt mehr.' + (S.gemuetlich() ? '' : ' Geplatzte Aufträge kosten Treue.') + '</p>' + Object.entries(S.STAMM).map(([k, c]) => { const t = S.treue(k), n = s.stamm[k] || 0, z = S.TREUE[t]; return `<div class="zeile">${gesicht(c.wer)}<div><h4>${c.wer}, ${k}</h4><p>„${c.satz}“</p><p>Mag ${c.mag.filter(S.produktFrei).map(p => S.PRODUKTE[p].n).join(', ') || 'Dinge, die du noch nicht druckst'}</p>${stufen(t, 5)}</div><b>${t ? `+${t * 5} %` : ''}${z ? `<small class="leise">${n}/${z}</small>` : ''}</b></div>`; }).join('');
  const marktTafel = s => {
    const ich = S.anteil(), summe = s.ich + s.rivalen.reduce((a, r) => a + r.kraft, 0) || 1, pz = x => Math.round(x * 100);
    return `<p class="leise">So teilen sich die Umsätze im 3D-Druck gerade auf. Ab 50 % bist du Marktführer und verkaufst alles 5 % teurer.</p><div class="block"><div class="anteile" role="img" aria-label="Dein Marktanteil: ${pz(ich)} Prozent"><i style="width:${(ich * 100).toFixed(1)}%;background:#ff6a2b"></i>${s.rivalen.map(r => `<i style="width:${(r.kraft / summe * 100).toFixed(1)}%;background:${S.RIVALEN[r.i].farbe}"></i>`).join('')}</div></div>
      <div class="zeile"><i class="punkt" style="background:#ff6a2b"></i><div><h4>Dein Imperium</h4><p>${ich >= .5 ? 'Marktführer: alle Preise +5 %' : 'Noch nicht Marktführer'}${s.gekauft ? `, Übernahmen: +${s.gekauft * 3} %` : ''}</p></div><b data-live="ma">${pz(ich)} %</b></div>` +
      s.rivalen.map(r => `<div class="zeile"><i class="punkt" style="background:${S.RIVALEN[r.i].farbe}"></i><div><h4>${S.rivalName(r)}</h4><p><span data-live="mr${r.i}">${pz(r.kraft / summe)} %</span> Anteil</p></div>${s.ort < 3 ? '<span class="leise">Übernahme ab der Fabrik</span>' : knopf('uebernahme:' + r.i, `Übernehmen<br><span data-live="mp${r.i}">${eur(S.rivalPreis(r))}</span>`, s.geld >= S.rivalPreis(r))}</div>`).join('') + '<p class="leise">Jede Übernahme erhöht alle Preise um 3 %, bis du neu gründest. Der Markt bleibt nicht leer: Nach einer Weile tritt ein Nachfolger an.</p>';
  };
  const wochenTafel = s => `<p class="leise">Drei Ziele bis Sonntagnacht. Jedes bringt zwei Kapseln, alle zusammen noch drei und ein Patent. Montag kommen neue.</p>` + (s.woche ? s.woche.ziele.map((z, i) => { const w = Math.min(z.n, s.leben[z.art] - z.ab); return `<div class="zeile text"><div><h4>${S.WOCHE[z.art].replace('{n} €', eur(z.n)).replace('{n}', zahl(z.n))}</h4></div>${z.ok ? '<b class="plus">Geschafft</b>' : `<b data-live="wz${i}">${kurz(Math.max(0, Math.floor(w)))}/${kurz(z.n)}</b>`}${z.ok ? '' : bahn('wb' + i, Math.max(0, w / z.n * 100))}</div>`; }).join('') : '');
  const gemuetTafel = s => { const p = S.gemuetPunkte(), st = S.gemuet(), [ab, n] = S.GEMUET[st], z = S.GEMUET[st + 1]; return `<div class="gemuet"><p><b>${n}</b><span>${z ? `noch ${z[0] - p} ${z[0] - p === 1 ? 'Punkt' : 'Punkte'} bis „${z[1]}“` : 'höchste Stufe'}</span></p>${bahn('gm', z ? (p - ab) / (z[0] - ab) * 100 : 100)}<small>${st ? `Neue Kunden kommen ${st * 6} % öfter, ihre Aufträge bringen ${st * 2} % mehr.` : 'Je gemütlicher es ist, desto lieber kommen Kunden.'}</small></div>`; };
  const raumTafel = s => { const platz = S.zimmerPlatz(); return gemuetTafel(s) + `<p class="leise">${platz ? `Neben der Werkstatt ist Platz für ${platz === 1 ? 'einen Raum' : platz + ' Räume'}.` : s.ort < 3 ? 'Hier ist alles bebaut. Nach dem nächsten Umzug passt ein Raum mehr.' : 'Alle Räume sind gebaut.'} Räume ziehen immer mit um.</p>` + Object.entries(S.ZIMMER).map(([id, z]) => { const st = s.zimmer[id] || 0, p = S.zimmerPreis(id), geht = st || platz; return `<div class="zeile">${bild('z_' + id)}<div><h4>${z.n}</h4>${st ? stufen(st, 3) : ''}<p>${st ? S.zimmerInfo(id, st) : S.zimmerInfo(id, 1)}</p>${st && st < 3 ? `<p>Ausgebaut: ${S.zimmerInfo(id, st + 1)}</p>` : ''}</div>${st >= 3 ? '<b class="plus">Fertig</b>' : geht ? knopf('zimmer:' + id, `${st ? 'Ausbauen' : 'Bauen'}<br>${eur(p)}`, s.geld >= p, `aria-label="${z.n} ${st ? 'ausbauen' : 'bauen'} für ${eur(p)}"`) : '<span class="leise">Kein Platz</span>'}</div>`; }).join(''); };
  const lookTafel = s => '<p class="leise">Kostet nichts und bleibt auch nach einem Umzug.</p>' + Object.entries(S.LOOK).map(([k, l]) => `<div class="look"><b>${l.n}</b><div role="group" aria-label="${l.n}">${[['', ['Standard', '']], ...Object.entries(l.f)].map(([f, [n, c]]) => `<button data-akt="look:${k}:${f}" aria-pressed="${(s.look[k] || '') === f}"><i class="${f || 'ohne'}" style="${c ? '--f:' + c : ''}"></i>${n}</button>`).join('')}</div></div>`).join('');
  const STEUERUNG = `<p class="leise">${finger ? 'Ein Finger verschiebt. Zwei Finger zoomen und drehen. Halte einen Drucker gedrückt und streiche über die anderen, um alle Teile einzusammeln.</p><p class="leise" hidden>' : ''}Ziehen verschiebt, Mausrad oder zwei Finger zoomen, rechte Maustaste dreht. Gedrückt halten und über Drucker streichen sammelt alles ein. Tasten: Pfeile wählen Drucker, Eingabe sammelt ein, Leertaste pausiert, 1 bis 3 ändern das Tempo, F fängt die Drohne, U stellt um, Escape öffnet das Hauptmenü, Q und E drehen, Plus und Minus zoomen.</p>`;
  const INHALT = {
    laden(s) {
      const seite = reiter.laden;
      if (seite === 'raeume') return raumTafel(s);
      if (seite === 'look') return lookTafel(s);
      if (seite === 'deko') return gemuetTafel(s) + `<div class="aktion"><button class="k" data-akt="umstellen">Einrichtung umstellen</button></div>` + [['Für drinnen', d => !d.aussen && !d.art], ['Mit Bonus', d => d.art], ['Für draußen', d => d.aussen]].map(([t, f], i) => `<h3>${t}</h3>` + fest('deko' + i, Object.entries(S.DEKO).filter(x => f(x[1])).sort((a, b) => !!s.deko[a[0]] - !!s.deko[b[0]]), x => x[0]).map(([id, d]) =>
        `<div class="zeile">${bild(id)}<div><h4>${d.n}</h4>${d.info ? `<p>${d.info}</p>` : ''}<p>+${d.g} Gemütlichkeit</p></div>${s.deko[id] ? '<b class="plus">Steht</b>' : knopf('deko:' + id, eur(d.preis), s.geld >= d.preis, `aria-label="${d.n} kaufen für ${eur(d.preis)}"`)}</div>`).join('')).join('');
      if (seite === 'tier') return tierTafel(s);
      if (seite === 'booster') return `<p class="leise">Booster findest du auch in Aufgaben, Drohnen und Tagesgeschenken.</p>` + Object.entries(S.BOOSTER).map(([id, b]) =>
        `<div class="zeile">${bild('b_' + id)}<div><h4>${b.n}</h4><p>${b.info}, ${b.dauer} s lang</p><p><b>${s.booster[id]} auf Lager</b></p></div><div class="knoepfe" style="flex-direction:column">${s.booster[id] ? knopf('zuende:' + id, 'Einsetzen', true) : ''}<button class="k" data-akt="booster:${id}">Kaufen<br><span data-live="q">${eur(S.boosterPreis())}</span></button></div></div>`).join('');
      if (seite === 'sammlung') {
        const z = Object.keys(s.figuren).length;
        return buehne(`<div class="werk"><img class="voll-da" src="${bilder.kapsel || ''}" alt=""></div>`, `${z} von ${Object.keys(S.FIGUREN).length} Figuren`, 'Jede neue Figur: alle Preise +1 %. Jede volle Reihe: alle Drucker 3 % schneller.') +
          `<div class="aktion zwei">${knopf('kapsel', s.kapseln ? `Kapsel öffnen (${s.kapseln})` : 'Keine Kapsel', s.kapseln > 0)}<button class="k" data-akt="kapselkauf">Kaufen für <span data-live="qk">${eur(S.kapselPreis())}</span></button></div>
          <button class="weiter" data-akt="seite:forschung:tuefteln"><span><b>${s.splitter} Splitter</b><small>Bau damit unten fehlende Figuren oder tüftle in der Forschung</small></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>` + [...new Set(Object.values(S.FIGUREN).map(f => f.set))].map(r => `<h3>${r}</h3><div class="album">${Object.entries(S.FIGUREN).filter(([, f]) => f.set === r).map(([id, f]) => { const da = s.figuren[id], k = S.SELTEN[f.s].kosten; return `<div class="${da ? '' : 'fehlt'}">${bild('f_' + id)}<b>${f.n}</b><small>${S.SELTEN[f.s].n}${da > 1 ? `, ${da}×` : ''}</small>${da ? '' : `<button class="k ${s.splitter >= k ? 'h' : ''}" data-akt="figur:${id}" aria-label="${f.n} für ${k} Splitter bauen">${k} Splitter</button>`}</div>`; }).join('')}</div>`).join('');
      }
      const frei = S.plaetze() - S.belegt().size, O = S.ORTE[s.ort], voll = S.belegt(), armFrei = S.stufe('greif');
      const folge = Object.entries(S.DRUCKER).sort((a, b) => a[1].preis - b[1].preis), da = folge.filter(([a]) => S.druckerFrei(a)), zu = folge.filter(([a]) => !S.druckerFrei(a));
      const karte = ([a, d]) => `<div class="zeile">${bild(a)}<div><h4>${d.n}</h4><p>${d.info}</p><p><b>${zahl(d.tempo, 1)}× Tempo</b>${d.platte > 1 ? `, ${d.platte} Teile auf einmal` : ''}${d.tech === 'pla' ? `, ${S.BAURAUM[d.raum]}` : `, ${S.TECH[d.tech].n}`}</p><p>Je Ausbaustufe +${Math.round(d.stufe * 100)} %</p>${serie(s, a)}</div>${knopf('drucker:' + a, eur(d.preis), s.geld >= d.preis && frei, `aria-label="${d.n} kaufen für ${eur(d.preis)}"`)}</div>`;
      return buehne(`<div class="grundriss" style="--n:${O.sp}" aria-hidden="true">${Array.from({ length: S.plaetze() }, (_, i) => `<i class="${voll.has(i) ? 'an' : ''}"></i>`).join('')}</div>`, frei ? `${frei} ${frei > 1 ? 'Plätze' : 'Platz'} frei` : 'Alles belegt', frei ? `${O.n} mit ${S.plaetze()} Stellplätzen` : 'Bau Drucker aus, oder zieh unter „Betrieb“ um.') +
        kacheln('laden', [['raeume', 'Räume', S.zimmerPlatz() > 0 ? 'Platz frei' : `${Object.keys(s.zimmer).length} gebaut`, bild('z_laden')], ['deko', 'Einrichtung', S.GEMUET[S.gemuet()][1], bild('sofa')], ['look', 'Wände und Boden', 'Gestalten', bild('uhr')], ['booster', 'Booster', `${Object.values(s.booster).reduce((a, b) => a + b, 0)} auf Lager`, bild('b_tempo')], ['sammlung', 'Sammlung', `${Object.keys(s.figuren).length} Figuren`, bild('kapsel'), s.kapseln], ['tier', 'Werkstatttier', S.tierDa() ? esc(s.tier.name) : s.tier ? 'Im Bau' : 'Selbst drucken', tierBild ? `<img src="${tierBild(S.tierDa() ? s.tier : {})}" alt="">` : bild('robo')]]) +
        `<h3>Drucker</h3>${da.map(karte).join('')}
        ${armFrei || S.stufe('packm') || S.stufe('robo') ? '<h3>Helfer</h3>' : ''}${armFrei ? `<div class="zeile">${bild('greifarm')}<div><h4>Greifarm</h4><p>${S.ARM.info}</p><p>Nachbardrucker werden <b>${Math.round(S.ARM.nachbar * 100)} % schneller</b>.</p></div>${knopf('armkauf', eur(S.armPreis()), s.geld >= S.armPreis() && frei, `aria-label="Greifarm kaufen für ${eur(S.armPreis())}"`)}</div>` : ''}
        ${S.stufe('robo') ? `<div class="zeile">${bild('robo')}<div><h4>Fahrender Roboter</h4><p>Holt Teile an Druckern ab und lädt sich selbst auf. Braucht keinen Arbeitsplatz und keinen Lohn.</p><p><b>${s.bots.length} von ${S.roboMax()}</b> im Einsatz</p></div>${s.bots.length >= S.roboMax() ? '<b class="plus">Alle da</b>' : knopf('robo', eur(S.roboPreis()), s.geld >= S.roboPreis(), `aria-label="Roboter kaufen für ${eur(S.roboPreis())}"`)}</div>` : ''}
        ${S.stufe('packm') ? `<div class="zeile">${bild('packm')}<div><h4>Verpackungsmaschine</h4>${s.packm ? stufen(s.packm, 3) : ''}<p>Verpackt, was deine Helfer zum Versand bringen. Im freien Verkauf bringt das <b>${(s.packm || 1) * 4} % mehr</b>${s.packm && s.packm < 3 ? `, nach dem Ausbau ${(s.packm + 1) * 4} %` : ''}.</p></div>${s.packm > 2 ? '<b class="plus">Fertig</b>' : knopf('packm', `${s.packm ? 'Ausbauen<br>' : ''}${eur(S.packmPreis())}`, s.geld >= S.packmPreis(), `aria-label="Verpackungsmaschine ${s.packm ? 'ausbauen' : 'kaufen'} für ${eur(S.packmPreis())}"`)}</div>` : ''}
        ${zu.length ? `<h3>Später</h3><div class="spaeter">${zu.slice(0, 3).map(([a, d]) => { const f = S.FORSCHUNG.find(x => x.drucker === a); return `<button data-tafel="forschung">${bild(a)}<b>${d.n}</b><small>ab ${f.ruf} Ruf</small></button>`; }).join('')}</div><p class="leise">Neue Drucker schaltest du unter „Forschung“ frei.</p>` : ''}`;
    },
    auftraege(s) {
      const seite = reiter.auftraege;
      if (seite === 'projekte') return projektTafel(s);
      if (seite === 'werke') return werkeTafel(s);
      if (seite === 'vertraege') return vertragsTafel(s);
      if (seite === 'endlos') return endlosTafel(s);
      if (seite === 'woche') return wochenTafel(s);
      if (seite === 'stamm') return stammTafel(s);
      if (seite === 'post') return postTafel(s);
      if (seite === 'aufgaben') return `<p class="leise">Die Belohnung kommt von selbst, danach folgt eine neue Aufgabe.</p>` + (s.aufgaben.map(a =>
        `<div class="zeile text"><div><h4>${AUFGABE[a.art](a)}</h4><p><b>${eur(a.geld)}</b> und <b>${a.ruf} Ruf</b>${a.booster ? `, dazu <b>${S.BOOSTER[a.booster].n}</b>` : a.kapsel ? ', dazu <b>eine Kapsel</b>' : ''}</p></div><b data-live="z${a.id}">${zahl(Math.min(a.da, a.n))}/${zahl(a.n)}</b>${bahn('w' + a.id, Math.min(100, a.da / a.n * 100))}</div>`).join('') || '<p class="leise">Verkaufe zuerst 5 Teile, dann geht es hier los.</p>');
      const z = (a, neu) => {
        const wer = S.STAMM[a.kunde] ? `${S.STAMM[a.kunde].wer}, ${esc(a.kunde)}` : esc(a.kunde) + (a.wunsch && S.GAESTE[a.wunsch.g] ? ' ' + S.GAESTE[a.wunsch.g].wer : ''), marke = a.wunsch ? a.wunsch.g ? 'Besonderer Gast' : 'Wunschauftrag' : a.gross ? 'Großauftrag' : a.endlos ? `Endlos, Stufe ${a.endlos}` : '', frist = !(S.gemuetlich() || a.wunsch) || a.endlos;
        return `<div class="zeile auftrag">${bild(a.p)}<div><h4>${a.n}× ${S.PRODUKTE[a.p].n}${a.m ? ` aus ${S.FILAMENTE[a.m].n}` : ''}${a.f ? ` in ${tupf(a.f)}` : ''}</h4><p>${marke ? `<b class="gross">${marke}</b> ` : ''}${wer}${a.wofuer ? `, ${a.wofuer}` : ''}</p>${a.wunsch ? `<p class="wunsch">„${S.wunschText(a).t}“<br><b>${S.wunschText(a).tipp}</b></p>` : ''}<p class="lohn"><b>${eur(a.lohn)}</b>, <b>${a.ruf} Ruf</b>${a.wunsch ? ' und <b>eine Kapsel</b>' : ''}${frist ? neu ? `, ${zeit(a.frist)} Zeit, gilt noch <span data-live="b${a.id}">${zeit(a.bis)}</span>` : `, noch <span data-live="r${a.id}">${zeit(a.rest)}</span>` : ''}</p>${neu ? imLager(a, a.n) || (s.drucker.some(d => d.produkt === a.p) ? '' : '<p>Kannst du schon drucken, gerade tut es keiner</p>') : passend(a)}</div>
          ${neu ? `<div class="knoepfe">${knopf('nimm:' + a.id, 'Annehmen', a.wunsch ? !s.auftraege.some(a => a.wunsch) : S.normale().length < 3)}<button class="k" data-akt="ab:${a.id}">Ablehnen</button></div>` : `<div class="stand"><b><span data-live="d${a.id}">${a.da}</span> von ${a.n}</b>${bahn('db' + a.id, a.da / a.n * 100)}${S.gemuetlich() && !a.endlos ? `<button class="still" data-akt="gibab:${a.id}">Abgeben</button>` : ''}</div>`}</div>`;
      };
      const treue = Object.keys(S.STAMM).filter(k => S.treue(k)).length, werke = Object.keys(s.werke).length, fertig = s.woche ? s.woche.ziele.filter(z => z.ok).length : 0;
      return projektKarte(s) + (s.auftraege.length ? '<h3>Angenommen</h3>' + s.auftraege.map(a => z(a)).join('') : '') + `<h3>Anfragen</h3>${s.angebote.map(a => z(a, true)).join('') || '<p class="leise">Gerade fragt niemand an. Bald meldet sich jemand.</p>'}` +
        kacheln('auftraege', [['projekte', 'Projekte', s.projekt ? 'Eins läuft' : 'Aussuchen', zeichen(Z.herz, '#e0567a')], ['werke', 'Deine Werke', `${werke} von ${S.PROJEKTE.length}`, zeichen(Z.rahmen, '#2f9c95')], ['aufgaben', 'Aufgaben', `${s.aufgaben.length} laufen`, zeichen(Z.liste, '#2f6fd6')], ['woche', 'Wochenziele', `${fertig} von 3`, zeichen(Z.kalender, '#8a4fd0')],
          ['stamm', 'Stammkunden', treue ? `${treue} treu` : 'Kennenlernen', zeichen(Z.haken, '#3f9d57')], ['post', 'Dankespost', s.post.length ? `${s.post.length} ${s.post.length === 1 ? 'Foto' : 'Fotos'}` : 'Noch leer', zeichen(Z.brief, '#e05a2a'), s.post.filter(b => b.neu).length], ...(s.ort > 1 ? [['vertraege', 'Verträge', `${s.vertraege.length} laufen`, zeichen(Z.vertrag, '#b9762a'), s.vertragAngebote.length]] : []), ...(s.ort > 2 ? [['endlos', 'Endlos', `Stufe ${s.endlos}`, zeichen(Z.welt, '#1c2b3f')]] : [])]);
    },
    forschung(s) {
      const bildVon = f => f.bild || f.drucker || (f.filament && !f.produkt ? 's_' + f.filament : f.produkt), geht = f => s.ruf >= (f.ruf || 0) && s.geld >= S.forschPreis(f);
      const z = f => {
        const l = S.stufe(f.id), max = f.max || 1, p = S.forschPreis(f), ruf = s.ruf >= (f.ruf || 0);
        return `<div class="zeile ${f.max ? 'text' : ''}">${f.max ? '' : bild(bildVon(f))}<div><h4>${f.n}</h4><p>${f.info}</p>${f.max > 1 ? stufen(l, max) : ''}</div>${l >= max ? '<b class="plus">Fertig</b>' : knopf('forsche:' + f.id, ruf ? eur(p) : `ab ${f.ruf} Ruf`, ruf && s.geld >= p, `aria-label="${f.n} erforschen"`)}</div>`;
      };
      const neu = S.FORSCHUNG.filter(f => !f.max).sort((a, b) => a.ruf - b.ruf || a.preis - b.preis), offen = neu.filter(f => !S.stufe(f.id)), besser = S.FORSCHUNG.filter(f => f.max);
      if (reiter.forschung === 'besser') return '<p class="leise">Jede Stufe wirkt sofort in der ganzen Werkstatt.</p>' + fest('besser', besser.sort((a, b) => (S.stufe(a.id) >= a.max) - (S.stufe(b.id) >= b.max) || S.forschPreis(a) - S.forschPreis(b)), x => x.id).map(z).join('');
      const tueftel = Object.keys(S.TUEFTEL), drin = tueftel.filter(id => !S.tueftelVoll(id) && s.splitter >= S.tueftelPreis(id)).length;
      if (reiter.forschung === 'tuefteln') return buehne(`<div class="werk">${zeichen(Z.splitter, '#ffc53d')}</div>`, `${s.splitter} Splitter`, `Du bekommst sie für doppelte Figuren aus Kapseln und ${S.PROJEKTSPLITTER} für jedes fertige Projekt.`) +
        '<p class="leise">Tüfteleien kosten kein Geld und bleiben auch nach einer Neugründung.</p>' + tueftel.map(id => { const t = S.TUEFTEL[id], l = S.tueftel(id), p = S.tueftelPreis(id); return `<div class="zeile text"><div><h4>${t.n}${!t.max && l ? `, Stufe ${l}` : ''}</h4><p>${t.info}</p>${t.max ? stufen(l, t.max) : ''}</div>${S.tueftelVoll(id) ? '<b class="plus">Fertig</b>' : knopf('tueftle:' + id, `${p} Splitter`, s.splitter >= p, `aria-label="${t.n} für ${p} Splitter verbessern"`)}</div>`; }).join('') +
        '<h3>Oder für deine Sammlung</h3>' + '<button class="weiter" data-akt="seite:laden:sammlung"><span><b>Fehlende Figur bauen</b><small>Kostet 6, 16 oder 40 Splitter</small></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>';
      const f = offen[0], kann = besser.filter(f => S.stufe(f.id) < f.max && geht(f)).length;
      const fort = f ? Math.min(1, (s.ruf < f.ruf ? s.ruf / f.ruf : 1) * .5 + Math.min(1, s.geld / f.preis) * .5) : 1;
      return (f ? buehne(wachsen({ src: bilder[bildVon(f)] || '', o: 8, u: 92 }, fort, f.n), f.n, `${f.info}${s.ruf < f.ruf ? `<small>Dir fehlen noch ${f.ruf - s.ruf} Ruf.</small>` : ''}`) + `<div class="aktion">${knopf('forsche:' + f.id, s.ruf >= f.ruf ? `Erforschen für ${eur(f.preis)}` : `Ab ${f.ruf} Ruf`, geht(f))}</div>` : buehne('', 'Alles erforscht', 'Mehr gibt es gerade nicht zu entdecken.')) +
        weiter('besser', 'Verbesserungen', kann ? `${kann} kannst du dir gerade leisten` : 'Schneller, genauer, mehr Platz', false, 'forschung') +
        weiter('tuefteln', 'Tüfteln mit Splittern', `${s.splitter} Splitter${drin ? ', genug für eine Tüftelei' : ' gesammelt'}`, false, 'forschung') +
        (offen.length > 1 ? `<h3>Danach</h3>${offen.slice(1, 5).map(z).join('')}` : '') + `<p class="leise">${neu.length - offen.length} von ${neu.length} erforscht.</p>`;
    },
    buch(s) {
      const k = reiter.buch; if (BUCH[k]) return `<div class="buch">${BUCH[k](s)}</div>`;
      const INFO = { auftraege: 'Was zählt für wen?', filament: 'Was passt wozu?', sammeln: 'Woher und wofür?', lager: 'Wann Vorrat hilft', preise: 'Farben, Nachfrage, Qualität', fehler: 'Was tun, wenn etwas schiefgeht?', helfer: 'Wer nimmt dir Arbeit ab?', raeume: 'Was eine schöne Werkstatt bringt', wachsen: 'So geht es voran' };
      return `<p class="leise">Hier kannst du alles in Ruhe nachlesen.</p>` + Object.entries(UNTER.buch).map(([id, n]) => weiter(id, n, INFO[id], false, 'buch')).join('');
    },
    material(s) {
      const max = S.lagerMax(), seite = reiter.material;
      if (seite === 'teile') return teileTafel(s);
      if (seite === 'kunde') return `<p class="leise">Was jedes Filament kann. Der Faktor sagt, wie viel mehr ein Teil daraus bringt.</p>` + Object.entries(S.FILAMENTE).map(([m, f]) => {
        const frei = S.filamentFrei(m), fo = S.FORSCHUNG.find(x => x.filament === m);
        return `<div class="zeile stoff ${frei ? '' : 'gesperrt'}">${bild('s_' + m)}<div><h4>${f.n}</h4><p>${f.info}</p></div><b>${zahl(f.wert, 2)}×</b><dl><dt>Stark</dt><dd>${f.plus}</dd><dt>Schwach</dt><dd>${f.minus}</dd><dt>Bauraum</dt><dd>${S.BAURAUM[f.raum]}</dd><dt>Düse und Bett</dt><dd>${f.duese} °C, ${f.bett} °C</dd><dt>Tempo</dt><dd>${Math.round(f.tempo * 100)} %, höchstens „${S.PROFILE[f.voll].n}“</dd>${f.hart ? '<dt>Außerdem</dt><dd>gehärtete Düse</dd>' : ''}${f.feucht >= .05 ? `<dt>Feuchtigkeit</dt><dd>${f.feucht > .1 ? 'sehr empfindlich' : 'empfindlich'}, Trockner hilft</dd>` : ''}${frei ? '' : `<dt>Freischalten</dt><dd>Forschung ab ${fo.ruf} Ruf</dd>`}</dl></div>`;
      }).join('');
      const nutzt = m => s.drucker.filter(d => S.stoff(d) === m), sek = m => s.lager[m] / nutzt(m).reduce((a, d) => a + S.kg(d) / druckzeit(d), 0);
      const sicht = ([m]) => s.lager[m] > 0 || nutzt(m).length || (S.FILAMENTE[m] && S.filamentFrei(m)), alle = Object.entries(S.STOFF).filter(sicht);
      const drin = alle.filter(([m]) => nutzt(m).length), knapp = [...drin].sort((a, b) => sek(a[0]) - sek(b[0])), rest = alle.filter(([m]) => !nutzt(m).length), oben = fest('eng', knapp.slice(0, 1), x => x[0], k => knapp.find(x => x[0] === k)).find(Boolean), eng = knapp[0] && sek(knapp[0][0]) < 60 ? knapp[0] : oben || knapp[0], min = eng ? sek(eng[0]) / 60 : 0;
      const bildStoff = m => bild(bilder['s_' + m] ? 's_' + m : '') .replace('<span></span>', `<i class="klecks" style="background:${S.STOFF[m].farbe}"></i>`);
      const z = ([m, t]) => { const k = s.kurs[m], mengen = [Math.max(1, max / 10), max / 2], n = nutzt(m).length;
        return `<div class="zeile spule">${bildStoff(m)}<div><h4>${t.n}</h4><p><b data-live="k${m}">${zahl(s.lager[m], 1)} kg</b></p><p>${eur(S.kgPreis(m))} je kg</p><p class="${k > 1.08 ? 'minus' : k < .92 ? 'plus' : ''}">${k > 1.08 ? 'Heute teuer' : k < .92 ? 'Heute günstig' : 'Normaler Preis'}</p></div><div class="knoepfe">${mengen.map(kg => `<button class="k ${s.geld >= kg * S.kgPreis(m) && s.lager[m] < max - .5 ? n ? 'h' : '' : 'aus'}" data-akt="stoff:${m}:${kg}">${zahl(kg)} kg<br>${eur(kg * S.kgPreis(m))}</button>`).join('')}</div>${bahn('m' + m, s.lager[m] / max * 100, m === 'pulver' ? '#56657a' : t.farbe)}</div>`; };
      return (eng ? buehne(bilder['s_' + eng[0]] ? wachsen({ src: bilder['s_' + eng[0]], o: 10, u: 92 }, Math.min(1, s.lager[eng[0]] / max), S.STOFF[eng[0]].n) : `<div class="werk"><i class="klecks riesig" style="background:${eng[1].farbe}"></i></div>`, min < 1 ? `${eng[1].n} geht zur Neige` : `${eng[1].n} reicht ${min > 90 ? 'noch lange' : `noch ${Math.round(min)} ${Math.round(min) === 1 ? 'Minute' : 'Minuten'}`}`, s.f.auto ? 'Dein Abo bestellt von selbst nach.' : `Das Lager fasst ${zahl(max)} kg je Sorte. Preise ändern sich täglich.`, `vorrat-buehne ${min < 1 && !s.f.auto ? 'kaputt' : ''}`) : '') +
        kacheln('material', [['teile', 'Fertige Teile', `${zahl(S.fertigVon())} im Regal`, bild('topf')], ['kunde', 'Filamentkunde', 'Was kann was?', zeichen(Z.buch, '#2f9c95')]]) +
        `<h3>In deinen Druckern</h3>${drin.map(z).join('')}${rest.length ? `<h3>Sonst noch da</h3>${rest.map(z).join('')}` : ''}`;
    },
    team(s) {
      if (reiter.team === 'leute') return `<p class="leise">Arbeit bringt Erfahrung. Auf Stufe 2 und 4 wählst du ein weiteres Talent.</p>` + s.team.map(w => { const st = S.teamStufe(w), z = S.STUFEN[st], v = st ? S.STUFEN[st - 1] : 0, wahl = S.punkte(w) > 0; return `<div class="zeile">${gesicht(w.name)}<div><h4>${w.name}</h4><p>${S.TEAM[w.art].n}, Stufe ${st}${st ? `, ${st * 8} % schneller` : ''}</p><p>${w.tal.map(t => `<b>${S.TALENTE[t].n}</b>: ${S.TALENTE[t].info}`).join('<br>')}</p>${z ? bahn('tb' + w.id, (w.ep - v) / (z - v) * 100) : ''}</div><button class="still" data-akt="raus:${w.id}" aria-label="${w.name} entlassen">Entlassen</button>${wahl ? `<div class="wahl talent">${S.talenteFuer(w).slice(0, 4).map(t => `<button data-akt="talent:${w.id}:${t}">${S.TALENTE[t].n}<small>${S.TALENTE[t].info}</small></button>`).join('')}</div>` : ''}</div>`; }).join('');
      const plaetze = S.ORTE[s.ort].team, frei = plaetze - s.team.length, punkte = s.team.filter(w => S.punkte(w) > 0).length;
      return buehne(`<div class="leute" aria-hidden="true">${Array.from({ length: plaetze }, (_, i) => s.team[i] ? gesicht(s.team[i].name) : '<i class="kopf leer"></i>').join('')}</div>`, s.team.length ? `${s.team.length} ${s.team.length > 1 ? 'Leute' : 'Person'} im Team` : 'Noch arbeitest du allein', `${frei ? `${frei} ${frei > 1 ? 'Arbeitsplätze' : 'Arbeitsplatz'} frei` : 'Alle Arbeitsplätze besetzt'}${s.team.length ? `<small>${eur(S.tageskosten().lohn)} Lohn am Tag</small>` : ''}`) +
        (s.team.length ? weiter('leute', 'Deine Leute', punkte ? `${punkte > 1 ? punkte + ' dürfen' : 'Jemand darf'} ein Talent wählen` : s.team.slice(0, 4).map(w => w.name).join(', ') + (s.team.length > 4 ? ' und andere' : ''), false, 'team') : '') + '<h3>Einstellen</h3>' + Object.entries(S.TEAM).map(([a, t]) => {
        const n = s.team.filter(w => w.art === a).length, p = S.teamPreis(a), voll = t.max && n >= t.max;
        return `<div class="zeile">${bild(a)}<div><h4>${t.n}</h4><p>${t.info}</p><p>${n ? `<b>${n} im Team</b>, ` : ''}${eur(S.lohn(a))} Lohn am Tag</p></div>${voll ? '<b class="plus">Da</b>' : knopf('einstellen:' + a, eur(p), s.geld >= p && frei > 0, `aria-label="${t.n} einstellen für ${eur(p)}"`)}</div>`;
      }).join('');
    },
    betrieb(s) {
      const gewinn = S.patentGewinn(), fertig = Object.keys(s.erfolge).length, seite = reiter.betrieb, k = S.tageskosten(), proTag = S.proMinute() * S.TAG / 60;
      if (seite === 'markt') return marktTafel(s);
      if (seite === 'erfolge') return `<p class="leise">${fertig} von ${S.ERFOLGE.length} geschafft. Jeder erhöht alle Preise dauerhaft um 1 %.</p>` + fest('erfolge', [...S.ERFOLGE].sort((a, b) => !!s.erfolge[a.id] - !!s.erfolge[b.id] || b.wert(s) / b.max - a.wert(s) / a.max), x => x.id).map(e => {
        const w = Math.min(e.max, e.wert(s)), da = s.erfolge[e.id];
        return `<div class="zeile text"><div><h4>${e.n}</h4><p>${e.info}</p></div><b class="${da ? 'plus' : ''}">${da ? 'Geschafft' : `<span data-live="e${e.id}">${kurz(Math.floor(w))}/${kurz(e.max)}</span>`}</b>${da ? '' : bahn('x' + e.id, w / e.max * 100)}</div>`;
      }).join('');
      if (seite === 'patente') return buehne(`<div class="werk">${zeichen(Z.patent, '#ffc53d')}</div>`, `${s.patente} ${s.patente === 1 ? 'Patent' : 'Patente'}`, 'Gründe neu und behalte dauerhafte Vorteile.') + `<div class="aktion">${knopf('gruenden', gewinn ? `Neu gründen für ${gewinn} ${gewinn > 1 ? 'Patente' : 'Patent'}` : 'Eröffne zuerst eine Filiale', gewinn > 0)}</div>
        <p class="leise"><b>Bleibt:</b> Einrichtung, Figuren, Werke, Farben, Booster, Erfolge, Meisterstufen, Patente.<br><b>Beginnt neu:</b> Geld, Ruf, Drucker, Team, Räume, Helfer, Forschung, Sterne, Filialen.</p><h3>Patente einlösen</h3>` + Object.entries(S.PATENTE).map(([id, x]) => { const l = S.patent(id); return `<div class="zeile text"><div><h4>${x.n}</h4><p>${x.info}</p>${stufen(l, x.max)}</div>${l >= x.max ? '<b class="plus">Voll</b>' : knopf('patent:' + id, `${l + 1} ${l ? 'Patente' : 'Patent'}`, s.patente > l)}</div>`; }).join('');
      if (seite === 'filialen') return (s.ort < 3 ? '<p class="leise">Sobald du eine Fabrik hast, eröffnest du hier Filialen in aller Welt.</p>' : S.FILIALEN.map((f, i) => i > s.filialen ? '' : `<div class="zeile text"><div><h4>${f.n}</h4><p>Bringt <b>${eur(S.proFiliale(f) * 60 * S.RUHE)}</b> pro Minute</p></div>${i < s.filialen ? '<b class="plus">Eröffnet</b>' : knopf('filiale', eur(f.preis), s.geld >= f.preis)}</div>`).join('')) + (s.gewonnen ? `<div class="zeile text"><div><h4>Expansion ${s.imp + 1}</h4><p>Alle Filialen verdienen dauerhaft ein Viertel mehr.</p></div>${knopf('erweitern', eur(S.impPreis()), s.geld >= S.impPreis())}</div>` : '');
      if (seite === 'zahlen') return `<h3>Ein Tag in der ${S.ORTE[s.ort].n}</h3><dl class="liste"><dt>Einnahmen, etwa</dt><dd data-live="lt">${eur(proTag)}</dd><dt>Miete</dt><dd>−${eur(k.miete)}</dd><dt>Strom</dt><dd>−${eur(k.strom)}</dd><dt>Löhne</dt><dd>−${eur(k.lohn)}</dd></dl>
        <h3>Bisher</h3><dl class="liste"><dt>Verkaufte Teile</dt><dd data-live="l1">${zahl(s.stat.teile)}</dd><dt>Erfüllte Aufträge</dt><dd data-live="l2">${zahl(s.stat.auftraege)}</dd><dt>Fertige Projekte</dt><dd>${zahl(s.leben.projekte)}</dd><dt>Fehldrucke</dt><dd data-live="l3">${zahl(s.stat.fehl)}</dd><dt>Umsatz</dt><dd data-live="l4">${eur(s.stat.umsatz)}</dd></dl>`;
      if (seite === 'kalender') return kalenderTafel(s);
      if (seite === 'einstellungen') return `<div class="aktion"><button class="k" data-akt="grafik">Grafik: ${GRAFIK[grafik]}</button></div>${[['ton', 'Effekte', ton], ['werk', 'Druckergeräusche', werk], ['musik', 'Musik', musik], ['tipps', 'Tipps', tipps], ['reden', 'Gespräche im Team', reden]].map(([a, n, an]) => kippe(a, an, n, '')).join('')}${liedTafel()}<h3>Steuerung</h3>${STEUERUNG}
        <div class="aktion">${app.knopf()}<button class="k h" data-akt="menue:staende">Spielstände</button><button class="k" data-akt="neu">Neues Spiel beginnen</button><p class="leise">Der Spielstand wird automatisch in diesem Browser gespeichert.${app.text()}</p></div>`;
      const o = S.ORTE[s.ort + 1], gut = proTag - k.summe, hoch = Math.max(proTag, k.summe, 1), umzug = o && s.ruf >= o.ruf;
      return buehne(`<div class="saeulen" aria-hidden="true"><i style="height:${Math.round(proTag / hoch * 100)}%"></i><i class="kosten" style="height:${Math.round(k.summe / hoch * 100)}%"></i></div>`, `${gut < 0 ? '−' : '+'}${eur(Math.abs(gut))} am Tag`, `${eur(proTag)} kommen etwa rein, ${eur(k.summe)} gehen raus.<small>${S.ORTE[s.ort].n}${s.hart ? ', Schwierigkeit hart' : ''}, Tag ${S.tag()}</small>`, gut < 0 ? 'kaputt' : '') +
        kacheln('betrieb', [['zahlen', 'Zahlen', `${kurz(s.stat.teile)} Teile`, zeichen(Z.zahlen, '#2f6fd6')], ['erfolge', 'Erfolge', `${fertig} von ${S.ERFOLGE.length}`, zeichen(Z.pokal, '#d99a00')], ['markt', 'Markt', proz(S.anteil()), zeichen(Z.kuchen, '#e05a2a')], ['filialen', 'Filialen', s.ort < 3 ? 'Ab der Fabrik' : `${s.filialen} von ${S.FILIALEN.length}`, zeichen(Z.welt, '#2f9c95')], ['patente', 'Patente', gewinn ? `+${gewinn} möglich` : s.patente, zeichen(Z.patent, '#8a4fd0'), s.patente], ['kalender', 'Feste und Wetter', S.fest() ? S.FESTE[S.fest().id].n : S.JAHRESZEIT[S.jahreszeit()], zeichen(Z.kalender, '#e0567a'), S.paeckchenDa() && s.stat.teile >= 5 ? 1 : 0], ['einstellungen', 'Einstellungen', 'Ton und Grafik', zeichen(Z.regler, '#56657a')]]) + `<div class="aktion"><button class="k" data-akt="seite:buch:start">Nachschlagebuch öffnen</button></div>` +
        (o ? `<h3>Umzug</h3><div class="zeile text"><div><h4>${o.n}</h4><p>${o.sp * o.re} Stellplätze, ${o.team} Arbeitsplätze und mehr Kundschaft. ${eur(o.miete)} Miete am Tag.</p></div>${knopf('umzug', umzug ? eur(o.preis) : `ab ${o.ruf} Ruf`, umzug && s.geld >= o.preis)}</div>` : '') +
        `<h3>Sterne</h3><p class="leise">Freiwillig. Jeder bringt eine Kapsel und macht alle Drucker 2 % schneller.</p>` + S.STERNE.map((l, i) => i > s.ort || (i < s.ort && l.every((_, j) => s.sterne[i + '_' + j])) ? '' : l.map((z, j) => { const da = s.sterne[i + '_' + j], w = Math.min(z.max, z.wert(s)); return `<div class="zeile text"><div><h4>${z.t}</h4><p>${S.ORTE[i].n}</p></div>${da ? `<b class="plus">${STERN} Geholt</b>` : `<b data-live="s${i}${j}">${zahl(w)}/${zahl(z.max)}</b>`}</div>`; }).join('')).join('');
    },
    arm(s) {
      const g = s.arme.find(g => g.id === armWahl); if (!g) return null;
      const n = S.nachbarn(g), v = S.armTempo(g), d = g.zu && s.drucker.find(d => d.id === g.zu), auf = g.band.reduce((a, b) => a + b.n, 0);
      const status = !n.length ? 'Links und rechts steht kein Drucker. Versetz den Arm oder kauf einen Drucker daneben.' : g.phase === 'hin' && d ? `Greift zu ${S.DRUCKER[d.art].n}.` : g.phase === 'her' && g.last ? 'Legt Teile aufs Förderband.' : 'Wartet auf fertige Teile.';
      return `<div class="block"><span data-live="as">${status}</span><span class="leise">Teile auf dem Band: <b data-live="ab">${zahl(auf)}</b>, ausgeliefert: <b data-live="at">${zahl(g.teile)}</b></span></div>
        <div class="zeile text"><div><h4>Ausbau Stufe ${g.st}</h4><p>${g.st < S.ARM.max ? `Stufe ${g.st + 1}: Arm fährt ${zahl(1 + .5 * g.st, 1)}× statt ${zahl(v, 1)}× so schnell` : 'Voll ausgebaut'}</p>${stufen(g.st, S.ARM.max)}</div>${g.st < S.ARM.max ? knopf('armstufe', eur(S.armStufenPreis(g)), s.geld >= S.armStufenPreis(g), 'aria-label="Greifarm ausbauen"') : ''}</div>
        <h3>Nachbarn</h3><p class="leise">${n.length ? `Bedient ${n.map(d => S.DRUCKER[d.art].n).join(' und ')}. Beide Seiten zählen, davor und dahinter reicht der Arm nicht hin.` : 'Bedient gerade niemanden.'} Fehldrucke räumt er nicht ab.</p>
        <h3>Platz tauschen</h3><div class="wahl">${[['-1,0', 'Nach links'], ['1,0', 'Nach rechts'], ['0,-1', 'Nach hinten'], ['0,1', 'Nach vorn']].map(([r, t]) => `<button data-akt="armplatz:${r}">${t}</button>`).join('')}</div><p class="leise">Steht dort ein Drucker, tauschen die beiden ihre Plätze.</p>
        <div class="block"><button class="k" data-akt="umstellen">Frei umstellen</button><button class="k" data-akt="armweg">Greifarm verkaufen für ${eur(S.armErstattung(g))}</button></div>`;
    },
    info(s) {
      const d = s.drucker.find(d => d.id === gewaehlt); if (!d) return null;
      const seite = SEITEN[reiter.info] && (reiter.info !== 'filament' || d.fil) ? reiter.info : 'start';
      return DRUCKERSEITE[seite](s, d);
    },
  };
  // Übernimmt nur Texte und Balken der data-live-Stellen, damit Knöpfe beim Klicken stehen bleiben
  function live(html) {
    const neu = document.createElement('template'); neu.innerHTML = html;
    for (const n of neu.content.querySelectorAll('[data-live]')) {
      const e = $('tafel').querySelector(`[data-live="${n.dataset.live}"]`); if (!e) continue;
      if (e.textContent !== n.textContent) e.textContent = n.textContent;
      if (n.style.width && e.style.width !== n.style.width) e.style.width = n.style.width;
    }
  }
  // Live-Werte fürs Vergleichen ausblenden, damit die Tafel nur bei echten Änderungen neu aufgebaut wird
  const kern = h => h.replace(/(data-live="[^"]*"( style="[^"]*")?>)[^<]*/g, '$1').replace(/ style="width:[^"]*"/g, '');
  // Beim Scrollen nicht neu aufbauen, sonst bricht am Handy der Schwung ab
  let gescrollt = -1e4; $('tafel').addEventListener('scroll', () => { gescrollt = performance.now(); }, { passive: true });
  function zeichne(sofort) {
    if (!tafel || (!sofort && (gedrueckt || performance.now() - gescrollt < 300))) return;
    const s = S.stand(), h = INHALT[tafel](s), t = $('tafel');
    if (h == null) return schliesse();
    const titel = tafel === 'arm' ? 'Greifarm' : tafel === 'info' ? S.DRUCKER[s.drucker.find(d => d.id === gewaehlt).art].n : TAFELN[tafel];
    const unter = tafel === 'info' ? SEITEN[reiter.info] : UNTER[tafel] && UNTER[tafel][reiter[tafel]];
    const html = `<h2>${unter ? `<button class="zurueck" data-akt="reiter:${tafel}:${HAUPT[tafel]}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M13 4l-6 6 6 6"/></svg>${unter}</button>` : titel}<button class="zu" data-akt="zu" aria-label="Schließen"><svg viewBox="0 0 20 20"><path d="M4 4l12 12M16 4L4 16"/></svg></button></h2>${h}`, v = kern(html);
    if (v !== letzteHtml) {
      const f = document.activeElement && t.contains(document.activeElement) && document.activeElement.dataset.akt, y = t.scrollTop;
      // Wird darüber etwas höher oder niedriger, bleibt der oberste sichtbare Knopf trotzdem an seinem Platz
      const oben = t.getBoundingClientRect().top, anker = y > 0 && letzteHtml ? [...t.querySelectorAll('[data-akt]')].find(b => !b.closest('h2') && b.getBoundingClientRect().top > oben + 50) : null, wo = anker && [anker.dataset.akt, anker.getBoundingClientRect().top];
      t.innerHTML = html; letzteHtml = v; t.scrollTop = y;
      if (wo) { const e = t.querySelector(`[data-akt="${wo[0]}"]`); if (e) t.scrollTop = y + e.getBoundingClientRect().top - wo[1]; }
      if (f) { const e = t.querySelector(`[data-akt="${f}"]`); if (e) e.focus({ preventScroll: true }); }
    } else live(html);
  }
  function oeffne(n, seite) {
    if (HAUPT[n]) reiter[n] = seite || HAUPT[n];
    gemerkt = {}; tafel = n; letzteHtml = ''; $('tafel').hidden = false; $('tafel').scrollTop = 0; document.body.classList.add('offen');
    if (n !== 'info' && n !== 'laden' && n !== 'arm') { gewaehlt = null; Welt.waehle(); }
    zeichne(true); knoepfe(); platz();
  }
  function schliesse() { tafel = null; gewaehlt = null; platzWahl = null; Welt.waehle(); $('tafel').hidden = true; $('tafel').classList.remove('gross-auf'); document.body.classList.remove('offen'); knoepfe(); platz(); }
  const knoepfe = () => document.querySelectorAll('#dock button').forEach(b => b.setAttribute('aria-expanded', b.dataset.tafel === tafel));
  function platz() {
    if (menue) { const m = $('menue-inhalt'), h1 = $('menue').querySelector('h1'); return hochkant.matches ? Welt.versatz(0, m.offsetHeight - h1.offsetHeight - 20) : Welt.versatz(-(m.offsetLeft + m.offsetWidth), 0); }
    const t = $('tafel'), hoch = hochkant.matches; Welt.versatz(tafel && !hoch ? t.offsetWidth : flach.matches ? -64 : 0, tafel && hoch ? t.offsetHeight - 100 : hoch ? -70 : flach.matches ? -44 : 50); }
  // Tafel am Handy: am Titel nach unten ziehen schließt, nach oben vergrößert
  { let y0 = null, y = 0; const t = $('tafel');
    t.addEventListener('pointerdown', e => { if (hochkant.matches && e.target.closest('h2') && !e.target.closest('button')) { y0 = e.clientY; y = 0; t.setPointerCapture(e.pointerId); } });
    t.addEventListener('pointermove', e => { if (y0 == null) return; y = e.clientY - y0; t.style.transform = `translateY(${Math.max(0, y)}px)`; });
    const los = () => { if (y0 == null) return; y0 = null; t.style.transform = ''; if (y > 70) { if (t.classList.contains('gross-auf') && y < 260) t.classList.remove('gross-auf'); else schliesse(); } else if (y < -35) t.classList.add('gross-auf'); platz(); };
    t.addEventListener('pointerup', los); t.addEventListener('pointercancel', los);
  }

  // ---- Hauptmenü: liegt über der eigenen Werkstatt, das Spiel steht solange
  // offenSeit: seit wann niemand spielt. Erst beim Weiterspielen wird daraus der Verdienst in Abwesenheit.
  let menue = null, offenSeit = 0, neuling = false, notiz = '', eingabe = '';
  const stand = s => `${S.ORTE[s.ort].n}, Tag&nbsp;${S.tag()}, ${eur(s.geld)}`;
  const zurueckKnopf = '<button class="m klein" data-akt="menue:start">Zurück</button>';
  const schalter = (akt, n, an) => `<button class="schalter" data-akt="${akt}" aria-pressed="${an}"><span>${n}</span><b>${an ? 'an' : 'aus'}</b></button>`;
  const MENUE = {
    start: s => neuling
      ? '<button class="m haupt" data-akt="menue:neu">Spiel starten</button><button class="m" data-akt="menue:staende">Spielstände</button><button class="m" data-akt="menue:einst">Einstellungen</button><button class="m" data-akt="menue:hilfe">So geht’s</button>'
      : `<button class="m haupt" data-akt="weiter">Weiterspielen<small>${name ? rein(name) + ', ' : ''}${stand(s)}</small></button><button class="m" data-akt="menue:staende">Spielstände</button><button class="m" data-akt="menue:neu">Neues Spiel</button><button class="m" data-akt="menue:einst">Einstellungen</button><button class="m" data-akt="menue:hilfe">So geht’s</button>`,
    neu: s => `<div class="blatt"><h2>Neues Spiel</h2>${neuling ? '<p>Du startest mit einem Drucker in der Garage. Wie schwer soll es werden?</p>' : name ? `<p>„${rein(name)}“ bleibt gespeichert. Du findest es unter Spielstände.</p>` : `<p><b>Dein Imperium wird gelöscht:</b> ${stand(s)}. Das lässt sich nicht rückgängig machen.</p><button class="k h" data-akt="menue:staende">Erst mit Namen speichern</button>`}
      <button class="schwer" data-akt="los:0"><b>Gemütlich</b>Ohne Fristen und Strafen. Alles wartet, bis du Zeit hast.</button><button class="schwer" data-akt="los:1"><b>Hart</b>Mit Fristen, 60 % höhere Kosten, niedrigere Preise, mehr Fehldrucke. Drei Tage im Minus heißt Pleite.</button></div>${zurueckKnopf}`,
    einst: () => `<div class="blatt"><h2>Einstellungen</h2>${schalter('ton', 'Effekte', ton)}${schalter('werk', 'Druckergeräusche', werk)}${schalter('musik', 'Musik', musik)}${musik ? `<button class="schalter lied" data-akt="naechstes"><span>${Musik.jetzt() < 0 ? 'Ruhige Lieder' : Musik.LIEDER[Musik.jetzt()].n}</span><b>Nächstes</b></button>` : ''}${schalter('tipps', 'Tipps', tipps)}<button class="schalter" data-akt="grafik"><span>Grafik</span><b>${GRAFIK[grafik]}</b></button>${app.knopf()}<p class="leise">Der Spielstand wird automatisch in diesem Browser gespeichert.${app.text()}</p></div>${zurueckKnopf}`,
    staende: s => `<div class="blatt staende"><h2>Spielstände</h2>${neuling ? '<p>Lade einen gespeicherten Stand oder öffne eine Spielstand-Datei.</p>' : `<form id="sichern"><label for="spieler">Dein Name</label><div><input id="spieler" maxlength="20" autocomplete="nickname" autocapitalize="words" enterkeyhint="done" value="${rein(eingabe || name)}"><button class="k h">Speichern</button></div></form>`}
      <p class="notiz" role="status">${rein(notiz)}</p>${alleStaende().map(x => `<div class="stand"><div><b>${rein(x.name)}</b><small>${x.name === name ? 'Spielst du gerade' : x.text}</small></div>${x.name === name ? '' : `<button class="k h" data-akt="standlade:${x.key}" aria-label="${rein(x.name)} laden">Laden</button><button class="still" data-akt="standweg:${x.key}" aria-label="${rein(x.name)} löschen">Löschen</button>`}</div>`).join('')}
      <div class="datei">${neuling ? '' : '<button class="k" data-akt="standdatei">Als Datei sichern</button>'}<button class="k" data-akt="standauf">Datei öffnen</button></div>
      <p class="leise">${name ? 'Dein Spiel wird unter deinem Namen automatisch weiter gespeichert. ' : ''}${Konto.ich() ? '' : 'Spielstände liegen nur in diesem Browser. Für ein anderes Gerät sicherst du eine Datei und öffnest sie dort.'}</p>${onlineTeil()}</div>${zurueckKnopf}`,
    konto: () => `<div class="blatt staende"><h2>Online speichern</h2><p>Mit einem Konto spielst du auf jedem Gerät weiter.</p><form id="anmelden"><label for="kname">Name</label><input id="kname" maxlength="20" autocomplete="username" autocapitalize="words"><label for="kpass">Passwort</label><input id="kpass" type="password" maxlength="64" autocomplete="current-password">
      <p class="notiz" id="kontonotiz" role="status"></p><div class="knoepfe"><button class="k h">Anmelden</button><button class="k" type="button" data-akt="kontoneu">Neues Konto anlegen</button></div></form>
      <p class="leise">Nimm ein Passwort mit mindestens 8 Zeichen, das du sonst nirgends benutzt, und merk es dir gut. Ohne E-Mail-Adresse lässt es sich nicht zurücksetzen. Online liegen nur dein Name, dein Spielstand und das verschlüsselte Passwort. Du kannst das Konto jederzeit löschen.</p></div><button class="m klein" data-akt="menue:staende">Zurück</button>`,
    hilfe: () => `<div class="blatt"><h2>So geht’s</h2><p>Drucke Teile, sammle sie ein und steck das Geld in neue Drucker, Filament und Forschung. Aufträge zahlen mehr als der normale Verkauf. Mit Team, Greifarmen und Förderstraße läuft die Werkstatt irgendwann von allein.</p>${neuling ? '' : '<button class="k h" data-akt="nachschlagen">Nachschlagebuch öffnen</button>'}${STEUERUNG}</div>${zurueckKnopf}`,
  };
  function zeichneMenue() {
    if (!menue) return; const e = $('menue-inhalt'), h = MENUE[menue](S.stand()); if (e._h === h) return;
    const f = e.contains(document.activeElement) && document.activeElement.dataset.akt; e._h = h; e.innerHTML = h; $('menue').dataset.seite = menue; platz();
    if (f) { const k = e.querySelector(`[data-akt="${f}"]`); (k || $('menue')).focus({ preventScroll: true }); }
  }
  function oeffneMenue(seite = 'start') {
    if (!menue) {
      if (umbau) umstellen(false); schliesse(); menue = seite; notiz = eingabe = ''; if (!offenSeit) speichere();
      document.body.classList.add('im-menue'); $('menue').hidden = false; for (const e of MENUEAUS()) e.inert = true;
      Welt.menue(true); zeichneMenue(); $('menue').focus({ preventScroll: true }); return;
    }
    menue = seite; notiz = eingabe = ''; $('menue').scrollTop = 0; zeichneMenue(); $('menue').focus({ preventScroll: true });
  }
  const MENUEAUS = () => [$('welt'), document.querySelector('header'), $('links'), $('dock'), $('tafel')];
  function schliesseMenue() {
    menue = null; document.body.classList.remove('im-menue'); $('menue').classList.remove('druckt'); $('menue').hidden = true; for (const e of MENUEAUS()) e.inert = false;
    Welt.menue(false); platz(); if (document.activeElement) document.activeElement.blur();
    const seit = offenSeit; offenSeit = 0; if (seit) zurueck((Date.now() - seit) / 1000); speichere(); kopf();
  }

  // ---- Umstellen per Ziehen
  let umbau = false;
  function umstellen(an) {
    umbau = an; if (an) schliesse(); $('umbau').hidden = !an; document.body.classList.toggle('umbau', an);
    Welt.umbauen(an ? z => {
      if (z.art === 'deko') { const r = S.stelleDeko(z.id, z.x, z.z, z.dreh); if (r !== true && !(z.klick && typeof r === 'string')) melde(r); else klang.kauf(); return; }
      if (z.klick) return; if (z.platz < 0) return melde('Lass los, sobald ein Stellplatz orange umrandet ist.');
      melde(S.stelleUm(z.art, z.id, z.platz));
    } : null);
    if (!an) speichere();
  }
  // ---- Als App: nur auf der eigenen Webseite, dort liegen Manifest und Service Worker
  const app = (() => {
    const geht = /github\.io$|^localhost$/.test(location.hostname), drin = matchMedia('(display-mode: standalone)').matches || navigator.standalone, ios = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); let frageApp = null;
    if (geht) {
      const l = (rel, href) => { const e = document.createElement('link'); e.rel = rel; e.href = href; document.head.append(e); }; l('manifest', 'manifest.webmanifest'); l('apple-touch-icon', 'symbol/192.png');
      if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
      addEventListener('beforeinstallprompt', e => { e.preventDefault(); frageApp = e; });
    }
    return {
      knopf: () => geht && !drin && (frageApp || ios) ? '<button class="k h" data-akt="app">Als App installieren</button>' : '',
      text: () => drin ? ' Du spielst als App, auch ohne Internet.' : geht ? ' Als App auf dem Startbildschirm läuft das Spiel auch ohne Internet.' : '',
      los: () => { if (frageApp) { frageApp.prompt(); frageApp = null; } else frage('Auf den Startbildschirm', 'Tipp in Safari unten auf „Teilen“ und dann auf „Zum Home-Bildschirm“. Danach startet das Spiel wie eine App, auch ohne Internet.', [['Alles klar']]); },
    };
  })();

  // ---- Aktionen
  let platzWahl = null, armWahl = null;
  function waehleArm(id) { const g = S.stand().arme.find(g => g.id === id); if (!g) return; gewaehlt = null; platzWahl = null; armWahl = id; oeffne('arm'); Welt.waehle(null, g.platz); }
  const melde = r => { if (r === true) { klang.kauf(); return true; } if (typeof r === 'string') { hinweis(r, 'schlecht'); klang.nein(); } return false; };
  function tue(akt) { selbst = true; try { handle(akt); } finally { selbst = false; } }
  function handle(akt) {
    const [a, x, y] = akt.split(':'), s0 = S.stand(), d = S.stand().drucker.find(d => d.id === gewaehlt);
    if (a === 'zu') schliesse();
    else if (a === 'reiter') { reiter[x] = y; if (y === 'post') S.liesPost(); gemerkt = {}; letzteHtml = ''; $('tafel').scrollTop = 0; }
    else if (a === 'farbe') { S.setzeFarbe(d.id, x); klang.kauf(); uebersicht(); }
    else if (a === 'farbealle') { S.setzeFarbe(d.id, d.farbe, true); klang.kauf(); }
    else if (a === 'kapsel') { const r = S.oeffneKapsel(); if (r !== true) melde(r); }
    else if (a === 'kapselkauf') melde(S.kaufeKapsel());
    else if (a === 'seite') oeffne(x, y);
    else if (a === 'tueftle') melde(S.tueftle(x));
    else if (a === 'figur') { const r = S.baueFigur(x); if (r !== true) melde(r); }
    else if (a === 'deko') melde(S.kaufeDeko(x));
    else if (a === 'booster') melde(S.kaufeBooster(x));
    else if (a === 'zuende') melde(S.zuende(x));
    else if (a === 'patent') melde(S.kaufePatent(x));
    else if (a === 'geschenk') melde(S.nimmGeschenk(heute()));
    else if (a === 'drohne') S.fangeDrohne();
    else if (a === 'ausbau') melde(S.verbessere(gewaehlt));
    else if (a === 'ausbaualle') {
      const l = S.stand().drucker.filter(z => z.art === d.art && z.st < 5).sort((p, q) => p.st - q.st); let n = 0, grund = true;
      for (const z of l) { grund = S.verbessere(z.id); if (grund !== true) break; n++; }
      if (n) { klang.kauf(); hinweis(`${n} Drucker ausgebaut${n < l.length ? ', dann war das Geld alle' : ''}`, 'gut'); } else melde(grund);
    }
    else if (a === 'gruenden') { const n = S.patentGewinn(); if (n < 1) melde('Eröffne zuerst eine Filiale.'); else frage('Imperium neu gründen?', `Du bekommst ${n} ${n > 1 ? 'Patente' : 'Patent'} und startest wieder in der Garage mit ${eur(S.startgeld())}.`, [['Neu gründen', () => { S.gruendeNeu(); oeffne('betrieb', 'patente'); speichere(); }], ['Noch nicht']]); }
    else if (a === 'drucker') { if (melde(S.kaufeDrucker(x, platzWahl))) { platzWahl = null; Welt.waehle(); } }
    else if (a === 'umstell') { const z = umsteller(x); if (z) { gewaehlt = z.id; platzWahl = null; oeffne('info', 'produkt'); Welt.waehle(z.id); } }
    else if (a === 'nimm') melde(S.nimmAn(+x));
    else if (a === 'ab') S.lehneAb(+x);
    else if (a === 'projekt') { if (melde(S.starteProjekt(+x))) { reiter.auftraege = 'kunden'; $('tafel').scrollTop = 0; } }
    else if (a === 'projektweg') frage('Projekt abgeben?', 'Was du schon geliefert hast, ist dann weg. Du kannst es später neu beginnen.', [['Weitermachen'], ['Abgeben', () => { S.lassProjekt(); zeichne(true); }]]);
    else if (a === 'gibab') melde(S.gibAb(+x));
    else if (a === 'forsche') melde(S.forsche(x));
    else if (a === 'aufheben') S.setzeAufheben(+x);
    else if (a === 'vorrat') melde(S.setzeVorrat(x, +y));
    else if (a === 'ausverkauf') melde(S.verkaufeLager(x, y === 'alle' ? 1e9 : Math.ceil(S.fertigVon(x) / 2)));
    else if (a === 'regal') melde(S.baueRegal());
    else if (a === 'stoff') melde(S.kaufeMaterial(x, +y));
    else if (a === 'einstellen') melde(S.stelleEin(x));
    else if (a === 'entlassen') melde(S.entlasse(x));
    else if (a === 'umzug') melde(S.ziehUm());
    else if (a === 'filiale') melde(S.eroeffne());
    else if (a === 'produkt') { if (melde(S.setzeProdukt(gewaehlt, x))) uebersicht(); }
    else if (a === 'alle') { const n = S.wieDieser(gewaehlt), v = s0.drucker.filter(z => z.art === d.art).length - 1; klang.kauf(); hinweis(n < v ? `Auf ${n} von ${v} Druckern übertragen. Die anderen brauchen erst eine Nachrüstung.` : `Alle ${v + 1} ${S.DRUCKER[d.art].n} drucken jetzt ${S.PRODUKTE[d.produkt].n}${d.fil ? ' aus ' + S.FILAMENTE[d.fil].n : ''}`, 'gut'); }
    else if (a === 'filament') { if (melde(S.setzeFilament(gewaehlt, x))) uebersicht(); }
    else if (a === 'profil') melde(S.setzeProfil(gewaehlt, +x));
    else if (a === 'armkauf') { if (melde(S.kaufeArm(platzWahl))) { platzWahl = null; waehleArm(s0.arme[s0.arme.length - 1].id); } }
    else if (a === 'armstufe') melde(S.verbessereArm(armWahl));
    else if (a === 'armplatz') { if (melde(S.versetzeArm(armWahl, ...x.split(',').map(Number)))) Welt.waehle(null, s0.arme.find(g => g.id === armWahl).platz); }
    else if (a === 'armweg') { if (melde(S.verkaufeArm(armWahl))) schliesse(); }
    else if (a === 'vertrag') melde(S.nimmVertrag(+x));
    else if (a === 'uebernahme') melde(S.uebernimm(+x));
    else if (a === 'talent') melde(S.lerneTalent(+x, y));
    else if (a === 'raus') { const w = s0.team.find(w => w.id === +x); if (w) frage(`${w.name} entlassen?`, 'Erfahrung und Talente gehen verloren.', [['Entlassen', () => { S.entlassePerson(w.id); zeichne(true); }], ['Behalten']]); }
    else if (a === 'ereignis') ereignisFrage();
    else if (a === 'rette') repariereSelbst(gewaehlt);
    else if (a === 'warte') melde(S.warte(gewaehlt));
    else if (a === 'preis') melde(S.setzePreis(d.produkt, +x));
    else if (a === 'tiefe') melde(S.setzeTiefe(+x));
    else if (a === 'einz') melde(S.stelleEinz(gewaehlt, x, +y));
    else if (a === 'endlos') melde(S.startEndlos());
    else if (a === 'erweitern') melde(S.erweitere());
    else if (a === 'umbau') melde(S.ruesteNach(gewaehlt, x));
    else if (a === 'umbaualle') {
      let n = 0, grund = true; for (const z of s0.drucker.filter(z => z.art === d.art && S.umbauDa(z, x) === false)) { grund = S.ruesteNach(z.id, x); if (grund !== true) break; n++; }
      if (n) { klang.kauf(); hinweis(`${S.UMBAU[x].n} in ${n} Drucker eingebaut${grund === true ? '' : '. ' + grund}`, 'gut'); } else melde(grund);
    }
    else if (a === 'sammle' || a === 'fix') bediene(gewaehlt);
    else if (a === 'weg') frage('Drucker verkaufen?', `Du bekommst ${eur(S.erstattung(d))} zurück. Das ist die Hälfte des Kaufpreises.`, [['Verkaufen', () => { if (melde(S.verkaufeDrucker(d.id))) schliesse(); }], ['Behalten']]);
    else if (a === 'tutorende') { tutor = -1; einstieg(); kopf(); speichere(); }
    else if (a === 'takt') tempo = tempo ? tempo % 3 + 1 : 1;
    else if (a === 'grafik') { const l = Object.keys(GRAFIK); grafik = l[(l.indexOf(grafik) + 1) % 3]; Welt.grafik(grafik); }
    else if (a === 'ton') ton = !ton;
    else if (a === 'werk') werk = !werk;
    else if (a === 'musik') musik = !musik;
    else if (a === 'laut') laut = +x;
    else if (a === 'lied') Musik.spiele(+x);
    else if (a === 'naechstes') Musik.naechstes();
    else if (a === 'tipps') tipps = !tipps;
    else if (a === 'reden') { reden = !reden; redeZu(); }
    else if (a === 'paeckchen') melde(S.nimmPaeckchen());
    else if (a === 'tierbau') melde(S.baueTier());
    else if (a === 'streicheln') streichle();
    else if (a === 'tiername') frage('Wie soll es heißen?', nameFeld(), [['Speichern', () => { nenne(); zeichne(); }], ['Abbrechen']]);
    else if (a === 'tierfarbe') S.faerbeTier(x, y || '');
    else if (a === 'tippweg') tippWeg(x);
    else if (a === 'nachschlagen') { schliesseMenue(); oeffne('buch'); }
    else if (a === 'app') app.los();
    else if (a === 'robo') melde(S.kaufeRobo());
    else if (a === 'packm') melde(S.kaufePackm());
    else if (a === 'planp') planNeu.p = x;
    else if (a === 'planf') planNeu.f = x;
    else if (a === 'plann') planNeu.n = Math.min(200, Math.max(5, planNeu.n + +x * (planNeu.n >= 50 && +x > 0 || planNeu.n > 50 ? 5 : 1)));
    else if (a === 'plandazu') { if (melde(S.plane(gewaehlt, planNeu))) klang.kauf(); }
    else if (a === 'planauf') melde(S.planeAuftrag(+x, y ? +y : undefined));
    else if (a === 'planweg') S.planWeg(gewaehlt, +x);
    else if (a === 'planvor') S.planVor(gewaehlt, +x);
    else if (a === 'zimmer') melde(S.baueZimmer(x));
    else if (a === 'look') S.setzeLook(x, y);
    else if (a === 'umstellen') umstellen(!umbau);
    else if (a === 'menue') oeffneMenue(x);
    else if (a === 'standlade') ladeStand(x);
    else if (a === 'standweg') { const p = lies(decodeURIComponent(x)); if (p) frage('Spielstand löschen?', `${rein(p.name)}: ${stand2(p)}. Das lässt sich nicht rückgängig machen.`, [['Behalten'], ['Löschen', () => { localStorage.removeItem(STAND + p.name); notiz = `„${p.name}“ ist gelöscht.`; zeichneMenue(); }]]); }
    else if (a === 'standdatei') sichereDatei();
    else if (a === 'standauf') oeffneDatei();
    else if (a === 'kontoneu') kontoStart(true);
    else if (a === 'kontosync') { const k = Konto.ich(); notiz = ''; (k.version == null ? gleicheAb() : name === k.name ? sichereOnline().then(() => true) : Promise.resolve(true)).then(ok => { if (ok === false) notiz = 'Der Online-Speicher ist gerade nicht erreichbar.'; zeichneMenue(); }); }
    else if (a === 'kontoab') sichereOnline().then(() => Konto.abmelden()).then(() => { notiz = 'Abgemeldet. Dein Spiel bleibt auf diesem Gerät.'; zeichneMenue(); });
    else if (a === 'kontoweg') frage('Konto löschen?', 'Dein Konto und der Online-Stand werden endgültig gelöscht. Das Spiel auf diesem Gerät bleibt.', [['Behalten'], ['Konto löschen', () => Konto.loeschen().then(r => { notiz = r === true ? 'Dein Konto ist gelöscht.' : r; zeichneMenue(); })]]);
    else if (a === 'weiter') schliesseMenue();
    else if (a === 'los') neustart(+x);
    else if (a === 'neu') frage('Neues Spiel beginnen?', (name ? `„${rein(name)}“ bleibt unter Spielstände gespeichert.` : 'Dein jetziges Imperium wird gelöscht. Das lässt sich nicht rückgängig machen. Willst du es behalten, speichere es zuerst im Hauptmenü unter Spielstände.') + '<br><br><b>Gemütlich:</b> ohne Fristen und Strafen, alles wartet auf dich.<br><b>Hart:</b> mit Fristen, 60 % höhere Kosten, niedrigere Preise, mehr Fehldrucke. Wer drei Tage im Minus ist, geht pleite.', [['Neu, gemütlich', () => neustart(0)], ['Neu, hart', () => neustart(1)], ['Weiterspielen']]);
    zeichne(true); kopf(); zeichneMenue();
  }
  // Nach einer Auswahl zurück zum Drucker, dort sieht man gleich das Ergebnis
  function uebersicht() { reiter.info = 'start'; $('tafel').scrollTop = 0; }
  function bediene(id) { selbst = true; try { return leere(id); } finally { selbst = false; } }
  function leere(id) {
    const d = S.stand().drucker.find(d => d.id === id); if (!d) return false;
    if (d.fehl) { S.repariere(id); klang.kauf(); return true; }
    if (d.aus) { S.sammle(id, true); klang.geld(); return true; }
    return false;
  }
  function ereignisFrage() {
    const e = S.stand().ereignis; if (!e) return; const E = S.EREIGNISSE[e.id];
    frage(E.n, `${S.ereignisText(e)}<span class="folgen">${E.wahl.map(o => `<span><b>${o.t}</b>${S.ereignisPreis(o) ? `, ${eur(S.ereignisPreis(o))}` : ''}<br>${o.i}</span>`).join('')}</span>`, E.wahl.map((o, i) => [o.t, () => { if (melde(S.entscheide(i, true))) kopf(); }]));
  }
  // ---- Fehldruck selbst reparieren: dreimal im grünen Bereich stoppen
  const HANDGRIFF = { haftung: ['Bett leveln', 'Stopp, wenn die Düse genau über dem Bett steht.'], warping: ['Bauraum wärmen', 'Stopp, wenn die Wärme stimmt.'], feucht: ['Filament trocknen', 'Stopp, bevor das Filament zu heiß wird.'], duese: ['Düse wechseln', 'Zieh die neue Düse mit dem richtigen Dreh fest.'], tempo: ['Tempo einpendeln', 'Stopp, wenn der Druckkopf ruhig läuft.'], verschleiss: ['Riemen spannen', 'Stopp, wenn der Riemen richtig sitzt.'], temp: ['Düse einstellen', 'Stopp, wenn die Temperatur passt.'] };
  function repariereSelbst(id) {
    const d = S.stand().drucker.find(d => d.id === id); if (!d || !d.fehl) return;
    const [titel, text] = HANDGRIFF[d.grund] || HANDGRIFF.haftung, dlg = $('dialog'); let runde = 0, daneben = 0, x = 0, r = 1, mitte = .5, breit = .26, los = performance.now(), aus = false;
    dlg.innerHTML = `<h2>${titel}</h2><p>${text} Dreimal treffen, dann läuft der Druck weiter.</p><div class="regler"><i class="ziel"></i><i class="nadel"></i></div><div class="treffer" aria-live="polite"></div><div class="knoepfe"><button class="k h" data-i="stopp">Stopp</button><button class="k" data-i="weg">Nur abräumen</button></div>`;
    const ziel = dlg.querySelector('.ziel'), nadel = dlg.querySelector('.nadel'), tr = dlg.querySelector('.treffer');
    const neu = () => { breit = [.26, .2, .15][runde]; mitte = breit / 2 + .1 + Math.random() * (.8 - breit); ziel.style.left = (mitte - breit / 2) * 100 + '%'; ziel.style.width = breit * 100 + '%'; tr.textContent = `${runde} von 3 getroffen${daneben ? `, ${daneben}-mal daneben` : ''}`; };
    const ende = f => { aus = true; dlg.close(); f(); kopf(); zeichne(true); };
    neu();
    dlg.onclick = e => {
      const b = e.target.closest('[data-i]'); if (!b) return;
      if (b.dataset.i === 'weg') return ende(() => { S.repariere(id); klang.kauf(); });
      if (Math.abs(x - mitte) <= breit / 2 + .01) { runde++; piep(440 + 180 * runde, .12); if (runde === 3) return ende(() => S.rette(id, !daneben)); }
      else { daneben++; klang.nein(); if (daneben === 3) return ende(() => { S.repariere(id); hinweis('Nicht mehr zu retten. Fehldruck abgeräumt.', 'schlecht'); }); }
      neu();
    };
    dlg.oncancel = () => { aus = true; };
    if (!dlg.open) dlg.showModal();
    (function lauf(t) { if (aus || !dlg.open) return; const dt = Math.min(.05, Math.max(0, (t - los) / 1000)); los = t; x += r * dt * (.55 + .16 * runde) * (S.gemuetlich() ? .6 : 1); if (x > 1) { x = 1; r = -1; } if (x < 0) { x = 0; r = 1; } nadel.style.left = x * 100 + '%'; requestAnimationFrame(lauf); })(los);
  }
  function neustart(hart) { speichere(); sichereOnline(); name = Konto.ich() && neuling && !lies(Konto.ich().name) ? Konto.ich().name : ''; S.neu(); S.stand().hart = hart ? 1 : 0; Welt.leereKunden(); tempo = 1; tutor = 0; tipp = null; zielKey = ''; neuling = false; offenSeit = 0; schliesse(); if (menue) schliesseMenue(); speichere(); kopf(); }
  function wisch(id, erster) {
    if (erster) { try { navigator.vibrate && navigator.vibrate(12); } catch {} if (tafel) schliesse(); hinweis('Jetzt über die Drucker streichen'); }
    bediene(id);
  }
  function klick(t) {
    if (!t) { if (tafel) schliesse(); return; }
    if (t.drohne) { S.fangeDrohne(); kopf(); return; }
    if (t.regal) { oeffne('material', 'teile'); return; }
    if (t.zimmer) { oeffne('laden', 'raeume'); return; }
    if (t.kunde) { oeffne('auftraege'); return; }
    if (t.tier) { streichle(); return; }
    if (t.stamm) { oeffne('auftraege', 'stamm'); return; }
    if (t.arm != null) { waehleArm(t.arm); return; }
    if (t.platz != null) { oeffne('laden'); platzWahl = t.platz; Welt.waehle(null, t.platz); return; }
    // Am Handy öffnet ein Tipp auf einen fertigen Drucker keine Tafel, damit man zügig einsammeln kann
    const kaputt = S.stand().drucker.find(d => d.id === t.d); if (kaputt && kaputt.fehl && tutor < 0) { Welt.waehle(t.d); repariereSelbst(t.d); return; }
    const erledigt = bediene(t.d);
    if (erledigt && tafel !== 'info') { Welt.waehle(t.d); if (tafel) schliesse(); return; }
    gewaehlt = t.d; platzWahl = null; Welt.waehle(t.d); oeffne('info');
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-tafel],[data-akt],[data-tempo]'); if (!b) return;
    if (e.detail) b.blur(); // nach Mausklick gehört die Leertaste wieder der Pause
    if (b.dataset.akt) tue(b.dataset.akt);
    else if (b.dataset.tempo) { tempo = +b.dataset.tempo; kopf(); }
    else { platzWahl = null; tafel === b.dataset.tafel ? schliesse() : oeffne(b.dataset.tafel); }
  });
  addEventListener('keydown', e => {
    if ($('dialog').open || e.ctrlKey || e.metaKey || e.altKey) return;
    const aufKnopf = e.target.closest && e.target.closest('button'), s = S.stand(), k = e.key;
    if (menue) { if (k === 'Escape') { if (menue !== 'start') oeffneMenue('start'); else if (!neuling) schliesseMenue(); } return; }
    if (k === 'Escape') { if (umbau) umstellen(false); else if (tafel) schliesse(); else oeffneMenue(); }
    else if (k === 'u') umstellen(!umbau);
    else if (k === ' ' && !aufKnopf) { e.preventDefault(); tempo = tempo ? 0 : 1; kopf(); }
    else if (k >= '1' && k <= '3') { tempo = +k; kopf(); }
    else if (k === 'f') { S.fangeDrohne(); kopf(); }
    else if (k === 'q' || k === 'e') Welt.drehe(k === 'q' ? -.15 : .15);
    else if (k === '+' || k === '-') Welt.zoome(k === '+' ? 1.15 : .87);
    else if (k === 'ArrowRight' || k === 'ArrowLeft') {
      const l = [...s.drucker, ...s.arme].sort((a, b) => a.platz - b.platz), i = l.findIndex(d => d.id === (tafel === 'arm' ? armWahl : gewaehlt)), r = k === 'ArrowRight' ? 1 : -1;
      e.preventDefault(); const n = l[i < 0 ? 0 : (i + r + l.length) % l.length]; if (n.band) return waehleArm(n.id); gewaehlt = n.id; Welt.waehle(gewaehlt); oeffne('info');
    } else if (k === 'Enter' && !aufKnopf && gewaehlt != null) { bediene(gewaehlt); zeichne(true); }
  });

  // ---- Kopfzeile und linke Spalte
  const setze = (id, h) => { const e = $(id); if (e._h !== h) { e._h = h; e.innerHTML = h; } };
  function kopf() {
    const s = S.stand();
    setze('geld', eur(s.geld)); setze('promin', `+${eur(S.proMinute() * S.RUHE)} pro Min.`); setze('ruf', zahl(s.ruf)); setze('tag', S.tag());
    $('tagbahn').style.width = (s.t % S.TAG) / S.TAG * 100 + '%';
    setze('takt', (tempo || 1) + '×'); $('takt').classList.toggle('laeuft', !!tempo);
    document.querySelectorAll('#tempo [data-tempo]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.tempo === tempo));
    const z = S.zielJetzt();
    $('ziel').hidden = !z || tutor >= 0; if (z) setze('ziel', `${z.t || `Nimm insgesamt ${eur(z.umsatz)} ein`}${z.geld ? `<small><i>Belohnung: </i>${eur(z.geld)}</small>` : ''}`);
    document.body.classList.toggle('dunkel', s.still > 0);
    setze('schnell', (s.ereignis ? `<button data-akt="ereignis" class="${S.gemuetlich() ? '' : 'eilt'}"><b class="frage" aria-hidden="true">?</b><span>${S.EREIGNISSE[s.ereignis.id].n}${S.gemuetlich() ? '' : `, noch ${zeit(s.ereignis.rest)}`}</span></button>` : '') + (S.geschenkDa(heute()) && s.stat.teile >= 5 ? `<button data-akt="geschenk">${bild('geschenk')}Tagesgeschenk öffnen</button>` : '') + (S.paeckchenDa() && s.stat.teile >= 5 ? `<button data-akt="paeckchen">${bild('paeckchen')}Festpäckchen öffnen</button>` : '') + (s.drohne ? `<button data-akt="drohne">${bild('drohneflug')}Drohne fangen</button>` : '') + (s.kapseln && s.stat.teile >= 10 ? `<button data-akt="kapsel">${bild('kapsel')}${s.kapseln > 1 ? s.kapseln + ' Kapseln' : 'Kapsel'} öffnen</button>` : ''));
    const me = s.messe, mw = me && s.stat.umsatz - me.ab, ms = me && (S.MESSE.find(x => mw < x.ab * me.ziel) || S.MESSE[2]);
    setze('aktiv', (me ? `<div><p><b>Maker-Messe</b><span>${zeit(me.rest)}</span></p><p>${mw >= S.MESSE[2].ab * me.ziel ? 'Gold sicher!' : `${ms.n}: ${eur(mw)} von ${eur(ms.ab * me.ziel)}`}</p><i class="bahn"><i style="width:${Math.min(100, mw / (ms.ab * me.ziel) * 100).toFixed(0)}%"></i></i></div>` : '') + Object.entries(s.aktiv).map(([b, x]) => `<span>${S.BOOSTER[b].n} <b>${zeit(x)}</b></span>`).join(''));
    setze('laufend', (s.projekt ? `<div><p><b>${S.PROJEKTE[s.projekt.i].n}</b></p><i class="bahn"><i style="width:${s.projekt.teile.reduce((a, t) => a + t.da, 0) / s.projekt.teile.reduce((a, t) => a + t.n, 0) * 100}%"></i></i></div>` : '') + s.vertraege.map(v => `<div><p><b>${zahl(v.da)}/${zahl(v.n)} ${S.PRODUKTE[v.p].n}</b><span>heute</span></p><i class="bahn"><i style="width:${v.da / v.n * 100}%"></i></i></div>`).join('') + s.auftraege.map(a => `<div><p><b>${a.endlos ? `Stufe ${a.endlos}: ` : ''}${a.da}/${a.n} ${a.f ? `<i class="tupf" style="background:${S.FARBEN[a.f].f}"></i>` : ''}${S.PRODUKTE[a.p].n}${a.f ? ', ' + S.FARBEN[a.f].n : ''}${a.m ? ', ' + S.FILAMENTE[a.m].n : ''}</b>${S.gemuetlich() && !a.endlos ? '' : `<span class="${a.rest < 20 ? 'knapp' : ''}">${zeit(a.rest)}</span>`}</p><i class="bahn"><i style="width:${a.da / a.n * 100}%"></i></i></div>`).join(''));
    setze('stoffe', Object.entries(S.STOFF).filter(([m]) => s.drucker.some(d => S.stoff(d) === m)).map(([m, t]) => { const w = s.lager[m] / S.lagerMax(); return `<span class="${s.lager[m] < S.lagerMax() * .06 ? 'wenig' : ''}">${t.n}<b>${zahl(s.lager[m], 1)} kg</b><i class="bahn"><i style="width:${(w * 100).toFixed(0)}%;background:${t.farbe}"></i></i></span>`; }).join(''));
    const n = s.angebote.length + (!s.projekt && s.stat.teile > 4 && S.projekte().some(x => !x.fehlt.length) ? 1 : 0); $('anzahl').hidden = !n; if (n) setze('anzahl', n);
  }

  // ---- Kleine Gespräche: ab und zu sagt jemand aus dem Team etwas, manchmal antwortet eine zweite Person
  let reden = true, rede = null, redeAb = 18, zuletztGesagt = [];
  const SAETZE = [
    [() => 1, 'Das Summen der Drucker macht richtig zufrieden.'], [() => 1, 'Riecht ihr das? Frisch gedruckt.'], [() => 1, 'Wer hat meine Tasse gesehen?', 'Steht auf dem Versandtisch.'], [() => 1, 'Die erste Schicht ist immer die schönste.', 'Und die letzte die spannendste.'],
    [() => 1, 'Ich könnte den ganzen Tag zuschauen.', 'Machst du doch schon.'], [() => 1, 'Heute läuft alles wie geschmiert.', 'Weil ich geschmiert habe!'], [() => 1, 'Ich habe von Schlüsselanhängern geträumt.'], [() => 1, 'Kurze Pause?', 'Gleich, nur noch dieses eine Teil.'],
    [s => s.deko.kaffee, 'Der Kaffee ist heute besonders gut.'], [s => s.deko.katze, 'Die Katze liegt schon wieder auf den Kartons.', 'Sie arbeitet im Versand.'], [s => s.deko.radio, 'Oh, mein Lieblingslied!'], [s => s.deko.aquarium, 'Ein Fisch hat mir zugezwinkert.'],
    [s => s.zimmer.pause, 'Im Pausenraum gibt es noch Kuchen.', 'Gab es.'], [s => s.arme.length, 'Der Greifarm winkt mir manchmal zu.'], [s => s.bots.length, 'Die Roboter haben immer Vorfahrt.', 'Wer hat das entschieden?'], [s => s.packm, 'Die Maschine klebt schöner als ich.'],
    [() => S.tierDa(), () => `${esc(S.stand().tier.name)} ist mir eben hinterhergefahren.`, 'Das macht es nur bei Leuten, die es mag.'], [() => S.tierDa(), () => `Schläft ${esc(S.stand().tier.name)} eigentlich im Stehen?`], [s => s.tier && s.tier.teile, 'Ich bin so gespannt auf unseren kleinen Roboter!'],
    [() => S.wetter() === 'regen', 'Bei dem Regen ist es drinnen am schönsten.'], [() => S.wetter() === 'schnee', 'Es schneit! Bauen wir nachher etwas?', 'Draußen oder am Drucker?'], [() => S.wetter() === 'laub', 'Wer fegt heute das Laub?', 'Der Wind, hoffe ich.'], [() => S.wetter() === 'bluete', 'Überall fliegen Blüten herum.'], [() => S.wetter() === 'klar', 'Schönes Licht heute.'],
    [s => s.angebote.some(a => a.wunsch && a.wunsch.g), 'Schaut mal, wer da draußen wartet!'], [s => s.post.length, 'Habt ihr das neue Foto gesehen?', 'Das hängen wir auf!'], [s => s.projekt, () => `Ich freue mich schon auf „${S.PROJEKTE[S.stand().projekt.i].n}“.`],
    [() => S.fest(), () => `${S.FESTE[S.fest().id].n}! Habt ihr die Wiese gesehen?`, 'Ich war schon dreimal draußen.'], [s => (s.t % S.TAG) / S.TAG > .74, 'Abends ist es hier am gemütlichsten.'], [s => s.drucker.some(d => d.farbe), 'So viele Farben! Da bekommt man gute Laune.'],
  ];
  function redeZu() { rede = null; redeAb = 25 + Math.random() * 25; $('rede').replaceChildren(); }
  function plaudere(dt, pause) {
    const s = S.stand(), weg = pause || tafel || umbau || tutor >= 0 || !reden || s.still > 0;
    if (weg) { if (rede) redeZu(); return; }
    if (!rede) {
      if ((redeAb -= dt) > 0 || !s.team.length) return;
      const kann = SAETZE.filter(x => x[0](s) && !zuletztGesagt.includes(x) && (!x[2] || s.team.length > 1)); if (!kann.length) { zuletztGesagt = []; return; }
      const besonders = kann.filter(x => SAETZE.indexOf(x) > 7), l = besonders.length && Math.random() < .65 ? besonders : kann, x = l[Math.random() * l.length | 0], wer = [...s.team].sort(() => Math.random() - .5);
      zuletztGesagt.push(x); if (zuletztGesagt.length > 10) zuletztGesagt.shift(); rede = { x, wer: [wer[0].id, wer[1] && wer[1].id], i: 0, t: 0 }; blase();
    }
    rede.t += dt; if (rede.t > 4.6) { if (rede.i === 0 && rede.x[2]) { rede.i = 1; rede.t = 0; blase(); } else { redeZu(); return; } }
    const w = s.team.find(w => w.id === rede.wer[rede.i]), b = $('rede').firstChild; if (!w || !b) return redeZu();
    const p = Welt.aufSchirm(w.x, 1.75, w.z), h = b.offsetWidth / 2 + 8, x = Math.min(innerWidth - h, Math.max(h, p.x)); b.style.transform = `translate(${Math.round(x)}px, ${Math.round(p.y)}px) translate(-50%, -100%)`; b.style.setProperty('--spitze', Math.round(p.x - x) + 'px');
    b.hidden = p.y < 130 || p.y > innerHeight - 90 || p.x < 0 || p.x > innerWidth;
  }
  function blase() { const t = rede.x[1 + rede.i], b = document.createElement('p'), w = S.stand().team.find(w => w.id === rede.wer[rede.i]); b.innerHTML = `<b>${esc(w ? w.name : '')}</b>${typeof t === 'function' ? t() : t}`; $('rede').replaceChildren(b); }

  // ---- Speichern
  // ---- Einstieg: fünf kurze Schritte im laufenden Spiel. Jeder endet erst, wenn die Handlung passiert ist.
  // `wo` nennt den Drucker (Zahl) oder Knöpfe, der erste sichtbare bekommt den Pfeil.
  let tutor = -1, zielKey = '', letztesPla = 0;
  const tippen = finger ? 'Tipp' : 'Klick';
  const voll = s => s.drucker.find(d => d.aus || d.fehl), zumDrucker = s => (voll(s) || s.drucker[0]).id;
  const inTafel = (t, akt, tab) => [...(tafel === t ? [`#tafel [data-akt^="${akt}"]`, ...(tab ? [`[data-akt="reiter:${t}:${tab}"]`] : [])] : [`#dock [data-tafel=${t}]`])];
  const EINSTIEG = [
    { t: 'Willkommen in deiner Garage!', x: s => voll(s) ? `Das erste Teil ist fertig. ${tippen} auf den Drucker, um es einzusammeln und zu verkaufen.` : 'Dein erster Drucker läuft schon. Gleich ist ein Schlüsselanhänger fertig.', ok: s => s.leben.hand > 0, wo: zumDrucker },
    { t: 'Mehr Drucker, mehr Geld', x: s => s.geld >= S.DRUCKER.mini.preis ? 'Kauf im Shop einen zweiten Krümel Mini.' : `Ein zweiter kostet ${eur(S.DRUCKER.mini.preis)}. Sammle weiter ein, bis es reicht.`, ok: s => s.drucker.length > 1, wo: s => s.geld >= S.DRUCKER.mini.preis ? inTafel('laden', 'drucker:mini', 'drucker') : zumDrucker(s) },
    { t: 'Nachschub besorgen', x: s => s.geld >= S.kgPreis('pla') ? 'Ohne Filament steht alles still. Kauf im Lager unter Material etwas nach.' : 'Ohne Filament steht alles still. Sammle Teile ein, dann kaufst du etwas nach.', ok: s => s.lager.pla > letztesPla + .2, wo: s => s.geld >= S.kgPreis('pla') ? inTafel('material', 'stoff:pla', 'lager') : zumDrucker(s) },
    { t: 'Dein erster Kunde', x: s => s.angebote.length ? 'Vor der Garage wartet jemand. Nimm den Auftrag an, er zahlt mehr als der normale Verkauf.' : 'Aufträge zahlen mehr als der normale Verkauf. Gleich kommt jemand vorbei.', ok: s => s.auftraege.length || s.stat.auftraege, wo: s => s.angebote.length ? inTafel('auftraege', 'nimm:', 'kunden') : zumDrucker(s) },
    { t: 'Das war’s schon!', x: () => `Fertige Teile zählen von selbst für den Auftrag. Ab jetzt zeigt dir das gelbe Feld hier dein nächstes Ziel. ${finger ? 'Zwei Finger zoomen und drehen die Ansicht.' : 'Mit dem Mausrad zoomst du, mit der rechten Maustaste drehst du.'}`, ende: true },
  ];
  function einstieg() {
    const s = S.stand();
    if (tutor >= 0 && EINSTIEG[tutor].ok && EINSTIEG[tutor].ok(s)) { tutor++; zielKey = ''; klang.gross(); if (EINSTIEG[tutor].ende) { schliesse(); Welt.konfetti(); } speichere(); }
    letztesPla = s.lager.pla;
    const e = EINSTIEG[tutor], h = !e && zeigeTipp(); $('tutor').hidden = !e && !h;
    if (h) return setze('tutor', `<h2>${h.t}</h2><p>${h.x}</p><div><button data-akt="tippweg">Verstanden</button><button data-akt="tippweg:mehr">Mehr dazu</button></div>`);
    if (!e) return;
    setze('tutor', `<h2>${e.t}</h2><p>${e.x(s)}</p><div>${e.ende ? '<button class="k h" data-akt="tutorende">Loslegen</button>' : `<span>Schritt ${tutor + 1} von ${EINSTIEG.length - 1}</span><button data-akt="tutorende">Überspringen</button>`}</div>`);
  }
  function zeige() {
    const z = $('zeiger'), s = S.stand(), e = EINSTIEG[tutor], wo = !menue && e && e.wo && !$('dialog').open ? e.wo(s) : null; let p = null;
    if (typeof wo === 'number') { const d = s.drucker.find(d => d.id === wo), q = d && !tafel && S.platzPos(d.platz); if (q) { p = Welt.aufSchirm(q.x, 1.9, q.z); } }
    else if (wo) for (const w of wo) {
      const k = document.querySelector(w); if (!k) continue;
      if (zielKey !== w) { zielKey = w; if (k.closest('#tafel')) k.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
      const r = k.getBoundingClientRect(), t = k.closest('#tafel') && $('tafel').getBoundingClientRect();
      if (r.width && (!t || (r.top > t.top + 40 && r.bottom < t.bottom + 4))) p = { x: r.left + r.width / 2, y: r.top + 6 };
      break;
    }
    z.hidden = !p; if (p) z.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px)`;
  }
  const paket = () => { const s = S.stand(); s.zuletzt = offenSeit || Date.now(); return { spiel: s, ton, werk, musik, laut, tipps, reden, grafik, tutor, name }; };
  // KEY hält immer das laufende Spiel. Mit Namen liegt es zusätzlich unter STAND + Name, dort bleibt es beim Wechseln stehen.
  function speichere() { if (neuling) return false; try { const t = JSON.stringify(paket()); localStorage.setItem(KEY, t); if (name) localStorage.setItem(STAND + name, t); return true; } catch { return false; } }
  const taugt = p => !!(p && p.spiel && p.spiel.v === 1 && Array.isArray(p.spiel.drucker) && p.spiel.drucker.length && p.spiel.drucker.every(d => d && S.DRUCKER[d.art] && S.PRODUKTE[d.produkt]) && S.ORTE[p.spiel.ort] && Number.isFinite(p.spiel.geld) && Number.isFinite(p.spiel.t));
  function lies(n) { try { const p = JSON.parse(localStorage.getItem(STAND + n)); return taugt(p) ? { ...p, name: n } : null; } catch { return null; } }
  const stand2 = p => `${S.ORTE[p.spiel.ort].n}, Tag&nbsp;${Math.floor(p.spiel.t / S.TAG) + 1}, ${eur(p.spiel.geld)}`;
  function alleStaende() {
    const l = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(STAND)) { const p = lies(k.slice(STAND.length)); if (p) l.push({ name: p.name, key: encodeURIComponent(p.name), text: stand2(p) }); } } } catch {}
    return l.sort((a, b) => (b.name === name) - (a.name === name) || a.name.localeCompare(b.name, 'de'));
  }
  const putze = n => String(n || '').replace(/[\p{C}<>"&:]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 20);
  function sichereAls(roh) {
    const n = putze(roh), fertig = () => { const alt = name; name = n; eingabe = ''; if (speichere()) notiz = `Gespeichert als „${n}“.`; else { name = alt; notiz = 'Speichern ging nicht. Der Browser lässt es nicht zu oder sein Speicher ist voll. Sichere dein Spiel als Datei.'; } zeichneMenue(); };
    if (!n) { notiz = 'Gib einen Namen ein, dann kannst du speichern.'; zeichneMenue(); $('spieler').focus(); return; }
    eingabe = n; const da = n !== name && lies(n);
    if (da) frage('Name schon vergeben', `Unter „${rein(n)}“ liegt schon ein Spiel: ${stand2(da)}. Soll dein jetziges Spiel es ersetzen?`, [['Anderen Namen wählen'], ['Ersetzen', fertig]]); else fertig();
  }
  function uebernimm(p) { setzeStand(p); schliesseMenue(); }
  function setzeStand(p) {
    S.lade(p.spiel); name = putze(p.name); tutor = p.tutor >= 0 && p.tutor < EINSTIEG.length ? p.tutor : -1;
    Welt.leereKunden(); neuling = false; tempo = 1; zielKey = ''; tipp = null; gewaehlt = null; armWahl = null; platzWahl = null; gemerkt = {}; letztesPla = S.stand().lager.pla; ansicht = true;
    offenSeit = menue ? p.spiel.zuletzt || Date.now() : 0; schliesse();
  }

  // ---- Online-Stand. Gesichert wird nur das Spiel, das so heißt wie das Konto.
  const onlineTeil = () => {
    const k = Konto.ich(); if (!Konto.geht) return '';
    if (!k) return '<h3>Online speichern</h3><p>Mit einem Konto spielst du auf jedem Gerät weiter.</p><button class="k h" data-akt="menue:konto">Anmelden oder Konto anlegen</button>';
    const d = k.zuletzt && new Date(k.zuletzt), wann = d && `${d.toDateString() === new Date().toDateString() ? 'heute' : d.toLocaleDateString('de-DE')} um ${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`;
    return `<h3>Online als ${rein(k.name)}</h3><p>${k.version == null ? 'Noch nicht abgeglichen.' : name !== k.name ? `Online gesichert wird nur das Spiel „${rein(k.name)}“.` : wann ? `Zuletzt online gesichert ${wann}.` : 'Wird gleich online gesichert.'}</p><div class="datei"><button class="k ${k.version == null ? 'h' : ''}" data-akt="kontosync">${k.version == null ? 'Jetzt abgleichen' : 'Jetzt sichern'}</button><button class="k" data-akt="kontoab">Abmelden</button></div><button class="still" data-akt="kontoweg">Konto löschen</button>`;
  };
  let onlineLaeuft = false, onlineAb = 0;
  const gut = o => o && taugt(o.daten) && sauber(o.daten);
  async function sichereOnline(zumSchluss) {
    const k = Konto.ich(); if (!k || neuling || name !== k.name || k.version == null || onlineLaeuft || S.stand().t === k.t) return;
    onlineLaeuft = true; onlineAb = performance.now() + 60000;
    try { const t = S.stand().t, v = await Konto.sichere(paket(), k.version, zumSchluss); if (v > 0) Konto.setze(v, t); else if (v === -1) { onlineLaeuft = false; await gleicheAb(); } } finally { onlineLaeuft = false; zeichneMenue(); }
  }
  // Holt den Online-Stand und fragt nur, wenn hier und dort Verschiedenes liegt
  async function gleicheAb(still) {
    const k = Konto.ich(); if (!k || onlineLaeuft || (still && !neuling && name !== k.name)) return true;
    onlineLaeuft = true; let o;
    try { if (still && k.version != null) { const v = await Konto.version(); if (v === undefined) return false; if (v === k.version) return true; } o = await Konto.hole(); } finally { onlineLaeuft = false; }
    if (o === undefined) return false; if (Konto.ich() !== k && (!Konto.ich() || Konto.ich().id !== k.id)) return true;
    const eigen = !neuling && (name === k.name || (!name && !lies(k.name))), hier = eigen ? paket() : lies(k.name);
    const nimmHier = v => { if (!eigen) { if (name) speichere(); setzeStand(lies(k.name)); } name = k.name; speichere(); Konto.setze(v, null); onlineAb = 0; sichereOnline(); };
    const nimmDort = () => { if (name && name !== k.name) speichere(); setzeStand({ ...o.daten, name: k.name }); speichere(); Konto.setze(o.version, o.daten.spiel.t); if (menue) { oeffneMenue('start'); } else hinweis('Dein Online-Stand ist geladen', 'gut'); };
    if (!o) { if (hier) nimmHier(0); else { if (!neuling) { speichere(); name = k.name; speichere(); } Konto.setze(0, null); sichereOnline(); } zeichneMenue(); return true; }
    if (!gut(o)) { notiz = 'Der Online-Stand lässt sich nicht lesen.'; zeichneMenue(); return true; }
    if (!hier) { nimmDort(); return true; }
    if (o.daten.geraet === Konto.geraet && eigen && name === k.name && k.version != null) { Konto.setze(o.version, o.daten.spiel.t); sichereOnline(); return true; }   // kam von hier, nur die Antwort ging verloren
    if (hier.spiel.t === o.daten.spiel.t || (k.version != null && hier.spiel.t === k.t)) { nimmDort(); return true; }
    if ($('dialog').open) return true;
    frage('Welchen Stand möchtest du?', `Online und auf diesem Gerät liegen verschiedene Spiele. Der andere Stand wird ersetzt.<br><br><b>Online:</b> ${stand2(o.daten)}<br><b>Hier:</b> ${stand2(hier)}`, [['Online-Stand nehmen', nimmDort], ['Stand von hier nehmen', () => nimmHier(o.version)]]);
    return true;
  }
  async function kontoStart(neu) {
    const n = $('kname').value, p = $('kpass').value, sag = t => { const e = $('kontonotiz'); if (e) e.textContent = t; }; if (onlineLaeuft) return;
    sag('Einen Moment …'); const r = await (neu ? Konto.anlegen(n, p) : Konto.anmelden(n, p)); if (r !== true) return sag(r);
    notiz = `Angemeldet als „${Konto.ich().name}“.`; menue === 'konto' && (menue = 'staende'); const ok = await gleicheAb(); if (!ok) notiz = 'Angemeldet, aber der Online-Stand ist gerade nicht erreichbar.'; zeichneMenue();
  }
  function ladeStand(x) {
    const p = lies(decodeURIComponent(x)); if (!p) { notiz = 'Dieser Stand lässt sich nicht lesen.'; return zeichneMenue(); }
    if (neuling || name) { speichere(); return uebernimm(p); }
    frage('Erst dein Spiel speichern?', `Dein jetziges Spiel hat noch keinen Namen (${stand(S.stand())}). Wenn du „${rein(p.name)}“ lädst, geht es verloren.`, [['Erst speichern', () => { const f = $('spieler'); if (f) f.focus(); }], ['Trotzdem laden', () => uebernimm(p)]]);
  }
  function sichereDatei() {
    const u = URL.createObjectURL(new Blob([JSON.stringify(paket())], { type: 'application/json' })), a = document.createElement('a');
    a.href = u; a.download = `Druck-Imperium ${name || 'Spielstand'}.json`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 9000);
    notiz = 'Die Datei liegt bei deinen Downloads.'; zeichneMenue();
  }
  // Dateien können von anderen stammen: Texte aus dem Stand landen in der Anzeige, darum kommt nichts hinein, was wie HTML aussieht
  const sauber = (w, tief = 0) => tief > 12 ? false : typeof w === 'string' ? !/[<>"&]/.test(w) : w && typeof w === 'object' ? Object.entries(w).every(([k, v]) => k !== '__proto__' && !/[<>"&]/.test(k) && sauber(v, tief + 1)) : true;
  function oeffneDatei() {
    const f = document.createElement('input'); f.type = 'file'; f.accept = '.json,application/json';
    f.onchange = async () => {
      let p = null; try { if (f.files[0].size < 5e6) p = JSON.parse(await f.files[0].text()); } catch {}
      if (!taugt(p) || !sauber(p)) notiz = 'Das ist keine Spielstand-Datei von Druck-Imperium.';
      else {
        const wunsch = putze(p.name) || 'Spielstand'; let n = wunsch, i = 2; while (localStorage.getItem(STAND + n) != null) n = `${wunsch.slice(0, 16)} ${i++}`;
        try { localStorage.setItem(STAND + n, JSON.stringify({ ...p, name: n })); notiz = `„${n}“ ist da. Tippe auf Laden.`; } catch { notiz = 'Der Speicher des Browsers ist voll. Lösche einen alten Stand.'; }
      }
      zeichneMenue();
    };
    f.click();
  }
  document.addEventListener('submit', e => { if (e.target.id === 'anmelden') { e.preventDefault(); kontoStart(false); } if (e.target.id === 'sichern') { e.preventDefault(); sichereAls($('spieler').value); } });
  document.addEventListener('input', e => { if (e.target.id === 'spieler') e.target.setAttribute('value', e.target.value); });
  function hole() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }
  function zurueck(sek) {
    const b = S.offline(sek);
    if (b > 0) frage('Willkommen zurück', `In ${S.bericht.sek >= 3600 ? zahl(S.bericht.sek / 3600, 1) + ' Stunden' : Math.round(S.bericht.sek / 60) + ' Minuten'} ist einiges passiert:<span class="bericht"><span>Gedruckte Teile, etwa</span><b>${kurz(S.bericht.teile)}</b><span>Im Einsatz</span><b>${[S.bericht.team && S.bericht.team + (S.bericht.team > 1 ? ' Leute' : ' Person'), S.bericht.arme && S.bericht.arme + (S.bericht.arme > 1 ? ' Greifarme' : ' Greifarm')].filter(Boolean).join(', ')}</b><span>Verdienst nach Kosten</span><b class="plus">${eur(b)}</b></span>${S.bericht.arme < 4 ? 'Jeder Greifarm erhöht den Verdienst in deiner Abwesenheit.' : ''}`, [['Weiter geht’s']]);
  }
  addEventListener('pagehide', () => { speichere(); sichereOnline(true); });
  let wegSeit = 0;
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (menue && !offenSeit && tempo) offenSeit = Date.now(); speichere(); sichereOnline(true); wegSeit = menue ? 0 : Date.now(); if (ak) ak.suspend().catch(() => {}); } else if (wegSeit && tempo) { zurueck((Date.now() - wegSeit) / 1000); wegSeit = 0; } });

  // ---- Schleife
  let ansicht = false;
  function start(d) {
    const p = d && d.spiel ? d : hole();
    if (p && p.spiel && p.spiel.v === 1) { S.lade(p.spiel); ton = p.ton !== false; werk = p.werk == null ? ton : p.werk; musik = p.musik == null ? ton : p.musik; laut = [0, 1, 2].includes(p.laut) ? p.laut : 1; tipps = p.tipps !== false; reden = p.reden !== false; if (GRAFIK[p.grafik]) grafik = p.grafik; if (p.tutor >= 0 && p.tutor < EINSTIEG.length) tutor = p.tutor; name = putze(p.name); } else { S.neu(); tutor = 0; neuling = true; }
    letztesPla = S.stand().lager.pla;
    let warHoch = null;
    const groesse = () => { Welt.masse(innerWidth, innerHeight); platz(); const h = innerHeight > innerWidth; if (h !== warHoch) { warHoch = h; ansicht = true; } };
    try { Welt.start($('welt'), klick, wisch); Welt.grafik(grafik); groesse(); nachschub = Welt.bilder(); bilder = nachschub.aus; teilBild = nachschub.teil; projektBild = nachschub.projekt; foto = nachschub.foto; tierBild = nachschub.tierBild; }
    catch (e) { console.error(e); $('laden-text').textContent = 'Dein Browser kann kein WebGL. Öffne das Spiel in einem aktuellen Chrome, Firefox oder Safari.'; return; }
    addEventListener('resize', groesse); $('laden-text').remove(); kopf();
    if (!neuling) offenSeit = p.spiel.zuletzt || Date.now();
    if (d && d.spiel && !neuling) schliesseMenue(); else { $('menue').classList.add('druckt'); oeffneMenue(); }   // nach einem Update im laufenden Spiel ohne Umweg weiter
    gleicheAb(true).then(zeichneMenue);
    let roh = performance.now(), ortZuletzt = -1, alt = roh, seitKopf = 0, seitSpeichern = 0;
    (function bild(jetzt) {
      requestAnimationFrame(bild);
      const dt = Math.min(.1, Math.max(0, (jetzt - alt) / 1000)); alt = jetzt;
      const pause = $('dialog').open || !tempo || !!menue;
      S.halte(tafel === 'info' ? gewaehlt : null);
      if (!pause) S.schritt(dt * tempo * S.RUHE);
      if (nachschub && !nachschub.weiter()) { nachschub = null; zeichne(); }
      Welt.bild(S.stand(), dt, !pause || !!menue);
      if (ansicht || ortZuletzt !== S.stand().ort) { ansicht = false; ortZuletzt = S.stand().ort; Welt.ansicht(warHoch); }
      if (!nachschub) Welt.miss((jetzt - roh) / 1000); roh = jetzt;
      if ((seitKopf += dt) > .15) { seitKopf = 0; if (menue) zeichneMenue(); else { if (S.stand().stat.teile >= 20) S.pruefeWoche(wochenNr()); einstieg(); kopf(); zeichne(); } }
      zeige(); plaudere(dt, pause);
      if (ak) Klang.takt(ak, { werk: werk && !pause, musik: musik && !document.hidden, laut, drucker: S.stand().still > 0 ? 0 : S.stand().drucker.filter(d => d.laeuft && !d.fehl).length, tempo, nacht: (S.stand().t % S.TAG) / S.TAG > .7 });
      if ((seitSpeichern += dt) > 5) { seitSpeichern = 0; speichere(); if (performance.now() > onlineAb) sichereOnline(); }
    })(alt);
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(paket);
  if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
})();

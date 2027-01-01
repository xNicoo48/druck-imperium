// Oberfläche: Tafeln, Eingaben, Speichern, Töne und die Spielschleife.
(function () {
  const $ = id => document.getElementById(id), S = Sim, KEY = 'druck-imperium-1';
  const zahl = (n, k = 0) => n.toLocaleString('de-DE', { maximumFractionDigits: k, minimumFractionDigits: 0 });
  const kurz = n => { const a = Math.abs(n); return a >= 1e9 ? zahl(n / 1e9, 2) + ' Mrd.' : a >= 1e6 ? zahl(n / 1e6, 2) + ' Mio.' : a >= 1e5 ? zahl(n / 1e3) + ' Tsd.' : zahl(a >= 100 ? Math.floor(n) : n, a >= 100 ? 0 : a % 1 > .005 ? 1 : 0); };
  const eur = n => kurz(n) + '\u00a0€';
  const zeit = t => { t = Math.max(0, Math.ceil(t / S.RUHE));   // Spielsekunden in echte
    return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
  const esc = t => String(t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const TAFELN = { laden: 'Shop', auftraege: 'Aufträge', forschung: 'Forschung', material: 'Lager', team: 'Team', betrieb: 'Betrieb' };
  const reiter = { laden: 'drucker', auftraege: 'kunden', betrieb: 'lage', material: 'lager', info: 'start' };
  const heute = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const AUFGABE = { teile: a => `Verkaufe ${zahl(a.n)}× ${S.PRODUKTE[a.p].n}`, auftrag: a => a.n > 1 ? `Erfülle ${a.n} Aufträge` : 'Erfülle einen Auftrag', hand: a => `Leere ${a.n} Drucker von Hand`, drohne: () => 'Fange eine Lieferdrohne', ausbau: a => a.n > 1 ? `Baue Drucker ${a.n}-mal aus` : 'Baue einen Drucker aus', umsatz: a => `Nimm ${eur(a.n)} ein`, fix: a => `Beseitige ${a.n} Fehldrucke` };
  const wochenNr = () => Math.floor((Date.now() / 864e5 + 3) / 7);
  const hochkant = matchMedia('(max-width: 760px) and (min-height: 501px)'), flach = matchMedia('(max-height: 500px)'), finger = matchMedia('(pointer: coarse)').matches;
  const GRAFIK = { auto: 'automatisch', schoen: 'schön', sparsam: 'sparsam' };
  let grafik = 'auto', nachschub = null, wischTipp = false;
  let tempo = 1, tafel = null, gewaehlt = null, bilder = {}, gedrueckt = false, letzteHtml = '', ton = true, werk = true, musik = true;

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
    if (art === 'verkauf') { if (d.summe) erloes(d.summe, d.ort.x, d.ort.z); else if (selbst) flug(`${d.imAuftrag}× Auftrag`, d.ort.x, d.ort.z); }
    else if (art === 'auftragFertig') { hinweis(`Auftrag für ${d.a.kunde} erfüllt: +${eur(d.a.lohn)}, +${d.a.ruf} Ruf`, 'gut'); klang.gross(); }
    else if (art === 'auftragWeg') hinweis(`Auftrag für ${d.a.kunde} verpasst: −2 Ruf`, 'schlecht');
    else if (art === 'aufgabe') { hinweis(`Aufgabe erledigt: +${eur(d.a.geld)}${d.a.booster ? ` und ${S.BOOSTER[d.a.booster].n}` : d.a.kapsel ? ' und eine Kapsel' : ''}`, 'gut', true); }
    else if (art === 'farbe') { const f = S.FARBEN[d.f].n; hinweis(d.wert >= .2 ? `Lieblingsfarbe gefunden: ${P(d.p)} in ${f} bringt 20 % mehr` : d.wert ? `${P(d.p)} in ${f} kommt gut an: 8 % mehr` : `${P(d.p)} in ${f} ändert nichts am Preis`, d.wert ? 'gut' : ''); if (d.wert) klang.gross(); if (d.wert >= .2) Welt.konfetti(); }
    else if (art === 'stern') { hinweis(`Stern für ${S.ORTE[d.o].n}: ${d.z.t}. Dazu gibt es eine Kapsel.`, 'gut'); klang.gross(); Welt.konfetti(); }
    else if (art === 'disponent') hinweis(`Disponent nimmt an: ${d.a.n}× ${P(d.a.p)}`, '', true);
    else if (art === 'messe') { hinweis('Maker-Messe! Nimm heute mehr ein als sonst und hol dir Kapseln.', 'gut'); klang.gross(); }
    else if (art === 'messeEnde') { const m = S.MESSE[d.i]; hinweis(m ? `Messe vorbei: ${m.n}, ${m.kapseln > 1 ? m.kapseln + ' Kapseln' : 'eine Kapsel'}` : 'Messe vorbei. Für Bronze hat es diesmal nicht gereicht.', m ? 'gut' : ''); if (m) { klang.gross(); Welt.konfetti(); } }
    else if (art === 'figur') {
      const f = S.FIGUREN[d.id]; klang.gross(); if (d.neu) Welt.konfetti();
      const rest = S.stand().kapseln;
      frage(f.n, `<span class="figur">${bild('f_' + d.id)}</span><b>${S.SELTEN[f.s].n}</b>, Reihe ${f.set}. ${d.neu ? 'Neu in deiner Sammlung: alle Preise dauerhaft +1 %.' : `Die hast du schon, dafür gibt es ${d.splitter} Splitter.`}${d.reihe ? ' Die Reihe ist komplett: alle Drucker +3 % Tempo.' : ''}`, [...(rest ? [[`Noch eine öffnen (${rest})`, () => S.oeffneKapsel()]] : []), ['Schließen']]);
    }
    else if (art === 'erfolg') { hinweis(`Erfolg „${d.e.n}“: alle Preise dauerhaft +1 %`, 'gut'); klang.gross(); }
    else if (art === 'meister') { hinweis(`${P(d.p)}: Meisterstufe ${d.st}, Preis +4 %`, 'gut', true); }
    else if (art === 'ausgebaut') { const o = S.platzPos(d.d.platz); Welt.konfetti(o.x, 1.6, o.z, 26); }
    else if (art === 'armGebaut') { const o = S.platzPos(d.g.platz); Welt.konfetti(o.x, 1.6, o.z, 26); if (!S.nachbarn(d.g).length) hinweis('Hier hat der Greifarm keinen Nachbarn. Versetz ihn neben einen Drucker.'); }
    else if (art === 'deko') { hinweis(`${S.DEKO[d.id].n} aufgestellt: ${S.DEKO[d.id].info}`, 'gut'); Welt.konfetti(); }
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
  const reihe = (t, l) => `<div class="reiter">${l.map(([id, n, z]) => `<button data-akt="reiter:${t}:${id}" aria-pressed="${reiter[t] === id}">${n}${z ? ` <em>${z}</em>` : ''}</button>`).join('')}</div>`;
  const STERN = '<svg class="stern" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1l2.7 6 6.3.7-4.7 4.4 1.3 6.4-5.6-3.200-5.6 3.200 1.3-6.4L1 7.700 7.300 7z"/></svg>';
  const stufen = (l, max) => `<div class="stufen" role="img" aria-label="Stufe ${l} von ${max}">${'<i class="an"></i>'.repeat(l)}${'<i></i>'.repeat(max - l)}</div>`;
  const serie = (s, a) => { const n = s.drucker.filter(d => d.art === a).length, i = S.serie(a), z = S.SERIE[i]; return n ? `<p>${n} im Einsatz${i ? `, Serienbonus +${i * 5}\u00a0%` : ''}${z ? `, nächster bei ${z}` : ''}</p>` : ''; };
  const druckzeit = d => S.PRODUKTE[d.produkt].zeit / S.tempo(d) / S.RUHE;
  const schritt3 = (k, v, um, ab) => `<div class="stell"><button class="k" data-akt="einz:${k}:${ab}" aria-label="weniger">−</button><b>${v}</b><button class="k" data-akt="einz:${k}:${um}" aria-label="mehr">+</button></div>`;
  // ---- Drucker: eine kurze Übersicht, jede Auswahl hat ihre eigene Seite
  const SEITEN = { produkt: 'Produkt', filament: 'Filament', farbe: 'Farbe', qualitaet: 'Qualität', preis: 'Preis und Vorrat', technik: 'Ausbau und Wartung' };
  let teilBild = null;
  const proz = x => Math.round(x * 100) + '\u00a0%';
  // Was eine Einstellung in einer echten Minute bringt, Material und Fehldrucke abgezogen
  const proMin = (d, anders) => { const x = { ...d, ...anders }; return 60 / druckzeit(x) * (S.stueckpreis(x.produkt, x.fil, x.profil, S.zusatz(x), S.farbeVon(x)) * (1 - S.fehler(x, x.fil, x.profil)) - S.kg(x) * S.kgPreis(S.stoff(x))); };
  const kippe = (akt, an, n, t, geht = true) => `<button class="kippe" role="switch" aria-checked="${an}" data-akt="${akt}" ${geht ? '' : 'disabled'}><span><b>${n}</b>${t}</span><i></i></button>`;
  const weiter = (seite, n, t, warn) => `<button class="weiter" data-akt="reiter:info:${seite}"><span><b>${n}</b><small class="${warn ? 'minus' : ''}">${t}</small></span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7 4l6 6-6 6"/></svg></button>`;
  const DRUCKERSEITE = {
    start(s, d) {
      const D = S.DRUCKER[d.art], P = S.PRODUKTE[d.produkt], Fi = S.FILAMENTE[d.fil], G = S.GRUND[d.grund] || S.GRUND.haftung, gleich = s.drucker.filter(x => x.art === d.art).length;
      const b = teilBild ? teilBild(d) : { src: bilder[d.produkt] || '', o: 15, u: 85, lage: 'none' }, fort = d.fehl || d.leer ? 0 : !d.laeuft && d.aus ? 1 : d.fort, farbe = S.farbeVon(d);
      const stand = d.fehl ? `<b>Fehldruck: ${G.n}</b>${G.tipp}` : d.leer ? `<b>${S.STOFF[S.stoff(d)].n} ist leer</b>Der Drucker wartet auf Nachschub.` : !d.laeuft && d.aus ? '<b>Ablage voll</b>Sammle die Teile ein, dann geht es weiter.' : `<b>${eur(S.stueckpreis(d.produkt, d.fil, d.profil, S.zusatz(d), farbe))} je Teil</b>${zahl(druckzeit(d), 1)} s Druckzeit<small>Pausiert, solange du hier bist</small>`;
      const knopfreihe = d.fehl ? '<button class="k h" data-akt="rette">Selbst reparieren</button><button class="k" data-akt="fix">Nur abräumen</button>' : d.leer ? '<button class="k h" data-tafel="material">Material kaufen</button>' : '';
      const einsammeln = d.aus && !d.fehl ? `<button class="k h" data-akt="sammle"><span data-live="aus">${d.aus}</span> ${d.aus > 1 ? 'Teile' : 'Teil'} einsammeln</button>` : '';
      const kachel = (seite, n, wert, zeichen) => `<button data-akt="reiter:info:${seite}">${zeichen}<span><small>${n}</small>${wert}</span></button>`;
      const vor = s.vorrat[d.produkt] || 0, rest = S.PROFILE[d.profil];
      return `<div class="buehne ${d.fehl ? 'kaputt' : ''}"><div class="werk" role="img" aria-label="${P.n}, ${Math.round(fort * 100)} % gedruckt"><div style="transform:${b.lage}"><img src="${b.src}" alt=""><img src="${b.src}" alt="" style="clip-path:inset(${(b.u - (b.u - b.o) * fort).toFixed(1)}% 0 0 0)"></div></div><p>${stand}</p></div>
        ${knopfreihe || einsammeln ? `<div class="aktion ${d.fehl ? 'zwei' : ''}">${knopfreihe}${einsammeln}</div>` : ''}${fuerWen(s, d)}
        <div class="rezept">${kachel('produkt', 'Produkt', P.n, bild(d.produkt))}${Fi ? kachel('filament', 'Filament', Fi.n, bild('s_' + d.fil)) : ''}${kachel('farbe', 'Farbe', d.bunt ? 'Bunt' : d.farbe ? S.FARBEN[d.farbe].n : 'Natur', `<i class="klecks ${d.bunt ? 'bunt' : ''}" style="${!d.bunt && farbe ? `background:${S.FARBEN[farbe].f}` : ''}"></i>`)}${kachel('qualitaet', 'Qualität', rest.n, `<i class="schichten s${d.profil}"></i>`)}${Fi ? '' : kachel('preis', 'Preis und Vorrat', S.PREISE[S.preisStufe(d.produkt)].n, '<i class="klecks geld">€</i>')}</div>
        ${!Fi ? '' : weiter('preis', 'Preis und Vorrat', `${['Günstiger', 'Normaler', 'Hoher'][S.preisStufe(d.produkt)]} Preis, ${vor ? `${zahl(S.vorratZiel(d.produkt))} auf Vorrat` : 'kein Vorrat'}`)}
        ${weiter('technik', 'Ausbau und Wartung', d.zust < .5 ? `Abgenutzt: Zustand ${proz(d.zust)}` : `Stufe ${d.st} von 5, Zustand ${proz(d.zust)}`, d.zust < .5)}
        ${gleich > 1 ? `<div class="aktion unten"><button class="k" data-akt="alle">Alle ${gleich} ${D.n} so einstellen</button><p class="leise">Produkt${Fi ? ', Filament' : ''} und Qualität. Die Farben bleiben.</p></div>` : ''}`;
    },
    produkt(s, d) {
      const D = S.DRUCKER[d.art], l = Object.entries(S.PRODUKTE).filter(([p, x]) => x.tech === D.tech && S.produktFrei(p)).map(([p, x]) => {
        const geht = S.kannProdukt(d, p) === true, m = !d.fil ? null : !x.nur || x.nur.includes(d.fil) ? d.fil : S.filamenteFuer(d, p)[0];
        return { p, x, geht, m, w: geht ? proMin(d, { produkt: p, fil: m, profil: m ? Math.min(d.profil, S.FILAMENTE[m].voll) : d.profil }) : -1 };
      }).sort((a, b) => b.geht - a.geht);
      return `<p class="leise">Was pro Minute übrig bleibt, Material und Fehldrucke schon abgezogen.</p><div class="wahl schlicht">${l.map(({ p, x, geht, m, w }) => {
        const best = s.auftraege.some(a => a.p === p) || s.vertraege.some(v => v.p === p && v.da < v.n), q = s.nachfrage[p];
        const marke = best ? '<em class="gut">Bestellt</em>' : s.trend && s.trend.p === p ? '<em class="gut">Im Trend</em>' : geht && q < .75 ? `<em>Nachfrage ${proz(q)}</em>` : '';
        return `<button data-akt="produkt:${p}" aria-pressed="${d.produkt === p}" class="${geht ? '' : 'zu-kalt'}">${marke}${bild(p)}<b>${x.n}</b>${geht ? `<small><span data-live="p${p}">${eur(w)}</span> pro Minute</small>${m !== d.fil ? `<small>wechselt zu ${S.FILAMENTE[m].n}</small>` : ''}` : `<small>Braucht ${x.nur ? x.nur.slice(0, 2).map(m => S.FILAMENTE[m].n).join(' oder ') : 'einen anderen Drucker'}</small>`}</button>`; }).join('')}</div>`;
    },
    filament(s, d) {
      const P = S.PRODUKTE[d.produkt], l = Object.entries(S.FILAMENTE).filter(([m]) => S.filamentFrei(m)).map(([m, f]) => ({ m, f, k: S.kannFilament(d, m), passt: !P.nur || P.nur.includes(m) })).sort((a, b) => (b.k === true && b.passt) - (a.k === true && a.passt));
      return fuerWen(s, d) + `<div class="auswahl">${l.map(({ m, f, k, passt }) => {
        const geht = k === true && passt, pr = Math.min(d.profil, f.voll), fe = geht ? S.fehler(d, m, pr) : 0;
        return `<button data-akt="filament:${m}" aria-pressed="${d.fil === m}" ${geht ? '' : 'disabled'}>${bild('s_' + m)}<span><b>${f.n}</b><small>${k !== true ? k : !passt ? `Nicht geeignet für ${P.n}.` : f.plus}</small>${geht && P.passt === m ? '<small class="plus">Für dieses Produkt besonders gefragt</small>' : ''}${fe >= .08 ? `<small class="minus">${proz(fe)} Fehldrucke</small>` : ''}</span>${geht ? `<span class="wert2"><b data-live="fp${m}">${eur(proMin(d, { fil: m, profil: pr }))}</b><small>pro Minute</small></span>` : ''}</button>`;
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
      return `<div class="zeile text"><div><h4>Ausbau, Stufe ${d.st} von 5</h4><p>${d.st < 5 ? 'Nächste Stufe: 15 % schneller, weniger Fehldrucke' : 'Voll ausgebaut'}</p>${stufen(d.st, 5)}</div>${d.st < 5 ? knopf('ausbau', eur(S.stufenPreis(d)), s.geld >= S.stufenPreis(d), 'aria-label="Drucker ausbauen"') : ''}</div>
        ${rest.length > 1 ? `<div class="aktion"><button class="k" data-akt="ausbaualle">Alle ${rest.length} ausbauen, ${eur(rest.reduce((a, x) => a + S.stufenPreis(x), 0))}</button></div>` : ''}
        <div class="zeile text"><div><h4>Zustand <span data-live="zu">${Math.round(d.zust * 100)} %</span></h4><p class="${d.zust < .5 ? 'minus' : ''}">${d.zust < .5 ? 'Abgenutzt, macht mehr Fehldrucke.' : 'Alles in Ordnung.'} Techniker warten ab 40 % von selbst.</p></div>${knopf('warte', `Wartung<br><span data-live="wp">${eur(S.wartungPreis(d))}</span>`, d.zust <= .97 && s.geld >= S.wartungPreis(d))}${bahn('zb', d.zust * 100)}</div>
        ${Fi ? '<h3>Nachrüsten</h3>' + Object.entries(S.UMBAU).map(([u, x]) => {
          const da = S.umbauDa(d, u); if (da === null) return '';
          const p = S.umbauPreis(d, u), offen = s.drucker.filter(z => z.art === d.art && S.umbauDa(z, u) === false).length, geht = u !== 'heizung' || S.bauraum(d) > 0;
          return `<div class="zeile text"><div><h4>${x.n}</h4><p>${x.info}</p></div>${da ? '<b class="plus">Eingebaut</b>' : `<div class="knoepfe" style="flex-direction:column">${knopf('umbau:' + u, geht ? eur(p) : 'Erst Gehäuse', geht && s.geld >= p, `aria-label="${x.n} einbauen"`)}${offen > 1 && geht ? `<button class="k" data-akt="umbaualle:${u}">Alle ${offen}<br>${eur(p * offen)}</button>` : ''}</div>`}</div>`;
        }).join('') : ''}
        <div class="aktion unten zwei"><button class="k" data-akt="umstellen">Umstellen</button><button class="k" data-akt="weg">Verkaufen, ${eur(S.erstattung(d))}</button></div>`;
    },
  };
  const endlosTafel = s => {
    const a = s.auftraege.find(a => a.endlos);
    return `<p class="leise">Ab der Fabrik bestellt der Weltmarkt bei dir. Nach jeder Stufe wird der nächste Auftrag größer und die Zeit knapper, das hört nie auf. Wer scheitert, versucht dieselbe Stufe noch einmal.</p>
      <div class="zeile text"><div><h4>Stufe ${s.endlos}</h4><p>Jede Stufe bringt eine Kapsel, jede fünfte ein Patent.</p><p>Bestwert: <b>Stufe ${s.leben.endlos}</b></p></div>${a ? `<b><span data-live="ez">${a.da}</span>/${a.n}<br>${zeit(a.rest).length ? `<span data-live="er">${zeit(a.rest)}</span>` : ''}</b>` : knopf('endlos', s.ort < 3 ? 'Ab der Fabrik' : 'Auftrag starten', s.ort >= 3)}${a ? bahn('eb', a.da / a.n * 100) : ''}</div>
      ${a ? `<div class="zeile">${bild(a.p)}<div><h4>${a.n}× ${S.PRODUKTE[a.p].n}</h4><p><b>${eur(a.lohn)}</b> und <b>${a.ruf} Ruf</b></p><p>Stell passende Drucker auf ${S.PRODUKTE[a.p].n} um.</p></div><span></span></div>` : ''}`;
  };
  const gesicht = n => `<i class="kopf" style="--f:${['#ff5a1f', '#2f9c95', '#8a4fd0', '#2f6fd6', '#3f9d57', '#d93a3a', '#b98a4a'][[...n].reduce((a, c) => a + c.charCodeAt(0), 0) % 7]}" aria-hidden="true">${n.replace(/^(Frau|Herr|Dr\.|Direktor) /, '')[0]}</i>`;
  const abgeben = id => S.gemuetlich() ? `<p><button class="still" data-akt="gibab:${id}">Doch lieber abgeben</button></p>` : '';
  // Lager für fertige Teile
  const vorratWahl = (s, p) => `<div class="wahl vorrat" role="group" aria-label="Vorrat ${S.PRODUKTE[p].n}">${S.VORRAT.map((v, i) => `<button data-akt="vorrat:${p}:${i}" aria-pressed="${(s.vorrat[p] || 0) === i}">${i ? zahl(S.vorratZiel(p, i)) : 'Keiner'}</button>`).join('')}</div>`;
  const tupf = f => `<i class="tupf" style="background:${S.FARBEN[f].f}"></i>${S.FARBEN[f].n}`;
  // Sagt, was am Drucker noch fehlt. Beim Wunschauftrag nur welche Einstellung, nicht die Lösung.
  const MANGEL = {
    filament: (d, a) => a.wunsch ? 'ein anderes Filament' : `${S.FILAMENTE[a.m].n} statt ${S.FILAMENTE[d.fil].n}`,
    profil: () => 'ein anderes Druckprofil', farbe: (d, a) => `die Farbe ${S.FARBEN[a.f].n}`, bunt: () => 'den Mehrfarbdruck aus',
  };
  const mangel = (d, a) => S.fehltFuer(d, a).map(x => MANGEL[x](d, a)).join(' und ');
  const passend = a => {
    const n = S.druckenFuer(a); if (n) return `<p class="plus">${n > 1 ? `${n} Drucker drucken` : 'Ein Drucker druckt'} passend</p>`;
    const d = S.stand().drucker.filter(d => d.produkt === a.p).sort((x, y) => S.fehltFuer(x, a).length - S.fehltFuer(y, a).length)[0];
    return d ? `<p class="fehlt">${S.PRODUKTE[a.p].n} wird gedruckt, zählt aber nicht. Der Drucker braucht noch ${mangel(d, a)}.</p>` : '<p>Noch druckt kein Drucker dieses Produkt.</p>';
  };
  // Am Drucker: wohin gehen seine Teile?
  const fuerWen = (s, d) => {
    const z = a => `${S.STAMM[a.kunde] ? S.STAMM[a.kunde].wer : esc(a.kunde)}`;
    const l = [...s.auftraege.filter(a => a.p === d.produkt).map(a => S.fehltFuer(d, a).length ? `<p class="fehlt">Zählt nicht für ${z(a)}: braucht noch ${mangel(d, a)}.</p>` : `<p class="plus">Zählt für ${z(a)}: <span data-live="fw${a.id}">${a.da}</span> von ${a.n} geliefert</p>`),
      ...s.angebote.filter(a => a.p === d.produkt && !S.fehltFuer(d, a).length).map(a => `<p class="fehlt">${z(a)} sucht genau das. Nimm das Angebot unter Aufträge an, dann wird geliefert.</p>`)];
    return l.length ? `<div class="block fuerwen">${l.join('')}</div>` : '';
  };
  const imLager = (a, n) => { const da = S.lagerFuer(a); return da ? `<p class="plus">${da >= n ? 'Alles schon im Lager' : `${zahl(da)} davon im Lager`}</p>` : ''; };
  const teileTafel = s => {
    const da = S.fertigVon(), max = S.fertigMax(), druckt = p => s.drucker.some(d => d.produkt === p);
    const liste = Object.keys(S.PRODUKTE).filter(p => S.fertigVon(p) || s.vorrat[p] || druckt(p)).sort((a, b) => S.fertigVon(b) - S.fertigVon(a));
    return `<p class="leise">Hier liegen Drucke, die du noch nicht verkaufst. Stell je Produkt einen Vorrat ein. Neue Aufträge und Verträge holen sich passende Teile sofort von hier, alles über dem Vorrat wird verkauft.</p>
      <div class="zeile text"><div><h4><span data-live="fm">${zahl(da)}</span> von ${zahl(max)} Plätzen belegt</h4><p>${s.regal < S.REGALSTUFEN ? `Ausbau auf ${zahl(Math.round(max / (1 + .5 * s.regal) * (1.5 + .5 * s.regal)))} Plätze` : 'Voll ausgebaut'}</p></div>${s.regal < S.REGALSTUFEN ? knopf('regal', `Ausbauen<br>${eur(S.regalPreis())}`, s.geld >= S.regalPreis()) : ''}${bahn('fb', da / max * 100)}</div>` +
      liste.map(p => { const n = S.fertigVon(p), teil = Math.ceil(n / 2); return `<div class="zeile teil">${bild(p)}<div><h4>${S.PRODUKTE[p].n}</h4><p><b data-live="ft${p}">${zahl(n)}</b> im Lager${druckt(p) ? '' : ', wird gerade nicht gedruckt'}</p><p>Nachfrage <span data-live="fn${p}">${Math.round(s.nachfrage[p] * 100)} %</span>${s.trend && s.trend.p === p ? ', <b class="plus">liegt im Trend</b>' : ''}</p></div><span></span>
        <div class="wahlzeile"><p>Vorrat</p>${vorratWahl(s, p)}</div>${n ? `<div class="knoepfe">${n > 1 ? `<button class="k" data-akt="ausverkauf:${p}:halb">Hälfte verkaufen<br><span data-live="fh${p}">${eur(S.lagerErloes(p, teil))}</span></button>` : ''}<button class="k" data-akt="ausverkauf:${p}:alle">Alle verkaufen<br><span data-live="fa${p}">${eur(S.lagerErloes(p, n))}</span></button></div>` : ''}</div>`; }).join('');
  };
  const vertragsTafel = s => `<p class="leise">Firmen wollen jeden Tag eine feste Menge. Schaffst du sie, gibt es Tageslohn und am Ende einen Bonus. ${S.gemuetlich() ? 'Schaffst du sie mal nicht, gibt es einen Teil des Lohns und der Vertrag läuft einfach einen Tag länger.' : 'Verfehlst du sie zweimal, ist der Vertrag weg.'}</p>` + (s.ort < 2 ? '<p class="leise">Firmen melden sich, sobald du in der Halle arbeitest.</p>' : `<h3>${s.vertraege.length} von ${S.vertragMax()} Verträgen</h3>` + (s.vertraege.map(v => `<div class="zeile">${bild(v.p)}<div><h4>${v.firma}</h4><p>${zahl(v.n)}× ${S.PRODUKTE[v.p].n} am Tag, noch ${v.rest} ${v.rest > 1 ? 'Tage' : 'Tag'}</p><p><b>${eur(v.lohn)}</b> am Tag${v.patzer ? ', <span class="minus">einmal verfehlt</span>' : ''}</p>${abgeben(v.id)}</div><b data-live="vz${v.id}">${zahl(v.da)}/${zahl(v.n)}</b>${bahn('vb' + v.id, v.da / v.n * 100)}</div>`).join('') || '<p class="leise">Noch keiner.</p>') + '<h3>Angebote</h3>' + (s.vertragAngebote.map(v => `<div class="zeile">${bild(v.p)}<div><h4>${v.firma}</h4><p>${zahl(v.n)}× ${S.PRODUKTE[v.p].n} am Tag, ${v.tage} Tage lang</p><p><b>${eur(v.lohn)}</b> am Tag, am Ende <b>${eur(v.lohn * v.tage * .3)}</b> und <b>${v.ruf} Ruf</b></p></div>${knopf('vertrag:' + v.id, 'Zusagen', s.vertraege.length < S.vertragMax())}</div>`).join('') || '<p class="leise">Gerade kein Angebot. Bald meldet sich eine Firma.</p>'));
  const stammTafel = s => '<h3>Stammkunden</h3><p class="leise">Wer oft gut bedient wird, zahlt mehr.' + (S.gemuetlich() ? '' : ' Geplatzte Aufträge kosten Treue.') + '</p>' + Object.entries(S.STAMM).map(([k, c]) => { const t = S.treue(k), n = s.stamm[k] || 0, z = S.TREUE[t]; return `<div class="zeile">${gesicht(c.wer)}<div><h4>${c.wer}, ${k}</h4><p>„${c.satz}“</p><p>Mag ${c.mag.filter(S.produktFrei).map(p => S.PRODUKTE[p].n).join(', ') || 'Dinge, die du noch nicht druckst'}</p>${stufen(t, 5)}</div><b>${t ? `+${t * 5} %` : ''}${z ? `<small class="leise">${n}/${z}</small>` : ''}</b></div>`; }).join('');
  const marktTafel = s => {
    const ich = S.anteil(), summe = s.ich + s.rivalen.reduce((a, r) => a + r.kraft, 0) || 1, pz = x => Math.round(x * 100);
    return `<p class="leise">So teilen sich die Umsätze im 3D-Druck gerade auf. Ab 50 % bist du Marktführer und verkaufst alles 5 % teurer.</p><div class="block"><div class="anteile" role="img" aria-label="Dein Marktanteil: ${pz(ich)} Prozent"><i style="width:${(ich * 100).toFixed(1)}%;background:#ff6a2b"></i>${s.rivalen.map(r => `<i style="width:${(r.kraft / summe * 100).toFixed(1)}%;background:${S.RIVALEN[r.i].farbe}"></i>`).join('')}</div></div>
      <div class="zeile"><i class="punkt" style="background:#ff6a2b"></i><div><h4>Dein Imperium</h4><p>${ich >= .5 ? 'Marktführer: alle Preise +5 %' : 'Noch nicht Marktführer'}${s.gekauft ? `, Übernahmen: +${s.gekauft * 3} %` : ''}</p></div><b data-live="ma">${pz(ich)} %</b></div>` +
      s.rivalen.map(r => `<div class="zeile"><i class="punkt" style="background:${S.RIVALEN[r.i].farbe}"></i><div><h4>${S.rivalName(r)}</h4><p><span data-live="mr${r.i}">${pz(r.kraft / summe)} %</span> Anteil</p></div>${s.ort < 3 ? '<span class="leise">Übernahme ab der Fabrik</span>' : knopf('uebernahme:' + r.i, `Übernehmen<br><span data-live="mp${r.i}">${eur(S.rivalPreis(r))}</span>`, s.geld >= S.rivalPreis(r))}</div>`).join('') + '<p class="leise">Jede Übernahme erhöht alle Preise um 3 %, bis du neu gründest. Der Markt bleibt nicht leer: Nach einer Weile tritt ein Nachfolger an.</p>';
  };
  const wochenTafel = s => `<p class="leise">Drei Ziele bis Sonntagnacht. Jedes bringt zwei Kapseln, alle zusammen noch drei und ein Patent. Montag kommen neue.</p>` + (s.woche ? s.woche.ziele.map((z, i) => { const w = Math.min(z.n, s.leben[z.art] - z.ab); return `<div class="zeile text"><div><h4>${S.WOCHE[z.art].replace('{n} €', eur(z.n)).replace('{n}', zahl(z.n))}</h4></div>${z.ok ? '<b class="plus">Geschafft</b>' : `<b data-live="wz${i}">${kurz(Math.max(0, Math.floor(w)))}/${kurz(z.n)}</b>`}${z.ok ? '' : bahn('wb' + i, Math.max(0, w / z.n * 100))}</div>`; }).join('') : '');
  const lookTafel = s => '<h3>Wände und Boden</h3><p class="leise">Kostet nichts und bleibt auch nach einem Umzug.</p>' + Object.entries(S.LOOK).map(([k, l]) => `<div class="look"><b>${l.n}</b><div role="group" aria-label="${l.n}">${[['', ['Standard', '']], ...Object.entries(l.f)].map(([f, [n, c]]) => `<button data-akt="look:${k}:${f}" aria-pressed="${(s.look[k] || '') === f}"><i class="${f || 'ohne'}" style="${c ? '--f:' + c : ''}"></i>${n}</button>`).join('')}</div></div>`).join('');
  const STEUERUNG = `<p class="leise">${finger ? 'Ein Finger verschiebt. Zwei Finger zoomen und drehen. Halte einen Drucker gedrückt und streiche über die anderen, um alle Teile einzusammeln.</p><p class="leise" hidden>' : ''}Ziehen verschiebt, Mausrad oder zwei Finger zoomen, rechte Maustaste dreht. Gedrückt halten und über Drucker streichen sammelt alles ein. Tasten: Pfeile wählen Drucker, Eingabe sammelt ein, Leertaste pausiert, 1 bis 3 ändern das Tempo, F fängt die Drohne, U stellt um, Escape öffnet das Hauptmenü, Q und E drehen, Plus und Minus zoomen.</p>`;
  const INHALT = {
    laden(s) {
      const kopf = reihe('laden', [['drucker', 'Drucker'], ['deko', 'Einrichtung'], ['booster', 'Booster', Object.values(s.booster).reduce((a, b) => a + b, 0)], ['sammlung', 'Sammlung', s.kapseln]]);
      if (reiter.laden === 'deko') return kopf + `<div class="block"><button class="k" data-akt="umstellen">Einrichtung umstellen</button></div>` + lookTafel(s) + `<h3>Einrichtung</h3><p class="leise">Jedes Stück wirkt dauerhaft und zieht immer mit um.</p>` + Object.entries(S.DEKO).map(([id, d]) =>
        `<div class="zeile">${bild(id)}<div><h4>${d.n}</h4><p>${d.info}</p></div>${s.deko[id] ? '<b class="plus">Aufgestellt</b>' : knopf('deko:' + id, eur(d.preis), s.geld >= d.preis, `aria-label="${d.n} kaufen für ${eur(d.preis)}"`)}</div>`).join('');
      if (reiter.laden === 'booster') {
        return kopf + `<p class="leise">Booster bekommst du auch aus Aufgaben, Drohnen und Tagesgeschenken. Mehrere gleiche verlängern die Zeit.</p>` + Object.entries(S.BOOSTER).map(([id, b]) =>
          `<div class="zeile">${bild('b_' + id)}<div><h4>${b.n}</h4><p>${b.info}</p><p><b>${s.booster[id]} auf Lager</b>, ${b.dauer} s</p></div><div class="knoepfe" style="flex-direction:column">${knopf('zuende:' + id, 'Einsetzen', s.booster[id] > 0)}<button class="k" data-akt="booster:${id}">Kaufen<br><span data-live="q">${eur(S.boosterPreis())}</span></button></div></div>`).join('');
      }
      if (reiter.laden === 'sammlung') {
        const z = Object.keys(s.figuren).length;
        return kopf + `<p class="leise">In jeder Kapsel steckt eine Figur. Jede neue erhöht alle Preise dauerhaft um 1 %, jede volle Reihe macht alle Drucker 3 % schneller. Sie stehen auf der linken Wand deiner Werkstatt.</p>
          <div class="zeile">${bild('kapsel')}<div><h4>${s.kapseln} ${s.kapseln === 1 ? 'Kapsel' : 'Kapseln'}</h4><p>${S.SELTEN.map(x => `${x.n} ${Math.round(x.chance * 100)} %`).join(', ')}</p></div><div class="knoepfe" style="flex-direction:column">${knopf('kapsel', 'Öffnen', s.kapseln > 0)}<button class="k" data-akt="kapselkauf">Kaufen<br><span data-live="qk">${eur(S.kapselPreis())}</span></button></div></div>
          <h3>${z} von ${Object.keys(S.FIGUREN).length} Figuren, ${s.splitter} Splitter</h3><p class="leise">Doppelte werden zu Splittern. Damit baust du fehlende Figuren gezielt.</p>` + [...new Set(Object.values(S.FIGUREN).map(f => f.set))].map(r => `<h3>${r}</h3><div class="album">${Object.entries(S.FIGUREN).filter(([, f]) => f.set === r).map(([id, f]) => { const da = s.figuren[id], k = S.SELTEN[f.s].kosten; return `<div class="${da ? '' : 'fehlt'}">${bild('f_' + id)}<b>${f.n}</b><small>${S.SELTEN[f.s].n}${da > 1 ? `, ${da}×` : ''}</small>${da ? '' : `<button class="k ${s.splitter >= k ? 'h' : ''}" data-akt="figur:${id}" aria-label="${f.n} für ${k} Splitter bauen">${k} Splitter</button>`}</div>`; }).join('')}</div>`).join('');
      }
      const armFrei = S.stufe('greif'), arm = `<div class="zeile ${armFrei ? '' : 'gesperrt'}">${bild('greifarm')}<div><h4>Greifarm mit Förderband</h4><p>${armFrei ? S.ARM.info : `Erst „Greifarm“ erforschen, ab ${S.FORSCHUNG.find(x => x.id === 'greif').ruf} Ruf.`}</p><p>Braucht einen Stellplatz. Nachbardrucker werden <b>${Math.round(S.ARM.nachbar * 100)} % schneller</b>.</p></div>${armFrei ? knopf('armkauf', eur(S.armPreis()), s.geld >= S.armPreis() && S.belegt().size < S.plaetze(), `aria-label="Greifarm kaufen für ${eur(S.armPreis())}"`) : `<button class="k" data-tafel="forschung">Forschung</button>`}</div>`;
      const frei = S.plaetze() - S.belegt().size, folge = Object.entries(S.DRUCKER).sort((a, b) => a[1].preis - b[1].preis);
      return kopf + `<p class="leise">${frei ? `${frei} von ${S.plaetze()} Stellplätzen frei.` : 'Alle Stellplätze sind belegt. Bau Drucker aus, oder zieh unter „Betrieb“ um.'}</p>` + folge.map(([a, d], i) => {
        const f = S.druckerFrei(a), fo = S.FORSCHUNG.find(x => x.drucker === a);
        return (i === 2 ? arm : '') + `<div class="zeile ${f ? '' : 'gesperrt'}">${bild(a)}<div><h4>${d.n}</h4><p>${f ? d.info : `Erst „${fo.n}“ erforschen, ab ${fo.ruf} Ruf.`}</p><p><b>${zahl(d.tempo, 1)}× Tempo</b>, ${d.tech === 'pla' ? `${d.mms} mm/s` : S.TECH[d.tech].n}</p>${d.tech === 'pla' ? `<p>Bauraum: <b>${S.BAURAUM[d.raum]}</b>${d.max > d.raum ? ', nachrüstbar' : ''}</p>` : ''}${serie(s, a)}</div>${f ? knopf('drucker:' + a, eur(d.preis), s.geld >= d.preis && frei, `aria-label="${d.n} kaufen für ${eur(d.preis)}"`) : `<button class="k" data-tafel="forschung">Forschung</button>`}</div>`;
      }).join('');
    },
    auftraege(s) {
      const kopf = reihe('auftraege', [['kunden', 'Kunden', s.angebote.length], ...(s.ort > 1 ? [['vertraege', 'Verträge', s.vertragAngebote.length]] : []), ...(s.ort > 2 ? [['endlos', 'Endlos']] : []), ['woche', 'Woche'], ['aufgaben', 'Aufgaben']]);
      if (reiter.auftraege === 'vertraege') return kopf + vertragsTafel(s);
      if (reiter.auftraege === 'endlos') return kopf + endlosTafel(s);
      if (reiter.auftraege === 'woche') return kopf + wochenTafel(s);
      if (reiter.auftraege === 'aufgaben') return kopf + `<p class="leise">Drei Aufgaben laufen immer gleichzeitig. Die Belohnung kommt von selbst, danach folgt eine neue.</p>` + (s.aufgaben.map(a =>
        `<div class="zeile text"><div><h4>${AUFGABE[a.art](a)}</h4><p><b>${eur(a.geld)}</b> und <b>${a.ruf} Ruf</b>${a.booster ? `, dazu <b>${S.BOOSTER[a.booster].n}</b>` : a.kapsel ? ', dazu <b>eine Kapsel</b>' : ''}</p></div><b data-live="z${a.id}">${zahl(Math.min(a.da, a.n))}/${zahl(a.n)}</b>${bahn('w' + a.id, Math.min(100, a.da / a.n * 100))}</div>`).join('') || '<p class="leise">Verkaufe zuerst 5 Teile, dann geht es hier los.</p>');
      const z = (a, neu) => `<div class="zeile">${bild(a.p)}<div><h4>${a.n}× ${S.PRODUKTE[a.p].n}${a.m ? ` aus ${S.FILAMENTE[a.m].n}` : ''}${a.f ? ` in ${tupf(a.f)}` : ''}</h4><p>${a.wunsch ? '<b class="gross">Wunschauftrag</b> ' : a.gross ? '<b class="gross">Großauftrag</b> ' : a.endlos ? `<b class="gross">Endlos, Stufe ${a.endlos}</b> ` : ''}${S.STAMM[a.kunde] ? `${S.STAMM[a.kunde].wer}, ` : ''}${esc(a.kunde)}${S.treue(a.kunde) ? `, Treue ${S.treue(a.kunde)}` : ''}</p><p><b>${eur(a.lohn)}</b> und <b>${a.ruf} Ruf</b>${a.wunsch ? ', dazu <b>eine Kapsel</b>' : ''}</p>${a.wunsch ? `<p>„${S.WUENSCHE[a.wunsch.i].t}“</p><p>${S.WUENSCHE[a.wunsch.i].tipp}</p>` : ''}<p>${neu ? S.gemuetlich() || a.wunsch ? 'Ohne Frist, das Angebot wartet auf dich' : `${zeit(a.frist)} Zeit, Angebot gilt noch <span data-live="b${a.id}">${zeit(a.bis)}</span>` : `<span data-live="d${a.id}">${a.da}</span> von ${a.n} geliefert${a.wunsch || S.gemuetlich() && !a.endlos ? '' : `, noch <span data-live="r${a.id}">${zeit(a.rest)}</span>`}`}</p>${neu ? imLager(a, a.n) : passend(a) + abgeben(a.id)}</div>${neu ? `<div class="knoepfe" style="flex-direction:column">${knopf('nimm:' + a.id, 'Annehmen', a.wunsch ? !s.auftraege.some(a => a.wunsch) : S.normale().length < 3)}<button class="k" data-akt="ab:${a.id}">Ablehnen</button></div>` : '<span></span>'}</div>`;
      return kopf + `<p class="leise">Passende Teile gehen automatisch zuerst an deine Kunden, auch aus dem Lager. Bei Wunschaufträgen suchst du selbst aus, was zur Beschreibung passt.</p>
        ${s.auftraege.length ? '<h3>Angenommen</h3>' + s.auftraege.map(a => z(a)).join('') : ''}<h3>Angebote</h3>${s.angebote.map(a => z(a, true)).join('') || '<p class="leise">Gerade fragt niemand an. Bald meldet sich jemand.</p>'}${stammTafel(s)}`;
    },
    forschung(s) {
      const z = f => {
        const l = S.stufe(f.id), max = f.max || 1, fertig = l >= max, p = S.forschPreis(f), ruf = s.ruf >= (f.ruf || 0);
        return `<div class="zeile ${f.max ? 'text' : ''}">${f.max ? '' : bild(f.bild || f.drucker || (f.filament ? 's_' + f.filament : f.produkt))}<div><h4>${f.n}</h4><p>${f.info}</p>${f.max > 1 ? stufen(l, max) : ''}</div>${fertig ? '<b class="plus">Fertig</b>' : knopf('forsche:' + f.id, ruf ? eur(p) : `ab ${f.ruf} Ruf`, ruf && s.geld >= p, `aria-label="${f.n} erforschen"`)}</div>`;
      };
      const neu = S.FORSCHUNG.filter(f => !f.max).sort((a, b) => a.ruf - b.ruf || a.preis - b.preis), offen = neu.filter(f => !S.stufe(f.id)), fertig = neu.length - offen.length;
      return `<h3>Neue Drucker und Produkte</h3>${offen.slice(0, 4).map(z).join('')}${offen.length > 4 ? `<p class="leise">${offen.length - 4} weitere folgen danach.</p>` : ''}${fertig ? `<p class="leise">${offen.length ? fertig + ' bereits erforscht.' : 'Alles erforscht.'}</p>` : ''}<h3>Verbesserungen</h3>${S.FORSCHUNG.filter(f => f.max).map(z).join('')}`;
    },
    material(s) {
      const max = S.lagerMax(), kopf = reihe('material', [['teile', 'Fertige Teile'], ['lager', 'Material'], ['kunde', 'Filamentkunde']]);
      if (reiter.material === 'teile') return kopf + teileTafel(s);
      if (reiter.material === 'kunde') return kopf + `<p class="leise">Jedes Filament hat Stärken und Ansprüche. Der Preisfaktor gilt für jedes Teil daraus. Temperaturen sind übliche Richtwerte.</p>` + Object.entries(S.FILAMENTE).map(([m, f]) => {
        const frei = S.filamentFrei(m), fo = S.FORSCHUNG.find(x => x.filament === m);
        return `<div class="zeile stoff ${frei ? '' : 'gesperrt'}">${bild('s_' + m)}<div><h4>${f.n}</h4><p>${f.info}</p></div><b>${zahl(f.wert, 2)}×</b><dl><dt>Stark</dt><dd>${f.plus}</dd><dt>Schwach</dt><dd>${f.minus}</dd><dt>Bauraum</dt><dd>${S.BAURAUM[f.raum]}</dd><dt>Düse und Bett</dt><dd>${f.duese} °C, ${f.bett} °C</dd><dt>Tempo</dt><dd>${Math.round(f.tempo * 100)} %, höchstens „${S.PROFILE[f.voll].n}“</dd>${f.hart ? '<dt>Außerdem</dt><dd>gehärtete Düse</dd>' : ''}${f.feucht >= .05 ? `<dt>Feuchtigkeit</dt><dd>${f.feucht > .1 ? 'sehr empfindlich' : 'empfindlich'}, Trockner hilft</dd>` : ''}${frei ? '' : `<dt>Freischalten</dt><dd>Forschung ab ${fo.ruf} Ruf</dd>`}</dl></div>`;
      }).join('');
      const da = ([m]) => s.lager[m] > 0 || s.drucker.some(d => S.stoff(d) === m) || (S.FILAMENTE[m] && S.filamentFrei(m));
      return kopf + `<p class="leise">Das Lager fasst ${zahl(max)} kg je Material. Die Preise schwanken jeden Tag.${s.f.auto ? ' Dein Abo bestellt automatisch nach, was deine Drucker brauchen.' : ''}</p>` + Object.entries(S.STOFF).filter(da).map(([m, t]) => {
        const k = s.kurs[m], mengen = [Math.max(1, max / 10), max / 2], n = s.drucker.filter(d => S.stoff(d) === m).length;
        return `<div class="zeile text"><div><h4>${t.n}</h4><p><b data-live="k${m}">${zahl(s.lager[m], 1)} kg</b>, <span class="${k > 1.08 ? 'minus' : k < .92 ? 'plus' : ''}">${eur(S.kgPreis(m))} je kg${k > 1.08 ? ', teuer' : k < .92 ? ', günstig' : ''}</span></p><p>${n ? `In ${n} ${n > 1 ? 'Druckern' : 'Drucker'}` : 'Gerade nicht eingelegt'}</p></div><div class="knoepfe">${mengen.map(kg => knopf(`stoff:${m}:${kg}`, `${zahl(kg)} kg<br>${eur(kg * S.kgPreis(m))}`, s.geld >= kg * S.kgPreis(m) && s.lager[m] < max - .5)).join('')}</div>${bahn('m' + m, s.lager[m] / max * 100, m === 'pulver' ? '#56657a' : t.farbe)}</div>`;
      }).join('');
    },
    team(s) {
      const leute = s.team.map(w => { const st = S.teamStufe(w), z = S.STUFEN[st], v = st ? S.STUFEN[st - 1] : 0, wahl = S.punkte(w) > 0; return `<div class="zeile">${gesicht(w.name)}<div><h4>${w.name}, ${S.TEAM[w.art].n}</h4><p>Stufe ${st}${st ? `, ${st * 8} % schneller` : ''}</p><p>${w.tal.map(t => `<b>${S.TALENTE[t].n}</b>: ${S.TALENTE[t].info}`).join('<br>')}</p>${z ? bahn('tb' + w.id, (w.ep - v) / (z - v) * 100) : ''}</div><button class="k" data-akt="raus:${w.id}" aria-label="${w.name} entlassen">Entlassen</button>${wahl ? `<div class="wahl talent">${S.talenteFuer(w).slice(0, 4).map(t => `<button data-akt="talent:${w.id}:${t}">${S.TALENTE[t].n}<small>${S.TALENTE[t].info}</small></button>`).join('')}</div>` : ''}</div>`; }).join('');
      return `<p class="leise">${s.team.length} von ${S.ORTE[s.ort].team} Arbeitsplätzen besetzt. Löhne werden täglich gezahlt.</p>` + Object.entries(S.TEAM).map(([a, t]) => {
        const n = s.team.filter(w => w.art === a).length, p = S.teamPreis(a);
        return `<div class="zeile">${bild(a)}<div><h4>${n} ${t.n}</h4><p>${t.info}</p><p><b>${eur(S.lohn(a))}</b> Lohn am Tag</p></div><div class="knoepfe" style="flex-direction:column">${knopf('einstellen:' + a, 'Einstellen<br>' + eur(p), s.geld >= p && s.team.length < S.ORTE[s.ort].team && !(t.max && n >= t.max))}</div></div>`;
      }).join('') + (leute ? `<h3>Deine Leute</h3><p class="leise">Arbeit bringt Erfahrung. Auf Stufe 2 und 4 wählst du ein weiteres Talent.</p>${leute}` : '');
    },
    betrieb(s) {
      const gewinn = S.patentGewinn(), fertig = Object.keys(s.erfolge).length;
      const kopf = reihe('betrieb', [['lage', 'Überblick'], ['markt', 'Markt'], ['erfolge', 'Erfolge'], ['patente', 'Patente', s.patente]]);
      if (reiter.betrieb === 'markt') return kopf + marktTafel(s);
      if (reiter.betrieb === 'erfolge') return kopf + `<p class="leise">${fertig} von ${S.ERFOLGE.length} geschafft. Jeder Erfolg erhöht alle Preise dauerhaft um 1 %.</p>` + [...S.ERFOLGE].sort((a, b) => !!s.erfolge[a.id] - !!s.erfolge[b.id]).map(e => {
        const w = Math.min(e.max, e.wert(s)), da = s.erfolge[e.id];
        return `<div class="zeile text"><div><h4>${e.n}</h4><p>${e.info}</p></div><b class="${da ? 'plus' : ''}">${da ? 'Geschafft' : `<span data-live="e${e.id}">${kurz(Math.floor(w))}/${kurz(e.max)}</span>`}</b>${da ? '' : bahn('x' + e.id, w / e.max * 100)}</div>`;
      }).join('');
      if (reiter.betrieb === 'patente') return kopf + `<p>Mit einer Neugründung fängst du wieder in der Garage an und bekommst Patente mit dauerhaften Vorteilen.</p>
        <p class="leise">Du behältst Einrichtung, Figuren, entdeckte Farben, Booster, Erfolge, Meisterstufen und Patente. Geld, Ruf, Drucker, Team, Forschung, Sterne und Filialen fangen neu an.</p>
        <div class="block">${knopf('gruenden', gewinn ? `Neu gründen für ${gewinn} ${gewinn > 1 ? 'Patente' : 'Patent'}` : 'Eröffne zuerst eine Filiale', gewinn > 0)}<span class="leise">Mehr Umsatz in diesem Durchgang bringt mehr Patente.</span></div>
        <h3>${s.patente} ${s.patente === 1 ? 'Patent' : 'Patente'} zum Einlösen</h3>` + Object.entries(S.PATENTE).map(([id, x]) => { const l = S.patent(id); return `<div class="zeile text"><div><h4>${x.n}</h4><p>${x.info}</p>${stufen(l, x.max)}</div>${l >= x.max ? '<b class="plus">Voll</b>' : knopf('patent:' + id, `${l + 1} ${l ? 'Patente' : 'Patent'}`, s.patente > l)}</div>`; }).join('');
      const k = S.tageskosten(), o = S.ORTE[s.ort + 1], proTag = S.proMinute() * S.TAG / 60;
      const filialen = s.ort < 3 ? '<p class="leise">Sobald du eine Fabrik hast, kannst du Filialen in aller Welt eröffnen.</p>' : S.FILIALEN.map((f, i) => i > s.filialen ? '' : `<div class="zeile text"><div><h4>${f.n}</h4><p>Bringt <b>${eur(S.proFiliale(f) * 60 * S.RUHE)}</b> pro Minute</p></div>${i < s.filialen ? '<b class="plus">Eröffnet</b>' : knopf('filiale', eur(f.preis), s.geld >= f.preis)}</div>`).join('');
      return kopf + `<h3>${S.ORTE[s.ort].n}${s.hart ? ', Schwierigkeit hart' : ''}</h3><dl class="liste"><dt>Einnahmen am Tag, etwa</dt><dd data-live="lt">${eur(proTag)}</dd><dt>Miete</dt><dd>−${eur(k.miete)}</dd><dt>Strom</dt><dd>−${eur(k.strom)}</dd><dt>Löhne</dt><dd>−${eur(k.lohn)}</dd></dl>
        ${S.STERNE.map((l, i) => i > s.ort || (i < s.ort && l.every((_, j) => s.sterne[i + '_' + j])) ? '' : `<h3>Sterne für ${S.ORTE[i].n}</h3>${l.map((z, j) => { const da = s.sterne[i + '_' + j], w = Math.min(z.max, z.wert(s)); return `<div class="zeile text"><div><h4>${z.t}</h4></div>${da ? `<b class="plus">${STERN} Geholt</b>` : `<b data-live="s${i}${j}">${zahl(w)}/${zahl(z.max)}</b>`}</div>`; }).join('')}`).join('')}
        <p class="leise">Sterne sind freiwillig. Jeder bringt eine Kapsel und macht alle Drucker 2 % schneller, bis du neu gründest.</p>
        ${o ? `<div class="zeile text"><div><h4>Umzug: ${o.n}</h4><p>${o.sp * o.re} Stellplätze, ${o.team} Arbeitsplätze, ${o.lager} kg Lager und mehr Kundschaft. ${eur(o.miete)} Miete am Tag.</p></div>${knopf('umzug', s.ruf >= o.ruf ? eur(o.preis) : `ab ${o.ruf} Ruf`, s.ruf >= o.ruf && s.geld >= o.preis)}</div>` : ''}
        <h3>Filialen</h3>${filialen}${s.gewonnen ? `<div class="zeile text"><div><h4>Expansion ${s.imp + 1}</h4><p>Alle Filialen verdienen dauerhaft ein Viertel mehr. Die nächste Expansion kostet jedes Mal mehr, ein Ende gibt es nicht.</p></div>${knopf('erweitern', eur(S.impPreis()), s.geld >= S.impPreis())}</div>` : ''}
        <h3>Bisher</h3><dl class="liste"><dt>Verkaufte Teile</dt><dd data-live="l1">${zahl(s.stat.teile)}</dd><dt>Erfüllte Aufträge</dt><dd data-live="l2">${zahl(s.stat.auftraege)}</dd><dt>Fehldrucke</dt><dd data-live="l3">${zahl(s.stat.fehl)}</dd><dt>Umsatz</dt><dd data-live="l4">${eur(s.stat.umsatz)}</dd></dl>
        <h3>Steuerung</h3>${STEUERUNG}
        <div class="block"><button class="k" data-akt="grafik">Grafik: ${GRAFIK[grafik]}</button>${[['ton', 'Effekte', ton], ['werk', 'Druckergeräusche', werk], ['musik', 'Musik', musik]].map(([a, n, an]) => `<button class="k" data-akt="${a}" aria-pressed="${an}">${n}: ${an ? 'an' : 'aus'}</button>`).join('')}${app.knopf()}<button class="k" data-akt="neu">Neues Spiel beginnen</button><span class="leise">Der Spielstand wird automatisch in diesem Browser gespeichert.${app.text()}</span></div>`;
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
    const unter = tafel === 'info' && SEITEN[reiter.info];
    const html = `<h2>${unter ? `<button class="zurueck" data-akt="reiter:info:start"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M13 4l-6 6 6 6"/></svg>${unter}</button>` : titel}<button class="zu" data-akt="zu" aria-label="Schließen"><svg viewBox="0 0 20 20"><path d="M4 4l12 12M16 4L4 16"/></svg></button></h2>${h}`, v = kern(html);
    if (v !== letzteHtml) {
      const f = document.activeElement && t.contains(document.activeElement) && document.activeElement.dataset.akt, y = t.scrollTop;
      t.innerHTML = html; letzteHtml = v; t.scrollTop = y;
      if (f) { const e = t.querySelector(`[data-akt="${f}"]`); if (e) e.focus({ preventScroll: true }); }
    } else live(html);
  }
  function oeffne(n) {
    if (n === 'info') reiter.info = 'start';
    tafel = n; letzteHtml = ''; $('tafel').hidden = false; $('tafel').scrollTop = 0; document.body.classList.add('offen');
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
  let menue = null, offenSeit = 0, neuling = false;
  const stand = s => `${S.ORTE[s.ort].n}, Tag&nbsp;${S.tag()}, ${eur(s.geld)}`;
  const zurueckKnopf = '<button class="m klein" data-akt="menue:start">Zurück</button>';
  const schalter = (akt, n, an) => `<button class="schalter" data-akt="${akt}" aria-pressed="${an}"><span>${n}</span><b>${an ? 'an' : 'aus'}</b></button>`;
  const MENUE = {
    start: s => neuling
      ? '<button class="m haupt" data-akt="menue:neu">Spiel starten</button><button class="m" data-akt="menue:einst">Einstellungen</button><button class="m" data-akt="menue:hilfe">So geht’s</button>'
      : `<button class="m haupt" data-akt="weiter">Weiterspielen<small>${stand(s)}</small></button><button class="m" data-akt="menue:neu">Neues Spiel</button><button class="m" data-akt="menue:einst">Einstellungen</button><button class="m" data-akt="menue:hilfe">So geht’s</button>`,
    neu: s => `<div class="blatt"><h2>Neues Spiel</h2>${neuling ? '<p>Du startest mit einem Drucker in der Garage. Wie schwer soll es werden?</p>' : `<p><b>Dein Imperium wird gelöscht:</b> ${stand(s)}. Das lässt sich nicht rückgängig machen.</p>`}
      <button class="schwer" data-akt="los:0"><b>Gemütlich</b>Ohne Fristen und Strafen. Alles wartet, bis du Zeit hast.</button><button class="schwer" data-akt="los:1"><b>Hart</b>Mit Fristen, 60 % höhere Kosten, niedrigere Preise, mehr Fehldrucke. Drei Tage im Minus heißt Pleite.</button></div>${zurueckKnopf}`,
    einst: () => `<div class="blatt"><h2>Einstellungen</h2>${schalter('ton', 'Effekte', ton)}${schalter('werk', 'Druckergeräusche', werk)}${schalter('musik', 'Musik', musik)}<button class="schalter" data-akt="grafik"><span>Grafik</span><b>${GRAFIK[grafik]}</b></button>${app.knopf()}<p class="leise">Der Spielstand wird automatisch in diesem Browser gespeichert.${app.text()}</p></div>${zurueckKnopf}`,
    hilfe: () => `<div class="blatt"><h2>So geht’s</h2><p>Drucke Teile, sammle sie ein und steck das Geld in neue Drucker, Filament und Forschung. Aufträge zahlen mehr als der normale Verkauf. Mit Team, Greifarmen und Förderstraße läuft die Werkstatt irgendwann von allein.</p>${STEUERUNG}</div>${zurueckKnopf}`,
  };
  function zeichneMenue() {
    if (!menue) return; const e = $('menue-inhalt'), h = MENUE[menue](S.stand()); if (e._h === h) return;
    const f = e.contains(document.activeElement) && document.activeElement.dataset.akt; e._h = h; e.innerHTML = h; $('menue').dataset.seite = menue; platz();
    if (f) { const k = e.querySelector(`[data-akt="${f}"]`); (k || $('menue')).focus({ preventScroll: true }); }
  }
  function oeffneMenue(seite = 'start') {
    if (!menue) {
      if (umbau) umstellen(false); schliesse(); menue = seite; if (!offenSeit) speichere();
      document.body.classList.add('im-menue'); $('menue').hidden = false; for (const e of MENUEAUS()) e.inert = true;
      Welt.menue(true); zeichneMenue(); $('menue').focus({ preventScroll: true }); return;
    }
    menue = seite; $('menue').scrollTop = 0; zeichneMenue(); $('menue').focus({ preventScroll: true });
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
    else if (a === 'reiter') { reiter[x] = y; $('tafel').scrollTop = 0; }
    else if (a === 'farbe') { S.setzeFarbe(d.id, x); klang.kauf(); uebersicht(); }
    else if (a === 'farbealle') { S.setzeFarbe(d.id, d.farbe, true); klang.kauf(); }
    else if (a === 'kapsel') { const r = S.oeffneKapsel(); if (r !== true) melde(r); }
    else if (a === 'kapselkauf') melde(S.kaufeKapsel());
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
    else if (a === 'gruenden') { const n = S.patentGewinn(); if (n < 1) melde('Eröffne zuerst eine Filiale.'); else frage('Imperium neu gründen?', `Du bekommst ${n} ${n > 1 ? 'Patente' : 'Patent'} und startest wieder in der Garage mit ${eur(S.startgeld())}.`, [['Neu gründen', () => { S.gruendeNeu(); reiter.betrieb = 'patente'; oeffne('betrieb'); speichere(); }], ['Noch nicht']]); }
    else if (a === 'drucker') { if (melde(S.kaufeDrucker(x, platzWahl))) { platzWahl = null; Welt.waehle(); } }
    else if (a === 'nimm') melde(S.nimmAn(+x));
    else if (a === 'ab') S.lehneAb(+x);
    else if (a === 'gibab') melde(S.gibAb(+x));
    else if (a === 'forsche') melde(S.forsche(x));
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
    else if (a === 'app') app.los();
    else if (a === 'look') S.setzeLook(x, y);
    else if (a === 'umstellen') umstellen(!umbau);
    else if (a === 'menue') oeffneMenue(x);
    else if (a === 'weiter') schliesseMenue();
    else if (a === 'los') neustart(+x);
    else if (a === 'neu') frage('Neues Spiel beginnen?', 'Dein jetziges Imperium wird gelöscht. Das lässt sich nicht rückgängig machen.<br><br><b>Gemütlich:</b> ohne Fristen und Strafen, alles wartet auf dich.<br><b>Hart:</b> mit Fristen, 60 % höhere Kosten, niedrigere Preise, mehr Fehldrucke. Wer drei Tage im Minus ist, geht pleite.', [['Neu, gemütlich', () => neustart(0)], ['Neu, hart', () => neustart(1)], ['Weiterspielen']]);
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
  function neustart(hart) { S.neu(); S.stand().hart = hart ? 1 : 0; Welt.leereKunden(); tempo = 1; tutor = 0; zielKey = ''; neuling = false; offenSeit = 0; schliesse(); if (menue) schliesseMenue(); speichere(); kopf(); }
  function wisch(id, erster) {
    if (erster) { try { navigator.vibrate && navigator.vibrate(12); } catch {} if (tafel) schliesse(); hinweis('Jetzt über die Drucker streichen'); }
    bediene(id);
  }
  function klick(t) {
    if (!t) { if (tafel) schliesse(); return; }
    if (t.drohne) { S.fangeDrohne(); kopf(); return; }
    if (t.regal) { reiter.material = 'teile'; oeffne('material'); return; }
    if (t.kunde) { reiter.auftraege = 'kunden'; oeffne('auftraege'); return; }
    if (t.arm != null) { waehleArm(t.arm); return; }
    if (t.platz != null) { reiter.laden = 'drucker'; oeffne('laden'); platzWahl = t.platz; Welt.waehle(null, t.platz); return; }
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
    else { platzWahl = null; if (b.dataset.tafel === 'material' && !b.closest('#dock')) reiter.material = 'lager'; tafel === b.dataset.tafel ? schliesse() : oeffne(b.dataset.tafel); }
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
    setze('schnell', (s.ereignis ? `<button data-akt="ereignis" class="${S.gemuetlich() ? '' : 'eilt'}"><b class="frage" aria-hidden="true">?</b><span>${S.EREIGNISSE[s.ereignis.id].n}${S.gemuetlich() ? '' : `, noch ${zeit(s.ereignis.rest)}`}</span></button>` : '') + (S.geschenkDa(heute()) && s.stat.teile >= 5 ? `<button data-akt="geschenk">${bild('geschenk')}Tagesgeschenk öffnen</button>` : '') + (s.drohne ? `<button data-akt="drohne">${bild('drohneflug')}Drohne fangen</button>` : '') + (s.kapseln && s.stat.teile >= 10 ? `<button data-akt="kapsel">${bild('kapsel')}${s.kapseln > 1 ? s.kapseln + ' Kapseln' : 'Kapsel'} öffnen</button>` : ''));
    const me = s.messe, mw = me && s.stat.umsatz - me.ab, ms = me && (S.MESSE.find(x => mw < x.ab * me.ziel) || S.MESSE[2]);
    setze('aktiv', (me ? `<div><p><b>Maker-Messe</b><span>${zeit(me.rest)}</span></p><p>${mw >= S.MESSE[2].ab * me.ziel ? 'Gold sicher!' : `${ms.n}: ${eur(mw)} von ${eur(ms.ab * me.ziel)}`}</p><i class="bahn"><i style="width:${Math.min(100, mw / (ms.ab * me.ziel) * 100).toFixed(0)}%"></i></i></div>` : '') + Object.entries(s.aktiv).map(([b, x]) => `<span>${S.BOOSTER[b].n} <b>${zeit(x)}</b></span>`).join(''));
    setze('laufend', s.vertraege.map(v => `<div><p><b>${zahl(v.da)}/${zahl(v.n)} ${S.PRODUKTE[v.p].n}</b><span>heute</span></p><i class="bahn"><i style="width:${v.da / v.n * 100}%"></i></i></div>`).join('') + s.auftraege.map(a => `<div><p><b>${a.endlos ? `Stufe ${a.endlos}: ` : ''}${a.da}/${a.n} ${a.f ? `<i class="tupf" style="background:${S.FARBEN[a.f].f}"></i>` : ''}${S.PRODUKTE[a.p].n}${a.f ? ', ' + S.FARBEN[a.f].n : ''}${a.m ? ', ' + S.FILAMENTE[a.m].n : ''}</b>${S.gemuetlich() && !a.endlos ? '' : `<span class="${a.rest < 20 ? 'knapp' : ''}">${zeit(a.rest)}</span>`}</p><i class="bahn"><i style="width:${a.da / a.n * 100}%"></i></i></div>`).join(''));
    setze('stoffe', Object.entries(S.STOFF).filter(([m]) => s.drucker.some(d => S.stoff(d) === m)).map(([m, t]) => { const w = s.lager[m] / S.lagerMax(); return `<span class="${s.lager[m] < S.lagerMax() * .06 ? 'wenig' : ''}">${t.n}<b>${zahl(s.lager[m], 1)} kg</b><i class="bahn"><i style="width:${(w * 100).toFixed(0)}%;background:${t.farbe}"></i></i></span>`; }).join(''));
    const n = s.angebote.length; $('anzahl').hidden = !n; if (n) setze('anzahl', n);
  }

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
    const e = EINSTIEG[tutor]; $('tutor').hidden = !e; if (!e) return;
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
  const paket = () => { const s = S.stand(); s.zuletzt = offenSeit || Date.now(); return { spiel: s, ton, werk, musik, grafik, tutor }; };
  function speichere() { if (neuling) return; try { localStorage.setItem(KEY, JSON.stringify(paket())); } catch {} }
  function hole() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } }
  function zurueck(sek) {
    const b = S.offline(sek);
    if (b > 0) frage('Willkommen zurück', `In ${S.bericht.sek >= 3600 ? zahl(S.bericht.sek / 3600, 1) + ' Stunden' : Math.round(S.bericht.sek / 60) + ' Minuten'} ist einiges passiert:<span class="bericht"><span>Gedruckte Teile, etwa</span><b>${kurz(S.bericht.teile)}</b><span>Im Einsatz</span><b>${[S.bericht.team && S.bericht.team + (S.bericht.team > 1 ? ' Leute' : ' Person'), S.bericht.arme && S.bericht.arme + (S.bericht.arme > 1 ? ' Greifarme' : ' Greifarm')].filter(Boolean).join(', ')}</b><span>Verdienst nach Kosten</span><b class="plus">${eur(b)}</b></span>${S.bericht.arme < 4 ? 'Jeder Greifarm erhöht den Verdienst in deiner Abwesenheit.' : ''}`, [['Weiter geht’s']]);
  }
  addEventListener('pagehide', speichere);
  let wegSeit = 0;
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (menue && !offenSeit && tempo) offenSeit = Date.now(); speichere(); wegSeit = menue ? 0 : Date.now(); if (ak) ak.suspend().catch(() => {}); } else if (wegSeit && tempo) { zurueck((Date.now() - wegSeit) / 1000); wegSeit = 0; } });

  // ---- Schleife
  let ansicht = false;
  function start(d) {
    const p = d && d.spiel ? d : hole();
    if (p && p.spiel && p.spiel.v === 1) { S.lade(p.spiel); ton = p.ton !== false; werk = p.werk == null ? ton : p.werk; musik = p.musik == null ? ton : p.musik; if (GRAFIK[p.grafik]) grafik = p.grafik; if (p.tutor >= 0 && p.tutor < EINSTIEG.length) tutor = p.tutor; } else { S.neu(); tutor = 0; neuling = true; }
    letztesPla = S.stand().lager.pla;
    let warHoch = null;
    const groesse = () => { Welt.masse(innerWidth, innerHeight); platz(); const h = innerHeight > innerWidth; if (h !== warHoch) { warHoch = h; ansicht = true; } };
    try { Welt.start($('welt'), klick, wisch); Welt.grafik(grafik); groesse(); nachschub = Welt.bilder(); bilder = nachschub.aus; teilBild = nachschub.teil; }
    catch (e) { console.error(e); $('laden-text').textContent = 'Dein Browser kann kein WebGL. Öffne das Spiel in einem aktuellen Chrome, Firefox oder Safari.'; return; }
    addEventListener('resize', groesse); $('laden-text').remove(); kopf();
    if (!neuling) offenSeit = p.spiel.zuletzt || Date.now();
    if (d && d.spiel && !neuling) schliesseMenue(); else { $('menue').classList.add('druckt'); oeffneMenue(); }   // nach einem Update im laufenden Spiel ohne Umweg weiter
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
      zeige();
      if (ak) Klang.takt(ak, { werk: werk && !pause, musik: musik && !document.hidden, drucker: S.stand().still > 0 ? 0 : S.stand().drucker.filter(d => d.laeuft && !d.fehl).length, tempo, nacht: (S.stand().t % S.TAG) / S.TAG > .7 });
      if ((seitSpeichern += dt) > 5) { seitSpeichern = 0; speichere(); }
    })(alt);
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(paket);
  if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
})();

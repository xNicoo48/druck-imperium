// Spiellogik ohne Grafik. Läuft im Browser (window.Sim) und in Node (Tests).
(function (root) {
  const TECH = {
    pla:    { n: 'Filament',     preis: 20,  farbe: '#ff5a1f' },
    harz:   { n: 'Harz',         preis: 45,  farbe: '#8a4fd0' },
    pulver: { n: 'Nylonpulver',  preis: 70,  farbe: '#e9edf2' },
    metall: { n: 'Metallpulver', preis: 180, farbe: '#8996a6' },
  };
  // zeit: Sekunden bei Tempo 1, kg: Material, markt: Stück/s, bei denen der Preis auf die Hälfte fällt
  const PRODUKTE = {
    anhaenger: { n: 'Schlüsselanhänger', tech: 'pla',    zeit: 8,  kg: .02, preis: 14,    markt: 1.1 },
    topf:      { n: 'Blumentopf',        tech: 'pla',    zeit: 15, kg: .15, preis: 34,    markt: .9 },
    drache:    { n: 'Gelenkdrache',      tech: 'pla',    zeit: 26, kg: .2,  preis: 78,    markt: .8 },
    lampe:     { n: 'Lampenschirm',      tech: 'pla',    zeit: 42, kg: .4,  preis: 170,   markt: .6 },
    helm:      { n: 'Kostümhelm',        tech: 'pla',    zeit: 60, kg: .6,  preis: 330,   markt: .5 },
    figur:     { n: 'Spielfigur',        tech: 'harz',   zeit: 14, kg: .05, preis: 120,   markt: .7 },
    schiene:   { n: 'Zahnschiene',       tech: 'harz',   zeit: 24, kg: .08, preis: 270,   markt: .6 },
    ring:      { n: 'Schmuckring',       tech: 'harz',   zeit: 40, kg: .1,  preis: 620,   markt: .5 },
    zahnrad:   { n: 'Zahnrad',           tech: 'pulver', zeit: 12, kg: .2,  preis: 420,   markt: .6 },
    prothese:  { n: 'Handprothese',      tech: 'pulver', zeit: 30, kg: .7,  preis: 1400,  markt: .4 },
    drohne:    { n: 'Drohnenrahmen',     tech: 'pulver', zeit: 50, kg: 1,   preis: 3000,  markt: .35 },
    turbine:   { n: 'Turbinenrad',       tech: 'metall', zeit: 20, kg: 1,   preis: 3900,  markt: .3 },
    gelenk:    { n: 'Hüftgelenk',        tech: 'metall', zeit: 30, kg: 1.5, preis: 7200,  markt: .22 },
    duese:     { n: 'Raketendüse',       tech: 'metall', zeit: 45, kg: 3,   preis: 12500, markt: .16 },
  };
  const DRUCKER = {
    mini:  { n: 'Krümel Mini',  tech: 'pla',    preis: 250,    tempo: 1,   fehler: .05,  strom: 3,   info: 'Kleiner Bettschubser. Billig, ehrlich, manchmal zickig.' },
    kern:  { n: 'Kern XY',      tech: 'pla',    preis: 1400,   tempo: 2.6, fehler: .035, strom: 10,  info: 'Geschlossener Rahmen, schneller Kopf.' },
    vier:  { n: 'Vierfarber',   tech: 'pla',    preis: 9500,   tempo: 6,   fehler: .025, strom: 35,  info: 'Vier Spulen, ein Tempo: hoch.' },
    band:  { n: 'Endlosband',   tech: 'pla',    preis: 75000,  tempo: 16,  fehler: .02,  strom: 160, info: 'Druckt schräg auf ein Förderband und hört nie auf.' },
    harz:  { n: 'Harzwerk',     tech: 'harz',   preis: 3800,   tempo: 1,   fehler: .04,  strom: 14,  info: 'Härtet Harz mit Licht aus. Für feine Details.' },
    harzxl: { n: 'Harzwerk XL', tech: 'harz',   preis: 55000,  tempo: 4,   fehler: .025, strom: 90,  info: 'Zwei Türme, ein großes Harzbad.' },
    ofen:  { n: 'Pulverofen',   tech: 'pulver', preis: 26000,  tempo: 1,   fehler: .03,  strom: 90,  info: 'Lasersintern ohne Stützstruktur.' },
    ofenxl: { n: 'Pulverstraße', tech: 'pulver', preis: 420000, tempo: 4,  fehler: .02,  strom: 700, info: 'Bauraum im Kleiderschrankformat.' },
    laser: { n: 'Schmelzer M1', tech: 'metall', preis: 210000, tempo: 1,   fehler: .03,  strom: 600, info: 'Schmilzt Metallpulver zu Bauteilen.' },
    arm:   { n: 'Schweißarm',   tech: 'metall', preis: 2600000, tempo: 4,  fehler: .02,  strom: 4500, info: 'Ein Roboterarm schweißt Teile frei in den Raum.' },
  };
  const ORTE = [
    { n: 'Garage',    sp: 3, re: 2, preis: 0,      ruf: 0,   miete: 25,    lager: 10,  team: 2,  markt: 1 },
    { n: 'Werkstatt', sp: 4, re: 3, preis: 14000,  ruf: 22,  miete: 180,   lager: 40,  team: 4,  markt: 1.5 },
    { n: 'Halle',     sp: 6, re: 4, preis: 420000, ruf: 120, miete: 1500,  lager: 160, team: 8,  markt: 2.4 },
    { n: 'Fabrik',    sp: 8, re: 5, preis: 12000000, ruf: 340, miete: 11000, lager: 700, team: 14, markt: 4 },
  ];
  const FORSCHUNG = [
    { id: 'topf',    n: 'Blumentopf',       preis: 150,     ruf: 0,   info: 'Neues Produkt für Filamentdrucker.', produkt: 'topf' },
    { id: 'kern',    n: 'Kern XY',          preis: 700,     ruf: 3,   info: 'Schaltet den schnellen Filamentdrucker frei.', drucker: 'kern' },
    { id: 'drache',  n: 'Gelenkdrache',     preis: 900,     ruf: 6,   info: 'Neues Produkt. Beliebt auf jedem Markt.', produkt: 'drache' },
    { id: 'harz',    n: 'Harzdruck',        preis: 2600,    ruf: 12,  info: 'Schaltet Harzwerk und Spielfigur frei.', drucker: 'harz', produkt: 'figur' },
    { id: 'lampe',   n: 'Lampenschirm',     preis: 6000,    ruf: 20,  info: 'Neues Produkt mit langer Druckzeit und gutem Preis.', produkt: 'lampe' },
    { id: 'schiene', n: 'Zahnschiene',      preis: 21600,   ruf: 32,  info: 'Neues Produkt für das Harzwerk.', produkt: 'schiene' },
    { id: 'vier',    n: 'Vierfarber',       preis: 28800,   ruf: 40,  info: 'Schaltet den schnellsten Filamentdrucker frei.', drucker: 'vier' },
    { id: 'ofen',    n: 'Lasersintern',     preis: 57600,   ruf: 60,  info: 'Schaltet Pulverofen und Zahnrad frei.', drucker: 'ofen', produkt: 'zahnrad' },
    { id: 'prothese', n: 'Handprothese',    preis: 234000,  ruf: 95,  info: 'Neues Produkt für den Pulverofen.', produkt: 'prothese' },
    { id: 'laser',   n: 'Metalldruck',      preis: 684000,  ruf: 140, info: 'Schaltet Schmelzer M1 und Turbinenrad frei.', drucker: 'laser', produkt: 'turbine' },
    { id: 'duese',   n: 'Raketendüse',      preis: 2700000, ruf: 200, info: 'Neues Produkt für den Schmelzer M1.', produkt: 'duese' },
    { id: 'helm',    n: 'Kostümhelm',       preis: 75600,   ruf: 55,  info: 'Neues Produkt für Filamentdrucker.', produkt: 'helm' },
    { id: 'ring',    n: 'Schmuckring',      preis: 126000,   ruf: 70,  info: 'Neues Produkt für Harzdrucker.', produkt: 'ring' },
    { id: 'harzxl',  n: 'Harzwerk XL',      preis: 162000,   ruf: 75,  info: 'Schaltet den großen Harzdrucker frei.', drucker: 'harzxl' },
    { id: 'band',    n: 'Endlosband',       preis: 198000,  ruf: 85,  info: 'Schaltet den Banddrucker frei.', drucker: 'band' },
    { id: 'drohne',  n: 'Drohnenrahmen',    preis: 936000,  ruf: 150, info: 'Neues Produkt für den Lasersinterdruck.', produkt: 'drohne' },
    { id: 'ofenxl',  n: 'Pulverstraße',     preis: 1260000,  ruf: 170, info: 'Schaltet den großen Pulverofen frei.', drucker: 'ofenxl' },
    { id: 'gelenk',  n: 'Hüftgelenk',       preis: 1620000,  ruf: 185, info: 'Neues Produkt für den Metalldruck.', produkt: 'gelenk' },
    { id: 'arm',     n: 'Schweißarm',       preis: 7200000, ruf: 240, info: 'Schaltet den Roboterarm für Metall frei.', drucker: 'arm' },
    { id: 'slicer',  n: 'Besserer Slicer',  preis: 350,  mal: 2.8, max: 8, info: 'Alle Drucker arbeiten 15 % schneller.' },
    { id: 'puffer',  n: 'Größere Ablage',   preis: 300,  mal: 3.5, max: 4, info: 'Jeder Drucker sammelt 4 Teile mehr, bevor er wartet.' },
    { id: 'kalib',   n: 'Autokalibrierung', preis: 450,  mal: 3.2, max: 5, info: 'Ein Viertel weniger Fehldrucke.' },
    { id: 'marke',   n: 'Onlineshop',       preis: 600,  mal: 3,   max: 7, info: 'Der Markt verträgt 40 % mehr Ware, bevor Preise fallen.' },
    { id: 'finish',  n: 'Nachbearbeitung',  preis: 900,  mal: 3.2, max: 7, info: 'Alle Teile verkaufen sich 12 % teurer.' },
    { id: 'auto',    n: 'Nachschub-Abo',    preis: 1200, mal: 1,   max: 1, info: 'Material wird automatisch nachbestellt.' },
    { id: 'wagen',   n: 'Transportwagen',   preis: 1500, mal: 3,   max: 5, info: 'Packer laufen schneller und tragen 8 Teile mehr.' },
  ];
  const TEAM = {
    pack: { n: 'Packer',    preis: 500, mal: 1.55, lohn: 45, info: 'Holt fertige Teile ab und bringt sie zum Versand.' },
    tech: { n: 'Techniker', preis: 900, mal: 1.7,  lohn: 70, info: 'Behebt Fehldrucke.' },
    buero: { n: 'Disponent', preis: 6000, mal: 1,  lohn: 110, max: 1, info: 'Nimmt Aufträge an, für die gerade ein Drucker läuft.' },
  };
  const FILIALEN = [
    { n: 'Hamburg',     preis: 25e6 },
    { n: 'Wien',        preis: 80e6 },
    { n: 'Rotterdam',   preis: 240e6 },
    { n: 'São Paulo',   preis: 650e6 },
    { n: 'Osaka',       preis: 1800e6 },
    { n: 'Orbitalwerk', preis: 5000e6 },
  ];
  const filialProS = f => f.preis / 900 * (1 + bonus('filiale'));

  // Einrichtung: einmal kaufen, bleibt auch nach einer Neugründung. art = welcher Bonus, wert = Anteil
  const DEKO = {
    pflanze:  { n: 'Werkstattpflanze', preis: 400,   art: 'fehler',  wert: .05, info: '5 % weniger Fehldrucke' },
    poster:   { n: 'Raketenposter',    preis: 900,   art: 'ruf',     wert: .1,  info: '10 % mehr Ruf aus Aufträgen' },
    kaffee:   { n: 'Kaffeemaschine',   preis: 2000,  art: 'team',    wert: .15, info: 'Team ist 15 % schneller' },
    radio:    { n: 'Werkstattradio',   preis: 5000,  art: 'tempo',   wert: .03, info: 'Drucker sind 3 % schneller' },
    katze:    { n: 'Werkstattkatze',   preis: 12000, art: 'preis',   wert: .03, info: 'Teile verkaufen sich 3 % teurer' },
    neon:     { n: 'Leuchtschild',     preis: 35000, art: 'markt',   wert: .1,  info: 'Der Markt verträgt 10 % mehr Ware' },
    automat:  { n: 'Spielautomat',     preis: 90000, art: 'tempo',   wert: .05, info: 'Drucker sind 5 % schneller' },
    aquarium: { n: 'Aquarium',         preis: 250000, art: 'fehler', wert: .15, info: '15 % weniger Fehldrucke' },
    kicker:   { n: 'Tischkicker',      preis: 600000, art: 'team',   wert: .2,  info: 'Team ist 20 % schneller' },
    vitrine:  { n: 'Pokalvitrine',     preis: 2e6,   art: 'preis',   wert: .06, info: 'Teile verkaufen sich 6 % teurer' },
    statue:   { n: 'Goldene Düse',     preis: 12e6,  art: 'preis',   wert: .1,  info: 'Teile verkaufen sich 10 % teurer' },
    globus:   { n: 'Holo-Globus',      preis: 40e6,  art: 'filiale', wert: .2,  info: 'Filialen verdienen 20 % mehr' },
  };
  const BOOSTER = {
    tempo: { n: 'Turbomodus',     dauer: 60, info: 'Alle Drucker laufen doppelt so schnell.' },
    preis: { n: 'Werbeaktion',    dauer: 90, info: 'Der Markt zahlt 50 % mehr.' },
    team:  { n: 'Espressorunde',  dauer: 90, info: 'Dein Team läuft doppelt so schnell.' },
  };
  const PATENTE = {
    preis:   { n: 'Markenrecht',      max: 10, info: '15 % höhere Preise' },
    tempo:   { n: 'Schnelldüse',      max: 10, info: '10 % schnellere Drucker' },
    ruf:     { n: 'Guter Name',       max: 5,  info: '20 % mehr Ruf aus Aufträgen' },
    start:   { n: 'Startkapital',     max: 4,  info: 'Mehr Geld bei der nächsten Neugründung' },
    plan:    { n: 'Fertige Baupläne', max: 5,  info: 'Zwei Forschungen mehr sind nach der Neugründung schon erledigt' },
    offline: { n: 'Nachtschicht',     max: 4,  info: 'Mehr Einnahmen und zwei Stunden mehr Zeit, wenn das Spiel zu ist' },
  };
  // Farben: jedes Produkt hat eine Lieblingsfarbe und zwei gute. Welche, ist in jedem Spielstand anders.
  const FARBEN = {
    rot: { n: 'Rot', f: '#d93a3a' }, gelb: { n: 'Gelb', f: '#ffc53d' }, gruen: { n: 'Grün', f: '#3f9d57' }, blau: { n: 'Blau', f: '#2f6fd6' },
    lila: { n: 'Lila', f: '#8a4fd0' }, rosa: { n: 'Rosa', f: '#f27ba5' }, weiss: { n: 'Weiß', f: '#f4f1ea' }, schwarz: { n: 'Schwarz', f: '#2b3442' },
  };
  const PROBE = 12;            // so viele verkaufte Teile braucht ein Farbtest
  const SERIE = [3, 6, 10, 15, 20];   // Drucker gleicher Art; jede Stufe +5 % Tempo
  // Sammelfiguren: s = Seltenheit (0 häufig, 1 selten, 2 episch), set = Reihe
  const FIGUREN = {
    frosch: { n: 'Frosch', set: 'Tiere', s: 0 }, pinguin: { n: 'Pinguin', set: 'Tiere', s: 0 }, fuchs: { n: 'Fuchs', set: 'Tiere', s: 1 }, einhorn: { n: 'Einhorn', set: 'Tiere', s: 2 },
    lok: { n: 'Dampflok', set: 'Fahrzeuge', s: 0 }, uboot: { n: 'U-Boot', set: 'Fahrzeuge', s: 0 }, renner: { n: 'Rennwagen', set: 'Fahrzeuge', s: 1 }, zeppelin: { n: 'Zeppelin', set: 'Fahrzeuge', s: 2 },
    rakete: { n: 'Rakete', set: 'Weltraum', s: 0 }, rover: { n: 'Mondrover', set: 'Weltraum', s: 0 }, ufo: { n: 'Ufo', set: 'Weltraum', s: 1 }, planet: { n: 'Ringplanet', set: 'Weltraum', s: 2 },
  };
  const SELTEN = [{ n: 'Häufig', chance: .7, splitter: 1, kosten: 6 }, { n: 'Selten', chance: .24, splitter: 3, kosten: 16 }, { n: 'Episch', chance: .06, splitter: 8, kosten: 40 }];
  // Drei Sterne je Standort, freiwillig. Jeder Stern: alle Drucker 2 % schneller und eine Kapsel
  const gleiche = s => { const z = {}; s.drucker.forEach(d => { z[d.art] = (z[d.art] || 0) + 1; }); return Math.max(0, ...Object.values(z)); };
  const STERNE = [
    [{ t: 'Betreibe 5 Drucker', max: 5, wert: s => s.drucker.length }, { t: 'Erfülle 4 Aufträge', max: 4, wert: s => s.stat.auftraege }, { t: 'Teste eine Farbe zu Ende', max: 1, wert: s => zaehl(s.entdeckt) }],
    [{ t: 'Betreibe 6 gleiche Drucker', max: 6, wert: gleiche }, { t: 'Beschäftige 4 Leute', max: 4, wert: s => s.team.length }, { t: 'Finde eine Lieblingsfarbe', max: 1, wert: () => S.liebling() }],
    [{ t: 'Betreibe 20 Drucker', max: 20, wert: s => s.drucker.length }, { t: 'Bau 6 Drucker auf Stufe 5 aus', max: 6, wert: s => s.drucker.filter(d => d.st >= 5).length }, { t: 'Hol Silber oder Gold auf einer Messe', max: 1, wert: s => s.leben.silber }],
    [{ t: 'Betreibe 38 Drucker', max: 38, wert: s => s.drucker.length }, { t: 'Besitze 8 verschiedene Figuren', max: 8, wert: s => zaehl(s.figuren) }, { t: 'Finde 6 Lieblingsfarben', max: 6, wert: () => S.liebling() }],
  ];
  const MESSE = [{ n: 'Bronze', ab: .9, kapseln: 1 }, { n: 'Silber', ab: 1.25, kapseln: 2 }, { n: 'Gold', ab: 1.7, kapseln: 4 }];
  const MEISTER = [25, 120, 500, 2000, 8000];
  const zaehl = (o, f) => Object.keys(o).filter(f || (k => o[k])).length;
  const ERFOLGE = [
    { id: 't1', n: 'Erste Palette',      info: 'Verkaufe 100 Teile',            max: 100,   wert: s => s.leben.teile },
    { id: 't2', n: 'Serienfertigung',    info: 'Verkaufe 1.000 Teile',          max: 1000,  wert: s => s.leben.teile },
    { id: 't3', n: 'Massenware',         info: 'Verkaufe 10.000 Teile',         max: 10000, wert: s => s.leben.teile },
    { id: 't4', n: 'Teileflut',          info: 'Verkaufe 100.000 Teile',        max: 1e5,   wert: s => s.leben.teile },
    { id: 'a1', n: 'Zuverlässig',        info: 'Erfülle 10 Aufträge',           max: 10,    wert: s => s.leben.auftraege },
    { id: 'a2', n: 'Stammkundschaft',    info: 'Erfülle 50 Aufträge',           max: 50,    wert: s => s.leben.auftraege },
    { id: 'a3', n: 'Hoflieferant',       info: 'Erfülle 250 Aufträge',          max: 250,   wert: s => s.leben.auftraege },
    { id: 'g1', n: 'Großer Fisch',       info: 'Erfülle 3 Großaufträge',        max: 3,     wert: s => s.leben.gross },
    { id: 'u1', n: 'Fünfstellig',        info: 'Mach 10.000 € Umsatz',          max: 1e4,   wert: s => s.leben.umsatz },
    { id: 'u2', n: 'Millionär',          info: 'Mach 1 Million € Umsatz',       max: 1e6,   wert: s => s.leben.umsatz },
    { id: 'u3', n: 'Milliardär',         info: 'Mach 1 Milliarde € Umsatz',     max: 1e9,   wert: s => s.leben.umsatz },
    { id: 'h1', n: 'Handarbeit',         info: 'Leere 100 Drucker von Hand',    max: 100,   wert: s => s.leben.hand },
    { id: 'r1', n: 'Entwirrer',          info: 'Beseitige 50 Fehldrucke',       max: 50,    wert: s => s.leben.fix },
    { id: 'd1', n: 'Luftpost',           info: 'Fange 5 Drohnen',               max: 5,     wert: s => s.leben.drohnen },
    { id: 'd2', n: 'Drohnenfänger',      info: 'Fange 40 Drohnen',              max: 40,    wert: s => s.leben.drohnen },
    { id: 'm1', n: 'Meisterstück',       info: 'Bring ein Produkt auf Meisterstufe 5', max: 5, wert: s => Math.max(...Object.keys(PRODUKTE).map(S.meister)) },
    { id: 'm2', n: 'Volles Sortiment',   info: 'Verkaufe jedes Produkt mindestens einmal', max: Object.keys(PRODUKTE).length, wert: s => zaehl(s.verkauft) },
    { id: 's1', n: 'Aufgemotzt',         info: 'Bau einen Drucker auf Stufe 5 aus', max: 5, wert: s => Math.max(0, ...s.drucker.map(d => d.st)) },
    { id: 's2', n: 'Maschinenpark',      info: 'Besitze 10 Drucker auf Stufe 5', max: 10,   wert: s => s.drucker.filter(d => d.st >= 5).length },
    { id: 'e1', n: 'Gemütlich hier',     info: 'Kaufe 4 Einrichtungsstücke',    max: 4,     wert: s => zaehl(s.deko) },
    { id: 'e2', n: 'Vollausstattung',    info: 'Kaufe die ganze Einrichtung',   max: Object.keys(DEKO).length, wert: s => zaehl(s.deko) },
    { id: 'q1', n: 'Fleißig',            info: 'Erledige 25 Aufgaben',          max: 25,    wert: s => s.leben.aufgaben },
    { id: 'n1', n: 'Neuanfang',          info: 'Gründe dein Imperium neu',      max: 1,     wert: s => s.neu },
    { id: 'n2', n: 'Seriengründer',      info: 'Gründe fünfmal neu',            max: 5,     wert: s => s.neu },
    { id: 'f1', n: 'Farbgefühl',         info: 'Finde 3 Lieblingsfarben',       max: 3,     wert: () => S.liebling() },
    { id: 'f2', n: 'Farbenlehre',        info: 'Finde alle Lieblingsfarben',    max: Object.keys(PRODUKTE).length, wert: () => S.liebling() },
    { id: 'k1', n: 'Sammelfieber',       info: 'Besitze 6 verschiedene Figuren', max: 6,    wert: s => zaehl(s.figuren) },
    { id: 'k2', n: 'Komplett',           info: 'Besitze alle Figuren',          max: Object.keys(FIGUREN).length, wert: s => zaehl(s.figuren) },
    { id: 'z1', n: 'Sternekoch',         info: 'Hol 6 Sterne in einem Durchgang', max: 6,   wert: s => zaehl(s.sterne) },
    { id: 'z2', n: 'Zwölf Sterne',       info: 'Hol alle 12 Sterne in einem Durchgang', max: 12, wert: s => zaehl(s.sterne) },
    { id: 'x1', n: 'Messegold',          info: 'Hol Gold auf der Maker-Messe',  max: 1,     wert: s => s.leben.gold },
  ];

  const ZIELE = [
    { t: 'Nimm die fertigen Teile vom Drucker',        ok: s => s.stat.teile >= 1,        geld: 30 },
    { t: 'Verkaufe 10 Teile',                          ok: s => s.stat.teile >= 10,       geld: 80 },
    { t: 'Kaufe einen zweiten Drucker',                ok: s => s.drucker.length >= 2,    geld: 100 },
    { t: 'Erforsche den Blumentopf',                   ok: s => s.f.topf,                 geld: 60 },
    { t: 'Drucke Blumentöpfe: Drucker anklicken und Produkt wechseln', ok: s => s.drucker.some(d => d.produkt === 'topf'), geld: 80 },
    { t: 'Erfülle einen Auftrag',                      ok: s => s.stat.auftraege >= 1,    geld: 200 },
    { t: 'Stelle einen Packer ein',                    ok: s => s.team.some(w => w.art === 'pack'), geld: 250 },
    { t: 'Erforsche und kaufe einen Kern XY',          ok: s => s.drucker.some(d => d.art === 'kern'), geld: 500 },
    { t: 'Zieh in die Werkstatt um',                   ok: s => s.ort >= 1,               geld: 1500 },
    { t: 'Drucke mit Harz',                            ok: s => s.drucker.some(d => d.art === 'harz'), geld: 2000 },
    { t: 'Betreibe 10 Drucker gleichzeitig',           ok: s => s.drucker.length >= 10,   geld: 4000 },
    { t: 'Zieh in die Halle um',                       ok: s => s.ort >= 2,               geld: 15000 },
    { t: 'Kaufe einen Pulverofen',                     ok: s => s.drucker.some(d => d.art === 'ofen'), geld: 20000 },
    { t: 'Erfülle 25 Aufträge',                        ok: s => s.stat.auftraege >= 25,   geld: 60000 },
    { t: 'Zieh in die Fabrik um',                      ok: s => s.ort >= 3,               geld: 150000 },
    { t: 'Drucke mit Metall',                          ok: s => s.drucker.some(d => d.art === 'laser'), geld: 250000 },
    { t: 'Eröffne deine erste Filiale',                ok: s => s.filialen >= 1,          geld: 500000 },
    { t: 'Baue das Orbitalwerk',                       ok: s => s.filialen >= 6,          geld: 0 },
    // Neue Ziele nur hinten anhängen: Spielstände merken sich die Nummer
    { t: 'Gründe neu und sichere dir Patente (Betrieb, Patente)', ok: s => s.neu >= 1,    geld: 0 },
  ];
  const KUNDEN = ['Café Lötkolben', 'Baumarkt Nord', 'Spieleladen Würfelglück', 'Stadtgärtnerei', 'Praxis Dr. Zahn', 'Fahrradladen Kette',
    'Modellbauclub', 'Theater am Kanal', 'Robotik AG', 'Zirkus Fantasto', 'Werft Blohm', 'Institut für Raumfahrt'];
  const TAG = 90;

  const S = {};               // öffentliche Schnittstelle
  let s = null, hoerer = () => {};
  const rnd = (a, b) => a + Math.random() * (b - a);
  const wahl = a => a[Math.floor(Math.random() * a.length)];
  const melde = (art, d) => hoerer(art, d || {});

  S.neu = () => {
    s = {
      v: 1, geld: 320, ruf: 0, t: 0, ort: 0, naechsteId: 2, ziel: 0, filialen: 0, gewonnen: false,
      f: {}, lager: { pla: 2, harz: 0, pulver: 0, metall: 0 }, kurs: { pla: 1, harz: 1, pulver: 1, metall: 1 },
      nachfrage: {}, trend: null, drucker: [neuerDrucker('mini', 4, 1)], team: [], angebote: [], auftraege: [], bisAngebot: 25,
      stat: { teile: 0, umsatz: 0, auftraege: 0, fehl: 0 }, kasse: [], zuletzt: Date.now(),
      leben: { teile: 0, auftraege: 0, gross: 0, umsatz: 0, hand: 0, fix: 0, drohnen: 0, aufgaben: 0, silber: 0, gold: 0 },
      verkauft: {}, erfolge: {}, deko: {}, booster: { tempo: 1, preis: 0, team: 0 }, aktiv: {}, aufgaben: [], drohne: null, bisDrohne: 75,
      geschenk: { tag: '', n: 0 }, pat: {}, patente: 0, neu: 0,
      farben: {}, probe: {}, entdeckt: {}, vorlieben: {}, figuren: {}, splitter: 0, kapseln: 1, sterne: {}, messe: null,
    };
    for (const p in PRODUKTE) { s.nachfrage[p] = 1; s.vorlieben[p] = Object.keys(FARBEN).sort(() => Math.random() - .5).slice(0, 3); }
    s.drucker[0].fort = .55;
    s.drucker[0].laeuft = true;
    return s;
  };
  function neuerDrucker(art, platz, id) {
    return { id, art, platz, produkt: Object.keys(PRODUKTE).find(p => PRODUKTE[p].tech === DRUCKER[art].tech), fort: 0, laeuft: false, fehl: false, fehlBei: 0, leer: false, aus: 0, st: 1 };
  }
  S.lade = d => {
    const neu = S.neu();
    s = Object.assign(neu, d, { stat: Object.assign(neu.stat, d.stat), nachfrage: Object.assign(neu.nachfrage, d.nachfrage), leben: Object.assign(neu.leben, d.leben), booster: Object.assign(neu.booster, d.booster), vorlieben: Object.assign(neu.vorlieben, d.vorlieben) });
    if (!d.leben) Object.assign(neu.leben, { teile: s.stat.teile, auftraege: s.stat.auftraege, umsatz: s.stat.umsatz });   // Stand aus der ersten Version
    s.drucker.forEach(x => { x.st = x.st || 1; });
    s.team.forEach(w => { w.ziel = null; w.weg = []; });
    return s;
  };
  S.stand = () => s;
  S.beiEreignis = f => { hoerer = f; };

  // ---- abgeleitete Werte
  const lv = id => s.f[id] || 0;
  S.stufe = lv;
  const pat = id => s.pat[id] || 0;
  S.patent = pat;
  function bonus(art) { let b = 0; for (const d in s.deko) if (DEKO[d] && DEKO[d].art === art) b += DEKO[d].wert;
    if (art === 'preis') b += .01 * zaehl(s.figuren);
    if (art === 'tempo') b += .02 * zaehl(s.sterne) + .03 * S.reihen();
    return b; }
  S.reihen = () => [...new Set(Object.values(FIGUREN).map(f => f.set))].filter(r => Object.keys(FIGUREN).every(k => FIGUREN[k].set !== r || s.figuren[k])).length;
  S.farbWert = (p, f) => { const i = s.vorlieben[p].indexOf(f); return i === 0 ? .2 : i > 0 ? .08 : 0; };
  S.entdeckt = (p, f) => !!s.entdeckt[p + ':' + f];
  S.liebling = () => Object.keys(PRODUKTE).filter(p => S.entdeckt(p, s.vorlieben[p][0])).length;
  const farbBonus = p => s.farben[p] && S.entdeckt(p, s.farben[p]) ? S.farbWert(p, s.farben[p]) : 0;
  S.serie = art => { const n = s.drucker.filter(d => d.art === art).length; let i = 0; while (i < SERIE.length && n >= SERIE[i]) i++; return i; };
  S.figurBonus = () => zaehl(s.figuren);
  S.kapselPreis = () => Math.round(Math.max(400, S.proMinute() * .6) / 10) * 10;
  S.meister = p => { const n = s.verkauft[p] || 0; let i = 0; while (i < MEISTER.length && n >= MEISTER[i]) i++; return i; };
  S.erfolgBonus = () => zaehl(s.erfolge) / 100;
  S.ablage = () => 4 + 4 * lv('puffer');
  S.tempo = d => DRUCKER[d.art].tempo * (1 + .15 * (d.st - 1)) * (1 + .15 * lv('slicer')) * (1 + bonus('tempo')) * (1 + .05 * S.serie(d.art)) * (1 + .1 * pat('tempo')) * (s.aktiv.tempo ? 2 : 1);
  S.fehler = d => DRUCKER[d.art].fehler * Math.pow(.75, lv('kalib')) * Math.pow(.85, d.st - 1) * (1 - bonus('fehler'));
  S.plaetze = () => ORTE[s.ort].sp * ORTE[s.ort].re;
  S.lagerMax = () => ORTE[s.ort].lager;
  S.produktFrei = p => p === 'anhaenger' || FORSCHUNG.some(f => f.produkt === p && lv(f.id));
  S.druckerFrei = a => a === 'mini' || FORSCHUNG.some(f => f.drucker === a && lv(f.id));
  S.grundpreis = p => PRODUKTE[p].preis * (1 + .12 * lv('finish')) * (1 + .04 * S.meister(p)) * (1 + bonus('preis') + S.erfolgBonus()) * (1 + .15 * pat('preis')) * (1 + farbBonus(p));
  S.stueckpreis = p => S.grundpreis(p) * s.nachfrage[p] * (s.trend && s.trend.p === p ? 1.6 : 1) * (s.aktiv.preis ? 1.5 : 1);
  S.kgPreis = m => TECH[m].preis * s.kurs[m];
  S.forschPreis = f => Math.round(f.preis * Math.pow(f.mal || 1, f.max ? lv(f.id) : 0) / 10) * 10;
  S.teamPreis = a => Math.round(TEAM[a].preis * Math.pow(TEAM[a].mal, s.team.filter(w => w.art === a).length) / 10) * 10;
  S.lohn = a => TEAM[a].lohn * [1, 1.6, 4, 12][s.ort];
  S.tageskosten = () => {
    const strom = s.drucker.reduce((a, d) => a + DRUCKER[d.art].strom, 0), lohn = s.team.reduce((a, w) => a + S.lohn(w.art), 0);
    return { miete: ORTE[s.ort].miete, strom, lohn, summe: ORTE[s.ort].miete + strom + lohn };
  };
  S.proMinute = () => {
    const ab = s.t - 60;
    const z = s.kasse.reduce((a, k) => a + (k[0] > ab ? k[1] : 0), 0);
    return z / Math.min(60, Math.max(10, s.t)) * 60;
  };
  S.filialProS = () => FILIALEN.slice(0, s.filialen).reduce((a, f) => a + filialProS(f), 0);
  S.stufenPreis = d => d.st >= 5 ? 0 : Math.round(DRUCKER[d.art].preis * .6 * Math.pow(1.8, d.st - 1) / 10) * 10;
  S.boosterPreis = () => Math.round(Math.max(150, S.proMinute() * .4) / 10) * 10;
  S.patentGewinn = () => s.filialen ? Math.floor(Math.pow(s.stat.umsatz / 2e7, .4)) : 0;
  S.startgeld = () => 320 + (pat('start') ? 1000 * Math.pow(5, pat('start')) : 0);
  S.tag = () => Math.floor(s.t / TAG) + 1;

  // ---- Raumplan (auch von der Grafik genutzt)
  S.raum = (ort = s.ort) => {
    const o = ORTE[ort], gang = o.sp * 1.25 + .9, vorn = (o.re - 1) / 2 * 3.2 + 1.35;
    return { gang, dock: { x: gang + .3, z: vorn }, x0: -o.sp * 1.25 - 1, x1: gang + 2.6, z0: -o.re * 1.6 - 1, z1: o.re * 1.6 + 1.1 };
  };
  S.platzPos = (i, ort = s.ort) => {
    const o = ORTE[ort], c = i % o.sp, r = Math.floor(i / o.sp);
    return { x: (c - (o.sp - 1) / 2) * 2.5, z: (r - (o.re - 1) / 2) * 3.2 };
  };

  // ---- Geld
  function einnahme(b) {
    s.geld += b; s.stat.umsatz += b; s.leben.umsatz += b;
    const k = s.kasse, l = k[k.length - 1];
    if (l && s.t - l[0] < 1) l[1] += b; else k.push([s.t, b]);
    while (k.length && k[0][0] < s.t - 60) k.shift();
  }
  function verkaufe(p, n, ort) {
    let summe = 0, imAuftrag = 0;
    const vorher = S.meister(p);
    s.verkauft[p] = (s.verkauft[p] || 0) + n; s.leben.teile += n; zaehle('teile', n, p);
    const fa = s.farben[p], fk = p + ':' + fa;
    if (fa && !s.entdeckt[fk] && (s.probe[fk] = (s.probe[fk] || 0) + n) >= PROBE) { delete s.probe[fk]; s.entdeckt[fk] = 1; melde('farbe', { p, f: fa, wert: S.farbWert(p, fa) }); }
    for (let i = 0; i < n; i++) {
      const a = s.auftraege.filter(a => a.p === p && a.da < a.n).sort((a, b) => a.rest - b.rest)[0];
      s.stat.teile++;
      if (a) {
        a.da++; imAuftrag++;
        if (a.da >= a.n) {
          s.auftraege.splice(s.auftraege.indexOf(a), 1);
          einnahme(a.lohn); s.ruf += a.ruf; s.stat.auftraege++; s.leben.auftraege++; if (a.gross) s.leben.gross++; zaehle('auftrag', 1);
          melde('auftragFertig', { a });
        }
      } else {
        summe += S.stueckpreis(p);
        const kap = PRODUKTE[p].markt * ORTE[s.ort].markt * (1 + .4 * lv('marke')) * (1 + bonus('markt'));
        s.nachfrage[p] = Math.max(.3, s.nachfrage[p] - .5 * ERHOLUNG / kap);
      }
    }
    if (summe) einnahme(summe);
    if (S.meister(p) > vorher) melde('meister', { p, st: S.meister(p) });
    melde('verkauf', { p, n, summe, imAuftrag, ort });
  }
  const ERHOLUNG = .02;

  // ---- Aktionen; liefern true oder einen Grund als Text
  const kostet = b => s.geld >= b ? true : 'Dafür fehlt dir noch Geld.';
  S.kaufeDrucker = (art, platz) => {
    const p = DRUCKER[art];
    if (!S.druckerFrei(art)) return 'Diesen Drucker musst du erst erforschen.';
    const belegt = new Set(s.drucker.map(d => d.platz));
    if (platz == null || belegt.has(platz)) { platz = 0; while (belegt.has(platz)) platz++; }
    if (platz >= S.plaetze()) return 'Alle Stellplätze sind belegt. Zieh um oder verkaufe einen Drucker.';
    const g = kostet(p.preis); if (g !== true) return g;
    s.geld -= p.preis;
    const d = neuerDrucker(art, platz, s.naechsteId++);
    const vor = s.drucker.filter(x => DRUCKER[x.art].tech === p.tech).pop();
    if (vor) d.produkt = vor.produkt;
    s.drucker.push(d);
    melde('gebaut', { d });
    return true;
  };
  S.erstattung = d => { let b = DRUCKER[d.art].preis; for (let i = 1; i < d.st; i++) b += S.stufenPreis({ art: d.art, st: i }); return Math.round(b / 2); };
  S.verbessere = id => {
    const d = s.drucker.find(d => d.id === id); if (!d) return 'Den Drucker gibt es nicht mehr.';
    if (d.st >= 5) return 'Dieser Drucker ist voll ausgebaut.';
    const p = S.stufenPreis(d), g = kostet(p); if (g !== true) return g;
    s.geld -= p; d.st++; zaehle('ausbau', 1); melde('ausgebaut', { d });
    return true;
  };
  S.kaufeDeko = id => {
    if (s.deko[id]) return 'Das steht schon bei dir.';
    const g = kostet(DEKO[id].preis); if (g !== true) return g;
    s.geld -= DEKO[id].preis; s.deko[id] = 1; melde('deko', { id });
    return true;
  };
  S.kaufeBooster = id => {
    const p = S.boosterPreis(), g = kostet(p); if (g !== true) return g;
    s.geld -= p; s.booster[id]++;
    return true;
  };
  S.zuende = id => {
    if (!s.booster[id]) return 'Davon hast du gerade keinen.';
    s.booster[id]--; s.aktiv[id] = (s.aktiv[id] || 0) + BOOSTER[id].dauer; melde('booster', { id });
    return true;
  };
  S.kaufePatent = id => {
    const l = pat(id); if (l >= PATENTE[id].max) return 'Dieses Patent ist voll ausgebaut.';
    if (s.patente < l + 1) return 'Dafür fehlen dir Patente. Du bekommst sie bei einer Neugründung.';
    s.patente -= l + 1; s.pat[id] = l + 1;
    return true;
  };
  S.gruendeNeu = () => {
    const n = S.patentGewinn(); if (n < 1) return 'Eröffne zuerst eine Filiale.';
    const alt = s; S.neu();
    for (const k of ['leben', 'verkauft', 'erfolge', 'deko', 'booster', 'geschenk', 'pat', 'farben', 'probe', 'entdeckt', 'vorlieben', 'figuren', 'splitter', 'kapseln']) s[k] = alt[k];
    s.patente = alt.patente + n; s.neu = alt.neu + 1; s.geld = S.startgeld();
    FORSCHUNG.filter(f => !f.max).sort((a, b) => a.ruf - b.ruf).slice(0, 2 * pat('plan')).forEach(f => { s.f[f.id] = 1; });
    melde('neugruendung', { n });
    return true;
  };
  S.setzeFarbe = (p, f) => { if (f) s.farben[p] = f; else delete s.farben[p]; return true; };
  S.kaufeKapsel = () => {
    const p = S.kapselPreis(), g = kostet(p); if (g !== true) return g;
    s.geld -= p; s.kapseln++; return true;
  };
  S.oeffneKapsel = () => {
    if (!s.kapseln) return 'Du hast gerade keine Kapsel.';
    s.kapseln--;
    let w = Math.random(), i = 0; while (i < 2 && w >= SELTEN[i].chance) w -= SELTEN[i++].chance;
    gibFigur(wahl(Object.keys(FIGUREN).filter(k => FIGUREN[k].s === i)));
    return true;
  };
  S.baueFigur = id => {
    const k = SELTEN[FIGUREN[id].s].kosten;
    if (s.figuren[id]) return 'Diese Figur hast du schon.';
    if (s.splitter < k) return `Dafür brauchst du ${k} Splitter. Splitter bekommst du für doppelte Figuren.`;
    s.splitter -= k; gibFigur(id); return true;
  };
  function gibFigur(id) {
    const neu = !s.figuren[id], sp = SELTEN[FIGUREN[id].s].splitter, vor = S.reihen();
    s.figuren[id] = (s.figuren[id] || 0) + 1; if (!neu) s.splitter += sp;
    melde('figur', { id, neu, splitter: neu ? 0 : sp, reihe: S.reihen() > vor });
  }
  // Geschenk pro Kalendertag. Verpasste Tage kosten nichts, es geht einfach beim nächsten weiter.
  S.geschenkDa = heute => s.geschenk.tag !== heute;
  S.nimmGeschenk = heute => {
    if (!S.geschenkDa(heute)) return 'Das nächste Geschenk gibt es morgen.';
    s.geschenk.tag = heute; const i = s.geschenk.n++ % 7, arten = Object.keys(BOOSTER), t = [];
    const geld = Math.round(Math.max(100 * (i + 1), S.proMinute() * (1 + i * .5)) / 10) * 10;
    s.geld += geld;
    for (const b of i === 6 ? arten : i % 2 ? [arten[(i >> 1) % 3]] : []) { s.booster[b]++; t.push(b); }
    const kapseln = i === 6 ? 3 : i % 3 === 2 ? 1 : 0; s.kapseln += kapseln;
    melde('geschenk', { geld, booster: t, kapseln, tag: i + 1 });
    return true;
  };
  S.fangeDrohne = () => {
    if (!s.drohne) return false;
    s.drohne = null; s.leben.drohnen++; zaehle('drohne', 1);
    const w = Math.random(); let d;
    if (w < .6) { const b = Math.round(Math.max(40, S.proMinute() * rnd(.25, .6)) / 10) * 10; s.geld += b; d = { geld: b }; }
    else if (w < .85) { const b = wahl(Object.keys(BOOSTER)); s.booster[b]++; d = { booster: b }; }
    else { const b = 1 + s.ort * 2; s.ruf += b; d = { ruf: b }; }
    melde('gefangen', d);
    return true;
  };

  // ---- Aufgaben: drei gleichzeitig, erledigte werden sofort ersetzt
  function neueAufgabe() {
    const da = new Set(s.aufgaben.map(a => a.art)), techs = new Set(s.drucker.map(d => DRUCKER[d.art].tech)), g = s.ort + 1;
    const art = wahl(['teile', 'auftrag', 'hand', 'drohne', 'ausbau', 'umsatz', 'fix'].filter(a => !da.has(a) && (a !== 'fix' || s.drucker.length > 3) && (a !== 'ausbau' || s.drucker.some(d => d.st < 5))));
    const a = { id: s.naechsteId++, art, da: 0, n: { teile: 10 * g * g, auftrag: 1 + (g > 1), hand: 6 + 2 * g, drohne: 1, ausbau: 1 + (g > 2), umsatz: Math.ceil(Math.max(150, S.proMinute() * 2) / 50) * 50, fix: 2 + g }[art] };
    if (art === 'teile') a.p = wahl(Object.keys(PRODUKTE).filter(p => S.produktFrei(p) && techs.has(PRODUKTE[p].tech)));
    a.geld = Math.round(Math.max(60, S.proMinute() * rnd(.25, .45)) / 10) * 10; a.ruf = 1;
    const w = Math.random(); if (w < .3) a.booster = wahl(Object.keys(BOOSTER)); else if (w < .5) a.kapsel = 1;
    s.aufgaben.push(a);
  }
  function zaehle(art, n, p) { for (const a of s.aufgaben) if (a.art === art && (!a.p || a.p === p)) a.da += n; }
  S.verkaufeDrucker = id => {
    const d = s.drucker.find(d => d.id === id); if (!d) return 'Den Drucker gibt es nicht mehr.';
    if (DRUCKER[d.art].tech === 'pla' && s.drucker.filter(x => DRUCKER[x.art].tech === 'pla').length < 2) return 'Den letzten Filamentdrucker behältst du besser.';
    if (d.aus) S.sammle(id);
    s.geld += S.erstattung(d);
    s.drucker.splice(s.drucker.indexOf(d), 1);
    return true;
  };
  S.setzeProdukt = (id, p, alle) => {
    const d = s.drucker.find(d => d.id === id); if (!d) return 'Den Drucker gibt es nicht mehr.';
    if (!S.produktFrei(p)) return 'Dieses Produkt musst du erst erforschen.';
    for (const x of alle ? s.drucker.filter(x => x.art === d.art) : [d]) {
      if (x.produkt === p) continue;
      if (x.aus) S.sammle(x.id);
      if (x.laeuft && !x.fehl) lagerPlus(DRUCKER[x.art].tech, PRODUKTE[x.produkt].kg);
      Object.assign(x, { produkt: p, fort: 0, laeuft: false, fehl: false });
    }
    return true;
  };
  const lagerPlus = (m, kg) => { s.lager[m] = Math.min(S.lagerMax(), s.lager[m] + kg); };
  S.sammle = (id, vonHand) => {
    const d = s.drucker.find(d => d.id === id); if (!d || !d.aus) return false;
    const n = d.aus; d.aus = 0;
    if (vonHand) { s.leben.hand++; zaehle('hand', 1); }
    verkaufe(d.produkt, n, S.platzPos(d.platz));
    return true;
  };
  S.repariere = id => {
    const d = s.drucker.find(d => d.id === id); if (!d || !d.fehl) return false;
    Object.assign(d, { fehl: false, laeuft: false, fort: 0 }); s.leben.fix++; zaehle('fix', 1);
    melde('repariert', { d });
    return true;
  };
  S.kaufeMaterial = (m, kg) => {
    kg = Math.min(kg, S.lagerMax() - s.lager[m]);
    if (kg < .01) return 'Das Lager ist voll.';
    const g = kostet(kg * S.kgPreis(m)); if (g !== true) return g;
    s.geld -= kg * S.kgPreis(m); s.lager[m] += kg;
    return true;
  };
  S.forsche = id => {
    const f = FORSCHUNG.find(f => f.id === id);
    if (lv(id) >= (f.max || 1)) return 'Schon fertig erforscht.';
    if (s.ruf < (f.ruf || 0)) return `Dafür brauchst du ${f.ruf} Ruf. Ruf bekommst du für Aufträge.`;
    const p = S.forschPreis(f), g = kostet(p); if (g !== true) return g;
    s.geld -= p; s.f[id] = lv(id) + 1;
    melde('erforscht', { f });
    return true;
  };
  S.stelleEin = art => {
    if (s.team.length >= ORTE[s.ort].team) return 'Hier ist kein Platz für mehr Leute.';
    if (TEAM[art].max && s.team.filter(w => w.art === art).length >= TEAM[art].max) return 'Davon brauchst du nur einen.';
    const p = S.teamPreis(art), g = kostet(p); if (g !== true) return g;
    s.geld -= p;
    const r = S.raum();
    s.team.push({ id: s.naechsteId++, art, x: r.dock.x, z: r.dock.z + .2, weg: [], ziel: null, last: {}, t: 0 });
    return true;
  };
  S.entlasse = art => {
    const w = s.team.filter(w => w.art === art).pop(); if (!w) return 'Da ist niemand.';
    liefere(w); s.team.splice(s.team.indexOf(w), 1);
    return true;
  };
  S.ziehUm = () => {
    const o = ORTE[s.ort + 1]; if (!o) return 'Größer geht es nicht.';
    if (s.ruf < o.ruf) return `Dafür brauchst du ${o.ruf} Ruf. Ruf bekommst du für Aufträge.`;
    const g = kostet(o.preis); if (g !== true) return g;
    s.geld -= o.preis; s.ort++;
    const r = S.raum();
    s.team.forEach((w, i) => { w.x = r.dock.x; w.z = r.dock.z - i * .5; w.weg = []; w.ziel = null; });
    melde('umzug', {});
    return true;
  };
  S.eroeffne = () => {
    const f = FILIALEN[s.filialen]; if (!f) return 'Dein Imperium ist vollständig.';
    if (s.ort < 3) return 'Filialen gibt es erst, wenn du eine Fabrik hast.';
    const g = kostet(f.preis); if (g !== true) return g;
    s.geld -= f.preis; s.filialen++;
    if (s.filialen === FILIALEN.length && !s.gewonnen) { s.gewonnen = true; melde('gewonnen'); }
    else melde('filiale', { f });
    return true;
  };
  S.nimmAn = id => {
    const a = s.angebote.find(a => a.id === id); if (!a) return 'Dieses Angebot ist abgelaufen.';
    if (s.auftraege.length >= 3) return 'Du kannst höchstens drei Aufträge gleichzeitig annehmen.';
    s.angebote.splice(s.angebote.indexOf(a), 1);
    a.rest = a.frist; s.auftraege.push(a);
    return true;
  };
  S.lehneAb = id => { s.angebote = s.angebote.filter(a => a.id !== id); return true; };

  function neuesAngebot() {
    const techs = new Set(s.drucker.map(d => DRUCKER[d.art].tech));
    const p = wahl(Object.keys(PRODUKTE).filter(p => S.produktFrei(p) && techs.has(PRODUKTE[p].tech)));
    const rate = s.drucker.filter(d => DRUCKER[d.art].tech === PRODUKTE[p].tech).reduce((a, d) => a + S.tempo(d), 0) / PRODUKTE[p].zeit;
    const n = Math.max(3, Math.round(rate * rnd(25, 60)));
    const a = { id: s.naechsteId++, p, n, da: 0, kunde: wahl(KUNDEN), frist: Math.round((n / rate * 2 + 60) / 10) * 10, bis: 100,
      lohn: Math.round(n * S.grundpreis(p) * rnd(1.5, 2) / 5) * 5, ruf: [3, 5, 8, 12][s.ort] + Math.round(rnd(0, 2)) };
    a.ruf = Math.round(a.ruf * (1 + bonus('ruf') + .2 * pat('ruf')));
    if (s.ort && Math.random() < .16) { a.gross = true; a.n = Math.round(a.n * 2.2); a.lohn = Math.round(a.lohn * 3.6 / 5) * 5; a.ruf *= 3; a.frist = Math.round(a.frist * 1.9 / 10) * 10; }
    s.angebote.push(a);
    melde('angebot', { a });
  }

  // ---- Team
  function geh(w, x, z) {
    const g = S.raum().gang;
    w.weg = Math.abs(w.z - z) > .4 ? [[g, w.z], [g, z], [x, z]] : [[x, z]];
  }
  const traegt = w => Object.values(w.last).reduce((a, b) => a + b, 0);
  function liefere(w) {
    for (const p in w.last) verkaufe(p, w.last[p], S.raum().dock);
    w.last = {};
  }
  function arbeite(w, dt) {
    if (w.weg.length) {
      let rest = dt * 3 * (w.art === 'pack' ? 1 + .15 * lv('wagen') : 1.2) * (1 + bonus('team')) * (s.aktiv.team ? 2 : 1);
      while (rest > 0 && w.weg.length) {
        const [x, z] = w.weg[0], dx = x - w.x, dz = z - w.z, l = Math.hypot(dx, dz);
        if (l <= rest) { w.x = x; w.z = z; w.weg.shift(); rest -= l; }
        else { w.x += dx / l * rest; w.z += dz / l * rest; w.dir = Math.atan2(dx, dz); rest = 0; }
      }
      return;
    }
    if (w.t > 0) { w.t -= dt; return; }
    const d = w.ziel && s.drucker.find(d => d.id === w.ziel);
    const vergeben = new Set(s.team.map(x => x !== w && x.ziel).filter(Boolean));
    if (w.art === 'pack') {
      const max = 10 + 8 * lv('wagen');
      if (w.ziel === 'dock') { liefere(w); w.ziel = null; w.t = .3; return; }
      if (d) {
        const n = Math.min(d.aus, max - traegt(w));
        if (n > 0) { d.aus -= n; w.last[d.produkt] = (w.last[d.produkt] || 0) + n; w.t = .35; w.dir = Math.PI; }
        w.ziel = null; return;
      }
      const naechster = traegt(w) < max && s.drucker.filter(d => d.aus && !vergeben.has(d.id)).sort((a, b) => b.aus - a.aus)[0];
      if (naechster) { zu(w, naechster); return; }
      if (traegt(w)) { const k = S.raum().dock; w.ziel = 'dock'; geh(w, k.x, k.z); }
      else w.ziel = null;
    } else if (w.art === 'buero') {
      w.t = 2;
      const laeuft = new Set(s.drucker.map(d => d.produkt)), a = s.auftraege.length < 3 && s.angebote.filter(a => laeuft.has(a.p)).sort((a, b) => b.ruf - a.ruf)[0];
      if (a) { S.nimmAn(a.id); melde('disponent', { a }); }
    } else {
      if (d) {
        if (d.fehl && !w.schraubt) { w.schraubt = true; w.t = 2; w.dir = Math.PI; return; }
        if (d.fehl) S.repariere(d.id);
        w.schraubt = false; w.ziel = null; return;
      }
      w.ziel = null; w.schraubt = false;
      const k = s.drucker.find(d => d.fehl && !vergeben.has(d.id));
      if (k) zu(w, k);
    }
  }
  function zu(w, d) { const p = S.platzPos(d.platz); w.ziel = d.id; geh(w, p.x, p.z + 1.35); }

  // ---- Zeit
  S.schritt = dt => { while (dt > 0) { const h = Math.min(dt, .1); tick(h); dt -= h; } };
  let pruefe = 0;
  function tick(dt) {
    const tagVorher = S.tag();
    s.t += dt;
    const ablage = S.ablage();
    for (const d of s.drucker) {
      if (d.fehl) continue;
      const p = PRODUKTE[d.produkt];
      if (!d.laeuft) {
        d.leer = false;
        if (d.aus >= ablage) continue;
        if (s.lager[p.tech] < p.kg) { d.leer = true; continue; }
        s.lager[p.tech] -= p.kg;
        d.laeuft = true; d.fort = 0;
        d.fehlBei = s.stat.teile >= 12 && Math.random() < S.fehler(d) ? rnd(.25, .8) : 0;
      }
      d.fort += dt * S.tempo(d) / p.zeit;
      if (d.fehlBei && d.fort >= d.fehlBei) { d.fehl = true; s.stat.fehl++; melde('fehldruck', { d }); }
      else if (d.fort >= 1) { d.fort = 1; d.laeuft = false; d.aus++; melde('fertig', { d }); }
    }
    for (const w of s.team) arbeite(w, dt);
    for (const p in s.nachfrage) s.nachfrage[p] += (1 - s.nachfrage[p]) * ERHOLUNG * dt;
    if (s.filialen) einnahme(S.filialProS() * dt);
    for (const b in s.aktiv) if ((s.aktiv[b] -= dt) <= 0) delete s.aktiv[b];
    if (s.drohne) { if ((s.drohne.rest -= dt) <= 0) s.drohne = null; }
    else if ((s.bisDrohne -= dt) <= 0) { s.bisDrohne = rnd(90, 170); s.drohne = { rest: 28 }; melde('drohne'); }
    if (s.stat.teile >= 5 && s.aufgaben.length < 3) neueAufgabe();
    for (const a of s.aufgaben.filter(a => a.art === 'umsatz')) { if (a.ab == null) a.ab = s.stat.umsatz; a.da = s.stat.umsatz - a.ab; }
    for (const a of s.aufgaben.filter(a => a.da >= a.n)) {
      s.aufgaben.splice(s.aufgaben.indexOf(a), 1); s.geld += a.geld; s.ruf += a.ruf; if (a.booster) s.booster[a.booster]++; if (a.kapsel) s.kapseln++;
      s.leben.aufgaben++; melde('aufgabe', { a });
    }
    if (s.messe && (s.messe.rest -= dt) <= 0) {
      const m = s.messe, w = (s.stat.umsatz - m.ab) / m.ziel, i = MESSE.filter(x => w >= x.ab).length - 1; s.messe = null;
      if (i >= 0) { s.kapseln += MESSE[i].kapseln; if (i > 0) s.leben.silber++; if (i > 1) s.leben.gold++; }
      melde('messeEnde', { i });
    }
    if ((pruefe += dt) > 1) { pruefe = 0;
      STERNE.forEach((l, o) => { if (o <= s.ort) l.forEach((z, i) => { const k = o + '_' + i; if (!s.sterne[k] && z.wert(s) >= z.max) { s.sterne[k] = 1; s.kapseln++; melde('stern', { z, o }); } }); }); for (const e of ERFOLGE) if (!s.erfolge[e.id] && e.wert(s) >= e.max) { s.erfolge[e.id] = 1; melde('erfolg', { e }); } }

    for (const a of s.auftraege) a.rest -= dt;
    for (const a of s.auftraege.filter(a => a.rest <= 0)) { s.ruf = Math.max(0, s.ruf - 2); melde('auftragWeg', { a }); }
    s.auftraege = s.auftraege.filter(a => a.rest > 0);
    for (const a of s.angebote) a.bis -= dt;
    s.angebote = s.angebote.filter(a => a.bis > 0);
    if ((s.bisAngebot -= dt) <= 0) { s.bisAngebot = rnd(22, 40); if (s.angebote.length < 4) neuesAngebot(); }

    if (s.trend && (s.trend.rest -= dt) <= 0) s.trend = null;
    if (lv('auto')) for (const m in s.lager) {
      const max = S.lagerMax();
      if (s.lager[m] < max * .25 && s.drucker.some(d => DRUCKER[d.art].tech === m)) {
        const kg = Math.min(max * .4, Math.max(0, s.geld) / S.kgPreis(m));
        if (kg > .1) { s.geld -= kg * S.kgPreis(m); s.lager[m] += kg; }
      }
    }
    // Rettungsring: nie ohne Material und Geld festsitzen
    if (s.lager.pla < .02 && s.geld < 1.4 * TECH.pla.preis && !s.drucker.some(d => d.aus || d.laeuft)) { s.lager.pla += 1; melde('spende'); }

    if (S.tag() !== tagVorher) {
      const k = S.tageskosten(), bezahlt = Math.min(k.summe, Math.max(0, s.geld - 40));
      s.geld -= bezahlt;
      melde('tag', { bezahlt, k });
      for (const m in s.kurs) s.kurs[m] = Math.min(1.45, Math.max(.7, s.kurs[m] + rnd(-.18, .18)));
      if (S.tag() % 6 === 0 && s.stat.teile > 30) { s.messe = { rest: TAG, ab: s.stat.umsatz, ziel: Math.max(200, S.proMinute() * TAG / 60) }; melde('messe'); }
      if (S.tag() % 2 === 1) {
        const p = wahl(Object.keys(PRODUKTE).filter(S.produktFrei));
        s.trend = { p, rest: 75 }; melde('trend', { p });
      }
    }
    const z = ZIELE[s.ziel];
    if (z && z.ok(s)) { s.ziel++; s.geld += z.geld; melde('ziel', { z }); }
  }
  // Gutschrift für die Zeit, in der das Spiel zu war: anfangs höchstens zwei Stunden und 40 % des Tempos
  S.offline = sek => {
    sek = Math.min(7200 * (1 + pat('offline')), sek);
    if (sek < 60 || !s.team.length) return 0;
    const b = Math.max(0, S.proMinute() / 60 - S.tageskosten().summe / TAG) * sek * (.4 + .12 * pat('offline'));
    s.geld += b; return b;
  };

  Object.assign(S, { TECH, PRODUKTE, DRUCKER, ORTE, FORSCHUNG, TEAM, FILIALEN, ZIELE, DEKO, BOOSTER, PATENTE, MEISTER, ERFOLGE, FARBEN, PROBE, SERIE, FIGUREN, SELTEN, STERNE, MESSE, TAG, proFiliale: filialProS });
  root.Sim = S;
  if (typeof module !== 'undefined') module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);

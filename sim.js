// Spiellogik ohne Grafik. Läuft im Browser (window.Sim) und in Node (Tests).
(function (root) {
  const TECH = {
    pla:    { n: 'Filament',     preis: 20,  farbe: '#ff5a1f' },
    harz:   { n: 'Harz',         preis: 45,  farbe: '#8a4fd0' },
    pulver: { n: 'Nylonpulver',  preis: 70,  farbe: '#e9edf2' },
    metall: { n: 'Metallpulver', preis: 180, farbe: '#8996a6' },
  };
  // Filamente für alle Drucker mit tech 'pla'. preis: €/kg, wert: Faktor auf den Teilepreis, tempo: Faktor aufs Drucktempo,
  // raum: nötiger Bauraum (0 offen, 1 geschlossen, 2 beheizt, 3 Hochtemperatur), feucht: Risiko ohne Trockner,
  // hart: braucht eine gehärtete Düse, voll: schnellstes erlaubtes Profil. Temperaturen sind übliche Richtwerte.
  const FILAMENTE = {
    pla:  { n: 'PLA',   preis: 20,  farbe: '#ff5a1f', wert: 1,    tempo: 1,   raum: 0, feucht: 0,   voll: 3, duese: '200–220', bett: '60', kammer: '', plus: 'einfach, günstig, schnell', minus: 'wird ab etwa 55 °C weich', info: 'Das Filament für den Einstieg. Druckt auf jedem Gerät.' },
    petg: { n: 'PETG',  preis: 26,  farbe: '#22b8cf', wert: 1.3,  tempo: .9,  raum: 0, feucht: .02, voll: 2, duese: '230–250', bett: '80', kammer: '', plus: 'zäh, wasserfest', minus: 'zieht gern feine Fäden', info: 'Robuster als PLA und trotzdem ohne Gehäuse druckbar.' },
    tpu:  { n: 'TPU',   preis: 38,  farbe: '#f27ba5', wert: 1.6,  tempo: .7,  raum: 0, feucht: .05, voll: 1, duese: '220–240', bett: '50', kammer: '', plus: 'flexibel wie Gummi', minus: 'verträgt kein hohes Tempo', info: 'Biegsam. Bei zu viel Tempo staucht es sich vor der Düse.' },
    asa:  { n: 'ASA',   preis: 34,  farbe: '#3f9d57', wert: 1.55, tempo: .9,  raum: 1, feucht: .02, voll: 3, duese: '240–260', bett: '100', kammer: '', plus: 'wetterfest, hält Sonne und Hitze aus', minus: 'verzieht sich bei Zugluft', info: 'Der Verwandte von ABS für draußen. Braucht ein Gehäuse.' },
    pc:   { n: 'PC',    preis: 55,  farbe: '#4f6bd8', wert: 1.95, tempo: .75, raum: 2, feucht: .06, voll: 2, duese: '270–290', bett: '110', kammer: '60', plus: 'schlagfest, hitzebeständig', minus: 'löst sich ohne Wärme vom Bett', info: 'Polycarbonat. Gelingt sicher erst mit beheiztem Bauraum.' },
    pacf: { n: 'PA-CF', preis: 95,  farbe: '#8a94a8', teil: '#3a4252', wert: 2.3,  tempo: .7,  raum: 1, feucht: .14, voll: 2, hart: true, duese: '280–300', bett: '100', kammer: '', plus: 'steif, leicht, sehr stabil', minus: 'zieht Wasser, schleift Messingdüsen ab', info: 'Nylon mit Kohlefaser. Trocken lagern und mit gehärteter Düse drucken.' },
    holz: { n: 'Holz',  preis: 32,  farbe: '#a8743f', wert: 1.35, tempo: .8,  raum: 0, feucht: .03, voll: 1, duese: '190–220', bett: '60', kammer: '', plus: 'sieht aus und riecht wie Holz', minus: 'verstopft bei Hektik die Düse', info: 'PLA mit feinen Holzfasern. Lässt sich schleifen und beizen.' },
    glitzer: { n: 'Glitzer', preis: 30, farbe: '#b46be0', wert: 1.25, tempo: .95, raum: 0, feucht: 0, voll: 2, duese: '205–225', bett: '60', kammer: '', plus: 'funkelt und versteckt Schichten', minus: 'etwas spröder als PLA', info: 'PLA mit Glitzerpartikeln. Verzeiht viel und verkauft sich gut.' },
    leucht: { n: 'Leucht', preis: 44, farbe: '#9be85a', wert: 1.6, tempo: .9, raum: 0, feucht: 0, voll: 2, hart: true, duese: '210–230', bett: '60', kammer: '', plus: 'leuchtet im Dunkeln nach', minus: 'schleift Messingdüsen ab', info: 'Die Leuchtpigmente sind hart wie Sand, deshalb besser mit gehärteter Düse.' },
    peek: { n: 'PEEK',  preis: 420, farbe: '#b98a4a', wert: 4,    tempo: .4,  raum: 3, feucht: .08, voll: 1, duese: '380–420', bett: '150', kammer: '120', plus: 'ersetzt oft Metall', minus: 'teuer und langsam', info: 'Hochleistungskunststoff für Luftfahrt und Medizin.' },
  };
  const STOFF = Object.assign({}, FILAMENTE, { harz: TECH.harz, pulver: TECH.pulver, metall: TECH.metall });
  const BAURAUM = ['offen', 'geschlossen', 'beheizt (60 °C)', 'Hochtemperatur (120 °C)'];
  // Druckprofile: dünne Schichten sehen besser aus, dicke und schnelle gehen öfter schief
  const PROFILE = [
    { n: 'Fein',     schicht: '0,12', tempo: .7,  wert: 1.35, haftung: .5, rasch: 0,   info: 'Glatte Oberfläche, bester Preis' },
    { n: 'Standard', schicht: '0,20', tempo: 1,   wert: 1,    haftung: 1,  rasch: 0,   info: 'Ausgewogen' },
    { n: 'Schnell',  schicht: '0,28', tempo: 1.3, wert: .86,  haftung: 1,  rasch: .04, info: 'Sichtbare Schichten' },
    { n: 'Vollgas',  schicht: '0,32', tempo: 1.7, wert: .7,   haftung: 1,  rasch: .14, info: 'Rau, und oft geht etwas schief' },
  ];
  // Nachrüsten je Drucker, Preis als Anteil am Kaufpreis
  const UMBAU = {
    gehaeuse: { n: 'Gehäuse',           anteil: .35, info: 'Hält Zugluft fern. Nötig für ASA und PA-CF.' },
    heizung:  { n: 'Bauraumheizung',    anteil: .8,  info: 'Hält 60 °C im Bauraum. Nötig für PC, braucht mehr Strom.' },
    duese:    { n: 'Gehärtete Düse',    anteil: .25, info: 'Hält Fasern wie in PA-CF stand.' },
  };
  // Warum ein Druck schiefging
  const GRUND = {
    haftung: { n: 'Schlechte Haftung', tipp: 'Das passiert ab und zu. Ausbau und Autokalibrierung helfen.' },
    warping: { n: 'Verzogen (Warping)', tipp: 'Das Teil ist zu schnell abgekühlt. Dieses Filament braucht einen wärmeren Bauraum.' },
    feucht:  { n: 'Feuchtes Filament', tipp: 'Wasser im Filament macht Blasen und Fäden. Erforsche den Filamenttrockner.' },
    duese:   { n: 'Düse abgeschliffen', tipp: 'Kohlefaser schleift Messing ab. Rüste eine gehärtete Düse nach.' },
    verschleiss: { n: 'Abgenutzt', tipp: 'Düse und Druckbett sind verschlissen. Eine Wartung hilft, Techniker machen das von selbst.' },
    temp:    { n: 'Falsche Temperatur', tipp: 'Schnelle Profile brauchen mehr Hitze, feine etwas weniger. Stell die Düse nach.' },
    tempo:   { n: 'Zu schnell gedruckt', tipp: 'Wähle ein langsameres Profil oder erforsche High-Flow-Düsen.' },
  };
  // Füllung im Teil und weitere Einstellungen je Drucker. Wie viel davon sichtbar ist, wählt man im Spiel (s.einst)
  const INFILL = [{ n: '10 %', kg: .8, wert: .92, tempo: 1.12 }, { n: '20 %', kg: 1, wert: 1, tempo: 1 }, { n: '50 %', kg: 1.4, wert: 1.18, tempo: .8 }];
  const PREISE = [{ n: 'Günstig', preis: .8, druck: .5 }, { n: 'Normal', preis: 1, druck: 1 }, { n: 'Teuer', preis: 1.25, druck: 1.9 }];
  const EINST = ['Einfach', 'Erweitert', 'Profi'];
  // passt: Filament, für das Kunden 20 % mehr zahlen. nur: geht ausschließlich mit diesen Filamenten
  // zeit: Sekunden bei Tempo 1, kg: Material, markt: Stück/s, bei denen der Preis auf die Hälfte fällt
  const PRODUKTE = {
    anhaenger: { n: 'Schlüsselanhänger', tech: 'pla',    zeit: 8,  kg: .02, preis: 14,    markt: 1.1, passt: 'tpu' },
    knopf:     { n: 'Ersatzknopf',       tech: 'pla',    zeit: 10, kg: .03, preis: 18,    markt: 1,  passt: 'petg' },
    haken:     { n: 'Wandhaken',         tech: 'pla',    zeit: 12, kg: .05, preis: 22,    markt: 1,  passt: 'petg' },
    ausstecher: { n: 'Ausstechform',     tech: 'pla',    zeit: 12, kg: .04, preis: 27,    markt: .9, passt: 'petg' },
    vogelhaus: { n: 'Vogelhaus',         tech: 'pla',    zeit: 24, kg: .25, preis: 64,    markt: .8, passt: 'asa' },
    topf:      { n: 'Blumentopf',        tech: 'pla',    zeit: 15, kg: .15, preis: 34,    markt: .9, passt: 'petg' },
    drache:    { n: 'Gelenkdrache',      tech: 'pla',    zeit: 26, kg: .2,  preis: 78,    markt: .8, passt: 'pla' },
    lampe:     { n: 'Lampenschirm',      tech: 'pla',    zeit: 42, kg: .4,  preis: 170,   markt: .6, passt: 'pc' },
    helm:      { n: 'Kostümhelm',        tech: 'pla',    zeit: 60, kg: .6,  preis: 330,   markt: .5, passt: 'asa' },
    huelle:    { n: 'Handyhülle',        tech: 'pla',    zeit: 14, kg: .04, preis: 48,    markt: .8,  nur: ['tpu'] },
    halter:    { n: 'Motorhalter',       tech: 'pla',    zeit: 48, kg: .35, preis: 250,   markt: .5,  nur: ['asa', 'pc', 'pacf', 'peek'], passt: 'pc' },
    greifer:   { n: 'Robotergreifer',    tech: 'pla',    zeit: 65, kg: .4,  preis: 430,   markt: .45, nur: ['pacf', 'peek'], passt: 'pacf' },
    pumpe:     { n: 'Pumpenrad',         tech: 'pla',    zeit: 70, kg: .25, preis: 1900,  markt: .3,  nur: ['peek'] },
    vase:      { n: 'Vase',              tech: 'pla',    zeit: 20, kg: .12, preis: 50,    markt: .8, passt: 'holz' },
    rakete:    { n: 'Modellrakete',      tech: 'pla',    zeit: 34, kg: .18, preis: 125,   markt: .7, passt: 'leucht' },
    dame:      { n: 'Schachdame',        tech: 'harz',   zeit: 18, kg: .05, preis: 165,   markt: .65 },
    turm:      { n: 'Schachturm',        tech: 'harz',   zeit: 20, kg: .06, preis: 190,   markt: .65 },
    kristall:  { n: 'Kristall',          tech: 'harz',   zeit: 34, kg: .09, preis: 470,   markt: .5 },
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
  // tempo = Teile im Verhältnis zum Krümel Mini, platte = Teile je Durchgang, stufe = Tempo je Ausbaustufe. Einfache Drucker gewinnen mehr durch Ausbau
  const DRUCKER = {
    mini:  { n: 'Krümel Mini',  tech: 'pla',    preis: 250,    tempo: 1, platte: 1, stufe: 0.35,   fehler: .05,  strom: 3,   raum: 0, max: 1, mms: 60, info: 'Kleiner Bettschubser. Billig, ehrlich, manchmal zickig.' },
    kern:  { n: 'Kern XY',      tech: 'pla',    preis: 1400,   tempo: 1.8, platte: 1, stufe: 0.28, fehler: .035, strom: 10,  raum: 1, max: 2, mms: 300, info: 'Geschlossen und schnell. Der Alleskönner.' },
    vier:  { n: 'Vierfarber',   tech: 'pla',    preis: 9500,   tempo: 3, platte: 2, stufe: 0.22,   fehler: .025, strom: 35,  raum: 1, max: 2, mms: 350, info: 'Vier Spulen und eine große Platte.' },
    band:  { n: 'Endlosband',   tech: 'pla',    preis: 75000,  tempo: 5, platte: 4, stufe: 0.15,  fehler: .02,  strom: 160, raum: 0, max: 1, mms: 250, info: 'Druckt schräg auf ein Förderband und hört nie auf.' },
    gross: { n: 'Goliath',      tech: 'pla',    preis: 3600,   tempo: 2.4, platte: 2, stufe: 0.25,   fehler: .035, strom: 18, raum: 0, max: 1, mms: 180, info: 'Riesiges offenes Druckbett. Viel Fläche fürs Geld, aber zugig.' },
    thermo: { n: 'Thermokern',  tech: 'pla',    preis: 24000,  tempo: 3.2, platte: 2, stufe: 0.2,   fehler: .02,  strom: 60, raum: 2, max: 2, mms: 400, info: 'Ab Werk mit beheiztem Bauraum. Macht PC und ASA zuverlässig.' },
    vulkan: { n: 'Vulkan HT',   tech: 'pla',    preis: 240000, tempo: 3, platte: 2, stufe: 0.2,   fehler: .02,  strom: 420, raum: 3, max: 3, mms: 300, hart: true, info: 'Hochtemperatur-Bauraum und gehärtete Düse. Der einzige Drucker für PEEK.' },
    harz:  { n: 'Harzwerk',     tech: 'harz',   preis: 3800,   tempo: 1, platte: 1, stufe: 0.35,   fehler: .04,  strom: 14,  info: 'Härtet Harz mit Licht aus. Für feine Details.' },
    harzxl: { n: 'Harzwerk XL', tech: 'harz',   preis: 55000,  tempo: 2.6, platte: 3, stufe: 0.2,   fehler: .025, strom: 90,  info: 'Zwei Türme, ein großes Harzbad.' },
    ofen:  { n: 'Pulverofen',   tech: 'pulver', preis: 26000,  tempo: 1, platte: 1, stufe: 0.35,   fehler: .03,  strom: 90,  info: 'Lasersintern ohne Stützstruktur.' },
    ofenxl: { n: 'Pulverstraße', tech: 'pulver', preis: 420000, tempo: 2.6, platte: 3, stufe: 0.2,  fehler: .02,  strom: 700, info: 'Bauraum im Kleiderschrankformat.' },
    laser: { n: 'Schmelzer M1', tech: 'metall', preis: 210000, tempo: 1, platte: 1, stufe: 0.35,   fehler: .03,  strom: 600, info: 'Schmilzt Metallpulver zu Bauteilen.' },
    arm:   { n: 'Schweißarm',   tech: 'metall', preis: 2600000, tempo: 2.6, platte: 2, stufe: 0.2,  fehler: .02,  strom: 4500, info: 'Ein Roboterarm schweißt Teile frei in den Raum.' },
  };
  const ORTE = [
    { n: 'Garage',    sp: 3, re: 2, preis: 0,      ruf: 0,   miete: 25,    lager: 10,  team: 2,  markt: 1 },
    { n: 'Werkstatt', sp: 4, re: 3, preis: 14000,  ruf: 22,  miete: 180,   lager: 40,  team: 4,  markt: 1.5 },
    { n: 'Halle',     sp: 6, re: 4, preis: 420000, ruf: 120, miete: 1500,  lager: 160, team: 8,  markt: 2.4 },
    { n: 'Fabrik',    sp: 8, re: 5, preis: 12000000, ruf: 340, miete: 11000, lager: 700, team: 14, markt: 4 },
  ];
  const FORSCHUNG = [
    { id: 'topf',    n: 'Blumentopf',       preis: 150,     ruf: 0,   info: 'Blumentopf und Ausstechform für Filamentdrucker.', produkt: 'topf', mit: ['ausstecher'] },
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
    { id: 'petg',    n: 'PETG',             preis: 450,     ruf: 2,   info: 'Zähes, wasserfestes Filament für jeden Drucker.', filament: 'petg' },
    { id: 'tpu',     n: 'TPU',              preis: 1500,    ruf: 9,   info: 'Biegsames Filament und die Handyhülle.', filament: 'tpu', produkt: 'huelle' },
    { id: 'gross',   n: 'Goliath',          preis: 2000,    ruf: 10,  info: 'Schaltet den großen offenen Drucker frei.', drucker: 'gross' },
    { id: 'asa',     n: 'ASA',              preis: 4200,    ruf: 17,  info: 'Wetterfestes Filament für geschlossene Drucker und der Motorhalter.', filament: 'asa', produkt: 'halter' },
    { id: 'pc',      n: 'PC',               preis: 18000,   ruf: 28,  info: 'Schlagfestes Filament für beheizte Bauräume.', filament: 'pc' },
    { id: 'thermo',  n: 'Thermokern',       preis: 26000,   ruf: 36,  info: 'Schaltet den Drucker mit beheiztem Bauraum frei.', drucker: 'thermo' },
    { id: 'pacf',    n: 'PA-CF',            preis: 70000,   ruf: 52,  info: 'Nylon mit Kohlefaser und der Robotergreifer.', filament: 'pacf', produkt: 'greifer' },
    { id: 'peek',    n: 'PEEK',             preis: 420000,  ruf: 110, info: 'Schaltet Vulkan HT, PEEK und das Pumpenrad frei.', drucker: 'vulkan', filament: 'peek', produkt: 'pumpe' },
    { id: 'vase',    n: 'Vase',             preis: 600,     ruf: 4,   info: 'Vase und Vogelhaus für Filamentdrucker.', produkt: 'vase', mit: ['vogelhaus'] },
    { id: 'holz',    n: 'Holzfilament',     preis: 1300,    ruf: 7,   info: 'PLA mit Holzfasern für jeden Drucker.', filament: 'holz' },
    { id: 'glitzer', n: 'Glitzerfilament',  preis: 2200,    ruf: 11,  info: 'Funkelt, ist einfach zu drucken und versteckt Schichten.', filament: 'glitzer' },
    { id: 'schach',  n: 'Schachfiguren',    preis: 7500,    ruf: 22,  info: 'Dame und Turm für Harzdrucker.', produkt: 'dame', mit: ['turm'] },
    { id: 'rakete',  n: 'Modellrakete',     preis: 9500,    ruf: 25,  info: 'Neues Produkt. Leuchtend verkauft sie sich am besten.', produkt: 'rakete' },
    { id: 'leucht',  n: 'Leuchtfilament',   preis: 14000,   ruf: 30,  info: 'Leuchtet im Dunkeln. Am besten mit gehärteter Düse.', filament: 'leucht' },
    { id: 'kristall', n: 'Kristall',        preis: 60000,   ruf: 48,  info: 'Neues Produkt für Harzdrucker.', produkt: 'kristall' },
    { id: 'bunt',    n: 'Mehrfarbdruck',    preis: 45000,   ruf: 44,  info: 'Der Vierfarber druckt auf Wunsch bunt: 35 % mehr Geld, etwas mehr Material und Zeit.', bild: 'vier' },
    { id: 'recycl',  n: 'Filamentrecycler', preis: 90000,   ruf: 65,  info: 'Fehldrucke werden geschreddert und zu neuem Filament. Vier Fünftel des Materials kommen zurück.', bild: 's_pla' },
    { id: 'wartung', n: 'Wartungsplan',     preis: 700,  mal: 4,   max: 3, info: 'Drucker nutzen sich ein Viertel langsamer ab.' },
    { id: 'trocken', n: 'Filamenttrockner', preis: 800,  mal: 5,   max: 3, info: 'Ein Drittel weniger Feuchtigkeit im Filament. Stufe 3 beseitigt sie ganz.' },
    { id: 'fluss',   n: 'High-Flow-Düsen',  preis: 1200, mal: 3.4, max: 4, info: 'Schnelle Profile machen ein Viertel weniger zusätzliche Fehldrucke.' },
    { id: 'strasse', n: 'Förderstraße',     preis: 60000,   ruf: 70,  info: 'Bänder hinter jeder Reihe bis zum Versand. Packer legen Teile direkt am Drucker aufs Band und laufen nicht mehr zum Versand. Teile vom Band bringen 12 % mehr.', bild: 'strasse' },
    { id: 'greif',   n: 'Greifarm',         preis: 9000,    ruf: 30,  info: 'Schaltet Roboterarm und Förderband frei. Sie räumen Nachbardrucker von selbst leer.', bild: 'greifarm' },
    { id: 'packm',   n: 'Verpackungsmaschine', preis: 15000, ruf: 36,  info: 'Schaltet eine Maschine für den Versandtisch frei. Sie packt ein, was deine Helfer bringen.', bild: 'packm' },
    { id: 'robo',    n: 'Fahrende Roboter', preis: 38000,   ruf: 50,  info: 'Schaltet kleine Roboter frei. Sie holen Teile an den Druckern ab und laden sich selbst auf.', bild: 'robo' },
    { id: 'schlange', n: 'Druckplan',       preis: 400,  mal: 50,  max: 3, info: 'Plane je Drucker, was er nacheinander druckt: 3 Drucke, ab Stufe 2 sechs. Ab Stufe 3 plant dein Disponent normale Aufträge selbst ein.' },
    { id: 'slicer',  n: 'Besserer Slicer',  preis: 350,  mal: 2.8, max: 8, info: 'Alle Drucker arbeiten 8 % schneller.' },
    { id: 'puffer',  n: 'Größere Ablage',   preis: 300,  mal: 3.5, max: 4, info: 'Jeder Drucker sammelt 4 Teile mehr, bevor er wartet.' },
    { id: 'kalib',   n: 'Autokalibrierung', preis: 450,  mal: 3.2, max: 5, info: 'Ein Viertel weniger Fehldrucke.' },
    { id: 'marke',   n: 'Onlineshop',       preis: 600,  mal: 3,   max: 7, info: 'Der Markt verträgt 40 % mehr Ware, bevor Preise fallen.' },
    { id: 'finish',  n: 'Nachbearbeitung',  preis: 900,  mal: 3.2, max: 7, info: 'Alle Teile verkaufen sich 12 % teurer.' },
    { id: 'auto',    n: 'Nachschub-Abo',    preis: 90000, ruf: 90, mal: 1,   max: 1, info: 'Material wird automatisch nachbestellt.' },
    { id: 'wagen',   n: 'Transportwagen',   preis: 1500, mal: 3,   max: 5, info: 'Packer laufen schneller und tragen 8 Teile mehr.' },
  ];
  // Greifarm mit Förderband: leert die Drucker links und rechts daneben. Zeiten in Sekunden, passend zur Animation in scene.js
  // Tüfteleien: kosten nur Splitter, gelten für immer und überstehen eine Neugründung. Ohne max endlos ausbaubar
  const TUEFTEL = {
    karte:  { n: 'Dankeskarten',       max: 3, info: '10 % mehr Ruf aus Aufträgen und Projekten.' },
    kern:   { n: 'Hohle Kerne',        max: 3, info: '5 % weniger Material für jedes Teil.' },
    hand:   { n: 'Liebevolle Details', max: 3, info: 'Projekte bringen 20 % mehr Geld.' },
    strom:  { n: 'Sparsame Netzteile', max: 3, info: '15 % weniger Stromkosten.' },
    schmelz: { n: 'Kapselschmelze',    max: 2, info: 'Jede doppelte Figur bringt 1 Splitter mehr.' },
    schliff: { n: 'Feinschliff',       info: 'Alle Teile verkaufen sich 1 % teurer. Endlos ausbaubar.' },
  }, PROJEKTSPLITTER = 2;
  const ARM = { n: 'Greifarm', preis: 1600, strom: 8, max: 3, nachbar: .1, hin: 2.25, her: 3.05, heim: 2.3, band: 7.2, info: 'Leert die Drucker links und rechts daneben und schickt die Teile übers Förderband in den Versand.' };
  // Roboter brauchen keinen Arbeitsplatz und keinen Lohn, nur Strom. Alle paar Fahrten müssen sie laden.
  const ROBO = { preis: 7000, mal: 2.2, strom: 14, traegt: 12, tempo: 2.4, weit: 70, max: [1, 2, 4, 6] };
  const PACKM = { preis: [6000, 70000, 1400000], je: .04 };
  const TEAM = {
    pack: { n: 'Packer',    preis: 700, mal: 1.7, lohn: 45, info: 'Holt fertige Teile ab und bringt sie zum Versand.' },
    tech: { n: 'Techniker', preis: 900, mal: 1.7,  lohn: 70, info: 'Behebt Fehldrucke.' },
    buero: { n: 'Disponent', preis: 45000, mal: 1,  lohn: 110, max: 1, info: 'Nimmt Aufträge an, für die gerade ein Drucker läuft. Wunschaufträge bleiben dir.' },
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
    pflanze:  { n: 'Werkstattpflanze', g: 1, preis: 400,   art: 'fehler',  wert: .05, info: '5 % weniger Fehldrucke' },
    poster:   { n: 'Raketenposter',    g: 1, preis: 900,   art: 'ruf',     wert: .1,  info: '10 % mehr Ruf aus Aufträgen' },
    kaffee:   { n: 'Kaffeemaschine',   g: 1, preis: 2000,  art: 'team',    wert: .15, info: 'Team ist 15 % schneller' },
    radio:    { n: 'Werkstattradio',   g: 1, preis: 5000,  art: 'tempo',   wert: .03, info: 'Drucker sind 3 % schneller' },
    katze:    { n: 'Werkstattkatze',   g: 3, preis: 12000, art: 'preis',   wert: .03, info: 'Teile verkaufen sich 3 % teurer' },
    neon:     { n: 'Leuchtschild',     g: 2, preis: 35000, art: 'markt',   wert: .1,  info: 'Der Markt verträgt 10 % mehr Ware' },
    automat:  { n: 'Spielautomat',     g: 2, preis: 90000, art: 'tempo',   wert: .05, info: 'Drucker sind 5 % schneller' },
    aquarium: { n: 'Aquarium',         g: 3, preis: 250000, art: 'fehler', wert: .15, info: '15 % weniger Fehldrucke' },
    kicker:   { n: 'Tischkicker',      g: 2, preis: 600000, art: 'team',   wert: .2,  info: 'Team ist 20 % schneller' },
    vitrine:  { n: 'Pokalvitrine',     g: 2, preis: 2e6,   art: 'preis',   wert: .06, info: 'Teile verkaufen sich 6 % teurer' },
    statue:   { n: 'Goldene Düse',     g: 3, preis: 12e6,  art: 'preis',   wert: .1,  info: 'Teile verkaufen sich 10 % teurer' },
    globus:   { n: 'Holo-Globus',      g: 3, preis: 40e6,  art: 'filiale', wert: .2,  info: 'Filialen verdienen 20 % mehr' },
    // Nur für die Gemütlichkeit
    teppich:  { n: 'Bunter Teppich',   g: 1, preis: 250 },
    uhr:      { n: 'Wanduhr',          g: 1, preis: 600 },
    stehlampe:{ n: 'Stehlampe',        g: 1, preis: 800 },
    sofa:     { n: 'Kuscheliges Sofa', g: 2, preis: 1500 },
    buecher:  { n: 'Bücherregal',      g: 2, preis: 3000 },
    lichter:  { n: 'Lichterkette',     g: 2, preis: 6000 },
    briefkasten: { n: 'Briefkasten',   g: 1, preis: 200, aussen: 1 },
    beet:     { n: 'Blumenbeet',       g: 1, preis: 350, aussen: 1 },
    bank:     { n: 'Gartenbank',       g: 1, preis: 700, aussen: 1 },
    laterne:  { n: 'Laterne',          g: 1, preis: 1800, aussen: 1 },
    baum:     { n: 'Apfelbaum',        g: 2, preis: 4500, aussen: 1 },
    schirm:   { n: 'Sonnenschirm mit Tisch', g: 2, preis: 15000, aussen: 1 },
    brunnen:  { n: 'Springbrunnen',    g: 4, preis: 120000, aussen: 1 },
  };
  // Anbauten links an der Werkstatt. Jeder Ort hat Platz für einen mehr als der vorige, drei Stufen je Raum, sie ziehen mit um.
  const ZIMMER = {
    lager: { n: 'Lagerraum',    je: .25, g: 1, preis: [2500, 60000, 1800000], info: w => `${w} % mehr Platz für Filament und fertige Teile` },
    pause: { n: 'Pausenraum',   je: .06, g: 2, preis: [3000, 75000, 2200000], info: w => `Team ist ${w} % schneller` },
    labor: { n: 'Labor',        je: .05, g: 1, preis: [5000, 110000, 3000000], info: w => `Forschung kostet ${w} % weniger` },
    laden: { n: 'Verkaufsladen', je: .04, g: 1, preis: [6000, 150000, 4000000], info: w => `Teile ohne Auftrag bringen ${w} % mehr` },
  };
  const ZT = 4, ZL = 4.2;   // Tiefe und Länge eines Anbaus
  const GEMUET = [[0, 'Noch etwas kahl'], [4, 'Ganz nett'], [10, 'Gemütlich'], [18, 'Richtig wohnlich'], [28, 'Wie zu Hause'], [40, 'Ein Lieblingsort']];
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
  const ROUTINE = [40, 150, 400, 1000, 2500];   // gedruckte Teile je Drucker; jede Stufe +5 % Tempo und 6 % weniger Fehldrucke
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
    { id: 'e2', n: 'Vollausstattung',    info: 'Kaufe alle zwölf Stücke mit Bonus', max: Object.values(DEKO).filter(d => d.art).length, wert: s => zaehl(s.deko, k => DEKO[k] && DEKO[k].art) },
    { id: 'q1', n: 'Fleißig',            info: 'Erledige 25 Aufgaben',          max: 25,    wert: s => s.leben.aufgaben },
    { id: 'n1', n: 'Neuanfang',          info: 'Gründe dein Imperium neu',      max: 1,     wert: s => s.neu },
    { id: 'n2', n: 'Seriengründer',      info: 'Gründe fünfmal neu',            max: 5,     wert: s => s.neu },
    { id: 'f1', n: 'Farbgefühl',         info: 'Finde 3 Lieblingsfarben',       max: 3,     wert: () => S.liebling() },
    { id: 'f2', n: 'Farbenlehre',        info: 'Finde alle Lieblingsfarben',    max: Object.keys(PRODUKTE).length, wert: () => S.liebling() },
    { id: 'k1', n: 'Sammelfieber',       info: 'Besitze 6 verschiedene Figuren', max: 6,    wert: s => zaehl(s.figuren) },
    { id: 'k2', n: 'Komplett',           info: 'Besitze alle Figuren',          max: Object.keys(FIGUREN).length, wert: s => zaehl(s.figuren) },
    { id: 'z1', n: 'Sternekoch',         info: 'Hol 6 Sterne in einem Durchgang', max: 6,   wert: s => zaehl(s.sterne) },
    { id: 'z2', n: 'Zwölf Sterne',       info: 'Hol alle 12 Sterne in einem Durchgang', max: 12, wert: s => zaehl(s.sterne) },
    { id: 'w1', n: 'Materialkunde',      info: 'Verkaufe Teile aus 4 verschiedenen Filamenten', max: 4, wert: s => zaehl(s.filamente) },
    { id: 'w2', n: 'Werkstoffprofi',     info: 'Verkaufe Teile aus 7 verschiedenen Filamenten', max: 7, wert: s => zaehl(s.filamente) },
    { id: 'p1', n: 'Feinschliff',        info: 'Verkaufe 200 Teile im Profil Fein', max: 200, wert: s => s.leben.fein },
    { id: 'p2', n: 'Bleifuß',            info: 'Verkaufe 1.000 Teile im Profil Vollgas', max: 1000, wert: s => s.leben.vollgas },
    { id: 'b1', n: 'Bastler',            info: 'Rüste 5 Drucker nach',            max: 5,     wert: s => s.leben.umbau },
    { id: 'ga', n: 'Hand in Hand',       info: 'Liefere 500 Teile per Greifarm', max: 500,   wert: s => s.leben.arm },
    { id: 'c1', n: 'Kunterbunt',         info: 'Verkaufe 300 mehrfarbige Teile', max: 300,   wert: s => s.leben.bunt },
    { id: 'c2', n: 'Aus alt mach neu',   info: 'Recycle 50 kg Fehldrucke',       max: 50,    wert: s => s.leben.recycelt },
    { id: 'c3', n: 'Gut gepflegt',       info: 'Mach 50-mal Wartung',             max: 50,    wert: s => s.leben.wartung },
    { id: 'c4', n: 'Kein Ende in Sicht', info: 'Schaffe Endlosauftrag Stufe 10', max: 10,    wert: s => s.leben.endlos },
    { id: 'c5', n: 'Wochenheld',         info: 'Schaffe alle Ziele einer Woche', max: 1,     wert: s => s.leben.wochen },
    { id: 'v1', n: 'Handschlag',         info: 'Erfülle 5 Firmenverträge',       max: 5,     wert: s => s.leben.vertraege },
    { id: 'v2', n: 'Lieblingsdruckerei', info: 'Bring einen Stammkunden auf Treuestufe 5', max: 5, wert: s => s.leben.treu },
    { id: 'v3', n: 'Krisenfest',         info: 'Entscheide 25 Ereignisse',       max: 25,    wert: s => s.leben.ereignisse },
    { id: 'v4', n: 'Platzhirsch',        info: 'Übernimm einen Rivalen',         max: 1,     wert: s => s.leben.gekauft },
    { id: 'v5', n: 'Alter Hase',         info: 'Bring jemanden im Team auf Stufe 5', max: 5, wert: s => Math.max(0, ...s.team.map(S.teamStufe)) },
    { id: 'l1', n: 'Alles im Fluss',     info: 'Liefere 2.000 Teile über die Förderstraße', max: 2000, wert: s => s.leben.strasse },
    { id: 'x1', n: 'Messegold',          info: 'Hol Gold auf der Maker-Messe',  max: 1,     wert: s => s.leben.gold },
    { id: 'w1', n: 'Wunscherfüller',     info: 'Erfülle 10 Wunschaufträge',     max: 10,    wert: s => s.leben.wunsch },
    { id: 'w2', n: 'Gedankenleser',      info: 'Erfülle 40 Wunschaufträge',     max: 40,    wert: s => s.leben.wunsch },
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
    { t: 'Gründe neu und sichere dir Patente (Betrieb, Patente)', ok: s => s.neu >= 1 || s.imp >= 1,    geld: 0 },
    { t: 'Schaffe Endlosauftrag Stufe 3 (Aufträge, Endlos)', ok: s => s.leben.endlos >= 3, geld: 2e7 },
    { t: 'Lass bunt drucken: Vierfarber, Mehrfarbdruck', ok: s => s.leben.bunt >= 1,      geld: 1e6 },
  ];
  const KUNDEN = ['Café Lötkolben', 'Baumarkt Nord', 'Spieleladen Würfelglück', 'Stadtgärtnerei', 'Praxis Dr. Zahn', 'Fahrradladen Kette',
    'Modellbauclub', 'Theater am Kanal', 'Robotik AG', 'Zirkus Fantasto', 'Werft Blohm', 'Institut für Raumfahrt'];
  // Wofür jemand bestellt. Steht klein am Auftrag.
  const ANLASS = {
    anhaenger: ['für den neuen Schlüsselkasten', 'als Namensschilder fürs Sommerfest'], knopf: ['weil der Herd seit Wochen ohne dasteht', 'für ein altes Radio'], haken: ['für die Garderobe im Flur', 'damit die Tassen endlich hängen'],
    ausstecher: ['für den Backnachmittag', 'für Plätzchen mit den Enkeln'], vogelhaus: ['für die Meisen im Hof', 'für den alten Apfelbaum'], topf: ['für die Setzlinge auf der Fensterbank', 'für Basilikum auf jedem Tisch'],
    drache: ['als Preise für die Tombola', 'für das Wartezimmer'], lampe: ['für warmes Licht am Abend', 'für die neue Leseecke'], helm: ['für das Ritterstück', 'für den Umzug im Februar'], huelle: ['weil schon wieder eine gebrochen ist', 'für die ganze Familie'],
    halter: ['damit der alte Roller wieder fährt', 'für das Lastenrad'], greifer: ['für den Roboter der Schul-AG', 'für die Sortieranlage'], pumpe: ['für den Brunnen im Park', 'für die Bewässerung'], vase: ['für die Tische im Gastraum', 'für Blumen vom Markt'],
    rakete: ['für den Startplatz auf der Wiese', 'für die Vitrine im Vereinsheim'], dame: ['weil immer genau die fehlt', 'für das Turnier'], turm: ['für das Brett im Park', 'für das Turnier'], kristall: ['für das Bühnenbild', 'für das Schaufenster'], figur: ['für die Spielrunde am Freitag', 'für ein selbst erfundenes Spiel'],
    schiene: ['damit alle wieder ruhig schlafen', 'für die Patienten dieser Woche'], ring: ['für eine Verlobung', 'für das Finale im dritten Akt'], zahnrad: ['für die alte Turmuhr', 'für die Mühle am Bach'], prothese: ['damit jemand wieder Gitarre spielen kann', 'für die Kinderklinik'],
    drohne: ['für die Suche in den Bergen', 'für die Vogelzählung'], turbine: ['für das kleine Wasserkraftwerk', 'für den Prüfstand'], gelenk: ['damit jemand wieder wandern kann', 'für die Klinik am Kanal'], duese: ['für den Wettersatelliten', 'für den ersten Testflug'],
  };
  // Projekte: jemand braucht ein paar verschiedene Teile für etwas Bestimmtes.
  // teile: [Produkt, Anzahl, wo es im Bild steht]. Nur hinten anhängen, Spielstände merken sich die Nummer.
  const PROJEKTE = [
    { n: 'Die Garderobe im Treppenhaus', wer: 'Frau Özdemir', t: 'Zwölf Parteien, und alle Jacken liegen auf dem Geländer.', danke: 'Seitdem bleiben die Leute wieder stehen und reden.', teile: [['haken', 4, 'wand'], ['anhaenger', 3, 'wand']], wand: 0xb9cbb5 },
    { n: 'Der alte Herd', wer: 'Mira', t: 'Er backt noch wunderbar, nur die Knöpfe sind längst weg.', danke: 'Der erste Kuchen war für dich. Er war leider zu schnell weg.', teile: [['knopf', 5, 'wand'], ['haken', 2, 'wand']], wand: 0xe8dcc0 },
    { n: 'Backtag in der Kita', wer: 'Selin', t: 'Zwanzig Kinder, ein Blech Teig und keine einzige Form.', danke: 'Überall Mehl. Es war der beste Tag des Jahres.', teile: [['ausstecher', 6, 'tisch'], ['anhaenger', 3, 'wand'], ['haken', 2, 'wand']], wand: 0xf3c9bd, tisch: 1 },
    { n: 'Kräuter auf dem Balkon', wer: 'Mira', t: 'Ich will Basilikum, Minze und eine Ausrede, draußen zu sitzen.', danke: 'Komm vorbei, es gibt Minztee.', teile: [['topf', 5, 'boden'], ['haken', 2, 'wand']], wand: 0xa9cfe0 },
    { n: 'Meisen im Hinterhof', wer: 'Frau Özdemir', t: 'Früher hat es hier im Frühling gezwitschert.', danke: 'Gestern ist das erste Paar eingezogen.', teile: [['vogelhaus', 3, 'wand'], ['topf', 3, 'boden']], wand: 0xb3cfae },
    { n: 'Drachenfest', wer: 'Jonas', t: 'Zum Geburtstag des Ladens soll auf jedem Tisch einer sitzen.', danke: 'Kein einziger ist dageblieben. Die Kinder haben alle adoptiert.', teile: [['drache', 5, 'tisch'], ['ausstecher', 3, 'tisch'], ['knopf', 2, 'boden']], wand: 0xcdbfe6, tisch: 1 },
    { n: 'Sommerterrasse im Café', wer: 'Mira', t: 'Abends soll man sitzen bleiben wollen.', danke: 'Letzte Nacht musste ich die Gäste nach Hause schicken.', teile: [['lampe', 3, 'wand'], ['vase', 3, 'tisch'], ['topf', 3, 'boden']], wand: 0x86a9c9, tisch: 1 },
    { n: 'Die Spielecke', wer: 'Jonas', t: 'Das große Schachbrett ist da, nur die Figuren fehlen.', danke: 'Zwei Rentner spielen seit Dienstag dieselbe Partie.', teile: [['dame', 2, 'tisch'], ['turm', 4, 'tisch'], ['figur', 4, 'boden']], wand: 0xd9c39a, tisch: 1 },
    { n: 'Raketentag der Schule', wer: 'Herr Lindner', t: 'Jede Klasse startet eine. Ich zähle rückwärts.', danke: 'Eine liegt noch auf dem Dach der Turnhalle.', teile: [['rakete', 5, 'boden'], ['anhaenger', 4, 'wand']], wand: 0x9cc7e6 },
    { n: 'Premiere am Kanal', wer: 'Selin', t: 'Drei Ritter, ein Geist und Licht, das flackert.', danke: 'Fünf Vorhänge! Der Geist hat geweint.', teile: [['helm', 3, 'boden'], ['lampe', 3, 'wand'], ['ausstecher', 2, 'tisch']], wand: 0x8a4a55, tisch: 1 },
    { n: 'Tonis Lastenrad', wer: 'Toni', t: 'Ein Rad, das Klaviere trägt. Fast. Mir fehlen noch Teile.', danke: 'Klavier geschafft. Die Treppe danach nicht.', teile: [['halter', 4, 'boden'], ['knopf', 3, 'tisch'], ['helm', 1, 'tisch']], wand: 0xa3b7c6, tisch: 1 },
    { n: 'Die Kristallhöhle', wer: 'Direktor Pavel', t: 'Die Besucher sollen vergessen, dass es ein Zelt ist.', danke: 'Ein Kind wollte nicht mehr hinaus. Ich verstehe es.', teile: [['kristall', 5, 'boden'], ['lampe', 2, 'wand']], wand: 0x4f4a80 },
    { n: 'Die Turmuhr', wer: 'Herr Lindner', t: 'Sie steht seit elf Jahren auf zehn nach vier.', danke: 'Die halbe Stadt stand da, als sie wieder schlug.', teile: [['zahnrad', 5, 'wand'], ['halter', 2, 'boden']], wand: 0xc2a888 },
    { n: 'Wieder zugreifen', wer: 'Dr. Zahn', t: 'Vier Menschen warten auf eine Hand, die passt.', danke: 'Eine davon hat mir heute Kaffee eingeschenkt.', teile: [['prothese', 4, 'tisch'], ['schiene', 3, 'tisch'], ['topf', 1, 'boden']], wand: 0xbfe0da, tisch: 1 },
    { n: 'Bergrettung', wer: 'Toni', t: 'Bei Nebel findet dich dort oben nur etwas, das fliegt.', danke: 'Erster Einsatz, ein Wanderer und sein Hund. Beide wohlauf.', teile: [['drohne', 3, 'boden'], ['helm', 3, 'wand']], wand: 0xa8bccb },
    { n: 'Wasser für das Dorf', wer: 'Frau Özdemir', t: 'Der Brunnen ist tief, und die Pumpe ist alt.', danke: 'Jetzt blüht es dort, wo vorher Staub war.', teile: [['pumpe', 2, 'tisch'], ['zahnrad', 3, 'wand'], ['topf', 4, 'boden']], wand: 0xe6c58f, tisch: 1 },
    { n: 'Der erste Schritt', wer: 'Dr. Zahn', t: 'Wer wieder laufen lernt, braucht etwas, worauf Verlass ist.', danke: 'Aus dem ersten Schritt ist ein Spaziergang geworden.', teile: [['gelenk', 4, 'tisch'], ['schiene', 2, 'tisch'], ['vase', 2, 'boden']], wand: 0xc6d8ec, tisch: 1 },
    { n: 'Zum Mond', wer: 'Herr Lindner', t: 'Ich habe mit Modellraketen angefangen. Jetzt wird es ernst.', danke: 'Von hier oben sieht man deine Werkstatt. Ganz bestimmt.', teile: [['duese', 3, 'boden'], ['turbine', 2, 'tisch'], ['rakete', 2, 'boden']], wand: 0x24345c, tisch: 1 },
  ];
  // Stammkunden: wer, was sie am liebsten bestellen und was sie dazu sagen. Namen stehen auch in KUNDEN.
  const STAMM = {
    'Café Lötkolben': { wer: 'Mira', mag: ['topf', 'vase', 'lampe', 'ausstecher'], satz: 'Auf jeden Tisch gehört etwas Gedrucktes.' },
    'Spieleladen Würfelglück': { wer: 'Jonas', mag: ['drache', 'dame', 'turm', 'figur'], satz: 'Meine Spielrunde wartet schon.' },
    'Stadtgärtnerei': { wer: 'Frau Özdemir', mag: ['topf', 'vase', 'vogelhaus'], satz: 'Die Setzlinge wachsen schneller als du druckst.' },
    'Fahrradladen Kette': { wer: 'Toni', mag: ['haken', 'knopf', 'halter', 'helm'], satz: 'Hauptsache, es hält.' },
    'Modellbauclub': { wer: 'Herr Lindner', mag: ['rakete', 'drache', 'zahnrad', 'drohne'], satz: 'Maßstab ist Ehrensache.' },
    'Theater am Kanal': { wer: 'Selin', mag: ['helm', 'lampe', 'ring'], satz: 'Premiere ist am Freitag!' },
    'Praxis Dr. Zahn': { wer: 'Dr. Zahn', mag: ['schiene', 'prothese', 'gelenk'], satz: 'Passgenau, bitte.' },
    'Zirkus Fantasto': { wer: 'Direktor Pavel', mag: ['rakete', 'helm', 'kristall'], satz: 'Es muss funkeln!' },
  };
  const TREUE = [2, 5, 10, 18, 30];            // erfüllte Aufträge je Treuestufe, jede bringt 5 % mehr Lohn
  const FIRMEN = ['Nordwerk Maschinenbau', 'Kranich Logistik', 'Helix Medizintechnik', 'Solaris Energie', 'Brücker Bahntechnik', 'Atlas Raumfahrt'];
  const RIVALEN = [{ n: 'Druckfix', farbe: '#2f6fd6', ziel: .3 }, { n: 'Schichtwerk', farbe: '#8a4fd0', ziel: .45 }, { n: 'PolyGigant', farbe: '#d93a3a', ziel: .7 }];
  const NAMEN = ['Alex', 'Kim', 'Robin', 'Sascha', 'Noa', 'Jona', 'Mika', 'Luca', 'Toni', 'Charlie', 'Sam', 'Bo', 'Nika', 'Eike', 'Jule', 'Emre', 'Lena', 'Yusuf', 'Ida', 'Pavel', 'Mei', 'Oskar', 'Zoe', 'Ben'];
  const TALENTE = {
    flink:   { n: 'Flink', info: '20 % schneller' },
    sparsam: { n: 'Genügsam', info: 'halber Lohn' },
    lernt:   { n: 'Wissbegierig', info: 'sammelt doppelt so viel Erfahrung' },
    stark:   { n: 'Kräftig', info: 'trägt 8 Teile mehr', nur: 'pack' },
    retter:  { n: 'Retter', info: 'rettet jeden zweiten Fehldruck', nur: 'tech' },
    charme:  { n: 'Charmant', info: '10 % mehr Ruf aus Aufträgen', nur: 'buero' },
  };
  const STUFEN = [60, 200, 500, 1200, 3000];   // Erfahrung je Stufe, jede macht 8 % schneller
  // Ereignisse: Entscheidungen mit Folgen. k = Kosten als Anteil an den Einnahmen je Minute. Die letzte Wahl gilt, wenn niemand entscheidet.
  const EREIGNISSE = {
    strom:    { n: 'Stromausfall', x: 'In der ganzen Straße ist der Strom weg.', wahl: [{ t: 'Notstrom mieten', k: .5, i: 'Alles läuft weiter.' }, { t: 'Abwarten', i: 'Alle Drucker stehen kurz still.' }] },
    viral:    { n: 'Viraler Trend', x: 'Ein Video mit deinem Produkt „{p}“ geht gerade um die Welt.', wahl: [{ t: 'Werbung schalten', k: .8, i: '60 % mehr für dieses Produkt, ziemlich lange.' }, { t: 'Einfach freuen', i: '60 % mehr, für kurze Zeit.' }] },
    star:     { n: 'Influencer fragt an', x: 'Jemand mit vielen Fans möchte deine Teile geschenkt haben und dafür über dich berichten.', wahl: [{ t: 'Paket schicken', k: .4, i: 'Bringt sicher Ruf.' }, { t: 'Absagen', i: 'Nichts passiert.' }] },
    posten:   { n: 'Restposten', x: 'Ein Händler räumt sein Lager und bietet dir {m} zum halben Preis an.', wahl: [{ t: 'Lager füllen', lager: true, i: 'Füllt dein Lager zum halben Preis, so weit das Geld reicht.' }, { t: 'Nein danke', i: 'Nichts passiert.' }] },
    steuer:   { n: 'Steuerprüfung', x: 'Das Finanzamt möchte deine Bücher sehen.', wahl: [{ t: 'Beratung bezahlen', k: .6, i: 'Die Prüfung geht sicher gut aus.' }, { t: 'Selbst machen', i: 'Halb so wild oder richtig teuer: Die Chance steht eins zu eins.' }] },
    feucht:   { n: 'Gewitterluft', x: 'Draußen gießt es, und die Feuchtigkeit zieht ins Filament.', wahl: [{ t: 'Entfeuchter mieten', k: .4, i: 'Nichts passiert.' }, { t: 'Fenster zu und hoffen', i: 'Eine Weile lang 12 % mehr Fehldrucke bei Filamentdruckern.' }] },
    schule:   { n: 'Schulklasse zu Besuch', x: 'Eine Klasse möchte sehen, wie 3D-Druck funktioniert.', wahl: [{ t: 'Führung geben', i: 'Bringt Ruf, aber dein Team macht so lange Pause.' }, { t: 'Heute nicht', i: 'Nichts passiert.' }] },
    abwerben: { n: 'Abwerbeversuch', x: '{r} bietet {w} einen neuen Job an.', wahl: [{ t: 'Bonus zahlen', k: .7, i: 'Bleibt und lernt dazu.' }, { t: 'Ziehen lassen', i: 'Du verlierst diese Person.' }] },
    kampf:    { n: 'Preiskampf', x: '{r} verkauft „{p}“ plötzlich unter Wert.', wahl: [{ t: 'Gegenwerbung', k: .8, i: 'Deine Kundschaft bleibt dir treu.' }, { t: 'Auf Qualität setzen', i: 'Klappt jedes zweite Mal und bringt dann Ruf.' }, { t: 'Aussitzen', i: 'Dieses Produkt bringt eine Weile 30 % weniger.' }] },
    praktikum: { n: 'Praktikum', x: '{w} möchte einen Tag lang mithelfen.', wahl: [{ t: 'An die Drucker', i: 'Alle Drucker werden gepflegt, aber ein Druck geht schief.' }, { t: 'Zu den Kunden', i: 'Bringt etwas Ruf.' }] },
  };
  // Gestaltung der Werkstatt, rein fürs Auge. Leer heißt: wie am jeweiligen Standort üblich
  const LOOK = {
    wand: { n: 'Wände', f: { creme: ['Creme', '#e9dcc4'], weiss: ['Weiß', '#f4f1ea'], salbei: ['Salbei', '#b9cbb0'], himmel: ['Himmel', '#a9cfe6'], koralle: ['Koralle', '#f0a58f'], nacht: ['Nacht', '#39465e'] } },
    muster: { n: 'Wandmuster', f: { holz: ['Holz', '#c08d5c'], ziegel: ['Ziegel', '#b9694f'], tapete: ['Tapete', '#e3d3b4'], punkte: ['Punkte', '#e3d3b4'] } },
    streif: { n: 'Streifen', f: { rot: ['Orange', '#ff6a2b'], tuerkis: ['Türkis', '#2f9c95'], blau: ['Blau', '#2f6fd6'], gelb: ['Gelb', '#ffc53d'], lila: ['Lila', '#8a4fd0'], rosa: ['Rosa', '#f27ba5'] } },
    boden: { n: 'Boden', f: { beton: ['Beton', '#aab4bd'], dielen: ['Dielen', '#c7a27a'], fliesen: ['Fliesen', '#dfe5ea'], schach: ['Schach', '#e9e4d8'], gruen: ['Werkgrün', '#7fa08c'], dunkel: ['Anthrazit', '#59636f'], kork: ['Kork', '#c99a6b'], teppich: ['Teppich', '#8fa6b8'] } },
  };
  const TAG = 90;
  // Grundtakt: eine echte Sekunde bei 1× sind RUHE Spielsekunden. Alle Zeiten hier sind Spielsekunden, ui.js rechnet für die Anzeige um.
  const RUHE = .5;

  const S = {};               // öffentliche Schnittstelle
  let s = null, hoerer = () => {};
  const rnd = (a, b) => a + Math.random() * (b - a);
  const wahl = a => a[Math.floor(Math.random() * a.length)];
  const melde = (art, d) => hoerer(art, d || {});

  const jeStoff = f => Object.fromEntries(Object.keys(STOFF).map(m => [m, f(m)]));
  S.neu = () => {
    s = {
      v: 1, geld: 320, ruf: 0, t: 0, ort: 0, naechsteId: 2, ziel: 0, filialen: 0, gewonnen: false,
      f: {}, lager: jeStoff(m => m === 'pla' ? 2 : 0), kurs: jeStoff(() => 1),
      nachfrage: {}, trend: null, drucker: [neuerDrucker('mini', 4, 1)], team: [], bots: [], packm: 0, angebote: [], auftraege: [], bisAngebot: 25,
      stat: { teile: 0, umsatz: 0, auftraege: 0, fehl: 0 }, kasse: [], zuletzt: Date.now(),
      tipps: {},   // schon gezeigte Tipps
      leben: { teile: 0, auftraege: 0, gross: 0, umsatz: 0, hand: 0, fix: 0, drohnen: 0, aufgaben: 0, silber: 0, gold: 0, fein: 0, vollgas: 0, umbau: 0, arm: 0, bunt: 0, recycelt: 0, wartung: 0, endlos: 0, wochen: 0, vertraege: 0, strasse: 0, ereignisse: 0, treu: 0, gekauft: 0, wunsch: 0, projekte: 0 }, arme: [],
      hart: 0, hartEcht: 0, minus: 0, einst: 0, preise: {}, endlos: 1, endlosPause: 0, imp: 0, woche: null,
      stamm: {}, vertraege: [], vertragAngebote: [], bisVertrag: 30, rivalen: RIVALEN.map((r, i) => ({ i, kraft: 40 * (i + 1) })), gekauft: 0, ereignis: null, bisEreignis: 200, strecke: [], dekoOrt: {}, look: {}, still: 0, teamPause: 0, feuchtZeit: 0, kampf: null, filamente: {},
      verkauft: {}, erfolge: {}, deko: {}, booster: { tempo: 1, preis: 0, team: 0 }, aktiv: {}, aufgaben: [], drohne: null, bisDrohne: 75,
      geschenk: { tag: '', n: 0 }, pat: {}, patente: 0, neu: 0, fertig: {}, vorrat: {}, selbst: {}, aufheben: 1, regal: 0, mode: null, bisWunsch: 20,
      farben: {}, probe: {}, entdeckt: {}, vorlieben: {}, figuren: {}, splitter: 0, kapseln: 1, sterne: {}, messe: null, projekt: null, werke: {}, tueftel: {}, zimmer: {}, post: [], gaeste: {}, feste: {}, tier: null,
    };
    for (const p in PRODUKTE) { s.nachfrage[p] = 1; s.vorlieben[p] = Object.keys(FARBEN).sort(() => Math.random() - .5).slice(0, 3); }
    s.drucker[0].fort = .55;
    s.drucker[0].laeuft = true;
    return s;
  };
  function neuerDrucker(art, platz, id) {
    return { id, art, platz, produkt: Object.keys(PRODUKTE).find(p => PRODUKTE[p].tech === DRUCKER[art].tech), fort: 0, laeuft: false, fehl: false, fehlBei: 0, leer: false, aus: 0, plan: [], jetzt: null, basis: null, st: 1, fil: DRUCKER[art].tech === 'pla' ? 'pla' : null, profil: 1, gh: 0, hz: 0, dh: 0, ...EINZEL };
  }
  const EINZEL = { farbe: '', zust: 1, inf: 1, stu: 0, bunt: 0, dt: 0, mm: 1 };
  S.lade = d => {
    const neu = S.neu();
    s = Object.assign(neu, d, { stat: Object.assign(neu.stat, d.stat), nachfrage: Object.assign(neu.nachfrage, d.nachfrage), lager: Object.assign(neu.lager, d.lager), kurs: Object.assign(neu.kurs, d.kurs), leben: Object.assign(neu.leben, d.leben), booster: Object.assign(neu.booster, d.booster), vorlieben: Object.assign(neu.vorlieben, d.vorlieben) });
    if (!d.leben) Object.assign(neu.leben, { teile: s.stat.teile, auftraege: s.stat.auftraege, umsatz: s.stat.umsatz });   // Stand aus der ersten Version
    s.drucker.forEach(x => { x.st = x.st || 1; if (x.profil == null) Object.assign(x, { profil: 1, gh: 0, hz: 0, dh: 0, fil: DRUCKER[x.art].tech === 'pla' ? 'pla' : null }); });
    // Früher galt eine Farbe für alle Drucker mit demselben Produkt
    const altF = s.farben || {}; s.drucker.forEach(x => { if (x.farbe == null) x.farbe = altF[x.produkt] || ''; });
    const neuF = {}; for (const k in s.fertig) { const t = k.split(':'); if (t.length < 5) { while (t.length < 4) t.push(''); t.push(altF[t[0]] || ''); } neuF[t.join(':')] = (neuF[t.join(':')] || 0) + s.fertig[k]; } s.fertig = neuF; s.farben = {};
    s.drucker.forEach(x => { for (const k in EINZEL) if (x[k] == null) x[k] = EINZEL[k]; });
    s.team.forEach(w => { w.ziel = null; w.weg = []; if (!w.name) person(w); }); s.bots.forEach(w => { w.ziel = null; w.weg = []; }); s.drucker.forEach(x => { x.plan = x.plan || []; });
    return s;
  };
  S.stand = () => s;
  S.beiEreignis = f => { hoerer = f; };

  // ---- abgeleitete Werte
  const lv = id => s.f[id] || 0;
  S.stufe = lv;
  const tf = id => s.tueftel[id] || 0;
  S.tueftel = tf; S.tueftelVoll = id => tf(id) >= (TUEFTEL[id].max || Infinity); S.tueftelPreis = id => TUEFTEL[id].max ? [3, 6, 10][tf(id)] : 4 + 2 * tf(id);
  S.tueftle = id => {
    if (S.tueftelVoll(id)) return 'Daran gibt es nichts mehr zu verbessern.';
    const p = S.tueftelPreis(id); if (s.splitter < p) return `Dafür brauchst du ${p} Splitter. Es gibt sie für doppelte Figuren und fertige Projekte.`;
    s.splitter -= p; s.tueftel[id] = tf(id) + 1; return true;
  };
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
  const MODE = .15;
  S.MODE = MODE;
  // Ohne gewählte Farbe zählt, wie das Teil aussieht: erst das Filament, bei PLA und Harz das Produkt. Muss zu PF und FILAMENTE passen.
  const NATUR = { tpu: 'rosa', asa: 'gruen', pc: 'blau', glitzer: 'lila' }, NATURPLA = { lampe: 'gelb', helm: 'blau', rakete: 'rot', dame: 'weiss' };
  S.naturFarbe = (p, m) => (m && m !== 'pla' ? NATUR[m] : NATURPLA[p]) || '';
  S.farbeVon = (d, p = d.produkt, m = d.fil) => d.bunt ? '' : d.farbe || S.naturFarbe(p, m);      // bunte Teile haben keine einzelne Farbe
  const farbBonus = (p, f) => f ? (S.entdeckt(p, f) ? S.farbWert(p, f) : 0) + (s.mode && s.mode.f === f ? MODE : 0) : 0;
  S.serie = art => { const n = s.drucker.filter(d => d.art === art).length; let i = 0; while (i < SERIE.length && n >= SERIE[i]) i++; return i; };
  S.figurBonus = () => zaehl(s.figuren);
  S.kapselPreis = () => Math.round(Math.max(400, S.proMinute() * .6) / 10) * 10;
  S.meister = p => { const n = s.verkauft[p] || 0; let i = 0; while (i < MEISTER.length && n >= MEISTER[i]) i++; return i; };
  S.erfolgBonus = () => zaehl(s.erfolge) / 100;
  S.ablage = () => 6 + 4 * lv('puffer');
  // Dauerhafte Boni zählen zusammen, statt sich zu vervielfachen, sonst druckt am Ende alles in einer Sekunde
  S.tempo = d => DRUCKER[d.art].tempo * (1 + DRUCKER[d.art].stufe * (d.st - 1)) * (1 + .08 * lv('slicer') + bonus('tempo') + .05 * S.serie(d.art) + .1 * pat('tempo') + .05 * S.routine(d) + (S.armVon(d) ? ARM.nachbar : 0)) * (s.aktiv.tempo ? 2 : 1) * PROFILE[d.profil].tempo * (d.fil ? FILAMENTE[d.fil].tempo : 1) * INFILL[d.inf].tempo * (d.stu ? .92 : 1) * (d.bunt ? .8 : 1) * d.mm;
  // Eingespielt: Wer lange druckt, druckt besser. Geht beim Verkauf verloren
  S.routine = d => { let i = 0; while (i < ROUTINE.length && (d.teile || 0) >= ROUTINE[i]) i++; return i; };
  // ---- Einstellungen je Drucker
  S.kg = (d, p = d.produkt) => PRODUKTE[p].kg * INFILL[d.inf].kg * (d.stu ? 1.1 : 1) * (d.bunt ? 1.15 : 1) * (1 - .05 * tf('kern'));
  S.besteTemp = (d, pr = d.profil) => [-5, 0, 5, 10][pr] + (d.mm > 1.05 ? 5 : d.mm < .95 ? -5 : 0);
  // Zusätze am Stapel: b bunt, 0 oder 2 Füllung, t Temperatur genau getroffen
  S.zusatz = d => (d.bunt ? 'b' : '') + (d.inf === 1 ? '' : d.inf) + (d.fil && s.einst === 2 && d.dt === S.besteTemp(d) ? 't' : '');
  S.zusatzWert = (x = '') => (x.includes('b') ? 1.35 : 1) * (x.includes('0') ? INFILL[0].wert : x.includes('2') ? INFILL[2].wert : 1) * (x.includes('t') ? 1.03 : 1);
  S.wartungPreis = d => Math.max(5, Math.round(DRUCKER[d.art].preis * .03 * (1 - d.zust) / 5) * 5);
  // ---- Filament, Bauraum, Profil
  S.stoff = d => d.fil || DRUCKER[d.art].tech;
  S.bauraum = d => Math.max(DRUCKER[d.art].raum || 0, d.hz ? 2 : d.gh ? 1 : 0);
  S.gehaertet = d => !!(d.dh || DRUCKER[d.art].hart);
  S.filamentFrei = m => m === 'pla' || FORSCHUNG.some(f => f.filament === m && lv(f.id));
  S.wert = (p, m, pr = 1) => PROFILE[pr].wert * (FILAMENTE[m] ? FILAMENTE[m].wert * (PRODUKTE[p].passt === m ? 1.2 : 1) : 1);
  // Eine Bauraumstufe zu wenig geht, ist aber riskant. Zwei Stufen gehen gar nicht.
  S.kannFilament = (d, m) => {
    if (DRUCKER[d.art].tech !== 'pla') return 'Dieser Drucker nutzt kein Filament.';
    if (!S.filamentFrei(m)) return `${FILAMENTE[m].n} musst du erst erforschen.`;
    if (FILAMENTE[m].raum > 2 && S.bauraum(d) < 3) return `${FILAMENTE[m].n} geht nur im Vulkan HT.`;
    if (FILAMENTE[m].raum - S.bauraum(d) > 1) return `${FILAMENTE[m].n} braucht mindestens ein Gehäuse, besser einen beheizten Bauraum.`;
    return true;
  };
  S.filamenteFuer = (d, p) => (PRODUKTE[p].nur || Object.keys(FILAMENTE)).filter(m => S.kannFilament(d, m) === true);
  S.kannProdukt = (d, p) => {
    if (!S.produktFrei(p)) return 'Dieses Produkt musst du erst erforschen.';
    if (PRODUKTE[p].tech !== DRUCKER[d.art].tech) return 'Dieser Drucker kann das nicht drucken.';
    if (PRODUKTE[p].nur && !S.filamenteFuer(d, p).length) return `${PRODUKTE[p].n} braucht ${PRODUKTE[p].nur.map(m => FILAMENTE[m].n).join(' oder ')}. Das schafft dieser Drucker noch nicht.`;
    return true;
  };
  // Fehlerrisiko, aufgeteilt nach Ursache
  S.risiko = (d, m = d.fil, pr = d.profil) => {
    const F = FILAMENTE[m], grund = DRUCKER[d.art].fehler * Math.pow(.75, lv('kalib')) * Math.pow(.85, d.st - 1) * (1 - .06 * S.routine(d)) * (1 - bonus('fehler'));
    const r = { haftung: grund * PROFILE[pr].haftung, tempo: PROFILE[pr].rasch * Math.pow(.75, lv('fluss')), warping: 0, feucht: 0, duese: 0, verschleiss: .25 * Math.max(0, .5 - d.zust) * 2, temp: 0 };
    if (d.stu) r.haftung *= .35;
    if (d.fil) { r.tempo += Math.max(0, d.mm - 1) * .3; if (s.einst === 2) { const ab = Math.abs(d.dt - S.besteTemp(d, pr)); r.temp = ab * .006; if (!ab) r.haftung *= .8; } }
    if (s.hart) r.haftung *= 1.3;
    if (F) { r.warping = .28 * Math.max(0, F.raum - S.bauraum(d)); r.feucht = F.feucht * (1 - lv('trocken') / 3); r.duese = F.hart && !S.gehaertet(d) ? .15 : 0; if (s.feuchtZeit > 0) r.feucht += .12; }
    if (!s.hart) for (const g in r) r[g] *= .6;
    return r;
  };
  S.fehler = (d, m, pr) => Math.min(.85, Object.values(S.risiko(d, m, pr)).reduce((a, b) => a + b, 0));
  S.umbauPreis = (d, u) => Math.round(DRUCKER[d.art].preis * UMBAU[u].anteil / 10) * 10;
  // null: nicht möglich oder ab Werk dabei
  S.umbauDa = (d, u) => { const D = DRUCKER[d.art]; if (D.tech !== 'pla') return null; if (u === 'duese') return D.hart ? null : !!d.dh; const z = u === 'gehaeuse' ? 1 : 2; return D.raum >= z || D.max < z ? null : !!(z === 1 ? d.gh : d.hz); };
  S.strom = d => DRUCKER[d.art].strom * (d.hz ? 1.5 : 1);
  // ---- Greifarme
  const nebenan = (a, b) => { const sp = ORTE[s.ort].sp; return Math.abs(a - b) === 1 && Math.floor(a / sp) === Math.floor(b / sp); };
  S.nachbarn = g => s.drucker.filter(d => nebenan(d.platz, g.platz));
  S.armVon = d => s.arme.find(g => nebenan(d.platz, g.platz));
  S.armTempo = g => 1 + .5 * (g.st - 1);
  S.armPreis = () => Math.round(ARM.preis * Math.pow(1.5, s.arme.length) / 10) * 10;
  S.armStufenPreis = g => g.st >= ARM.max ? 0 : 3000 * Math.pow(5, g.st - 1);
  S.armErstattung = g => Math.round((ARM.preis + (g.st > 1 ? 3000 : 0) + (g.st > 2 ? 15000 : 0)) / 2);
  S.belegt = () => new Set([...s.drucker, ...s.arme].map(x => x.platz));
  S.plaetze = () => ORTE[s.ort].sp * ORTE[s.ort].re;
  S.lagerMax = () => Math.round(ORTE[s.ort].lager * (1 + zi('lager')));
  // ---- Räume und Gemütlichkeit
  const zi = id => (s.zimmer[id] || 0) * ZIMMER[id].je;
  S.zimmerPreis = id => ZIMMER[id].preis[s.zimmer[id] || 0];
  S.zimmerPlatz = () => s.ort + 1 - zaehl(s.zimmer);
  S.zimmerInfo = (id, st) => ZIMMER[id].info(Math.round(ZIMMER[id].je * st * 100));
  // Wo die Räume stehen: von hinten nach vorn in der Reihenfolge, in der sie gebaut wurden
  S.zimmerOrt = () => { const r = S.raum(); return Object.keys(s.zimmer).filter(id => ZIMMER[id]).map((id, i) => ({ id, st: s.zimmer[id], x: r.x0 - ZT / 2, z: r.z0 + ZL * (i + .5) })); };
  S.gemuetPunkte = () => Object.keys(s.deko).reduce((a, k) => a + (DEKO[k] ? DEKO[k].g : 0), 0) + Object.keys(s.zimmer).reduce((a, k) => a + (ZIMMER[k] ? ZIMMER[k].g * s.zimmer[k] : 0), 0) + (S.tierDa() ? 3 : 0);
  S.gemuet = () => { const p = S.gemuetPunkte(); return GEMUET.filter(g => p >= g[0]).length - 1; };
  const gemuetNeu = tu => { const v = S.gemuet(); tu(); if (S.gemuet() > v) melde('gemuet', { st: S.gemuet() }); };
  S.baueZimmer = id => {
    const st = s.zimmer[id] || 0; if (!ZIMMER[id]) return 'Das gibt es nicht.'; if (st >= 3) return 'Dieser Raum ist fertig ausgebaut.';
    if (!st && S.zimmerPlatz() < 1) return 'Hier ist kein Platz mehr für einen neuen Raum. Am nächsten Standort geht einer mehr.';
    const p = S.zimmerPreis(id), g = kostet(p); if (g !== true) return g;
    gemuetNeu(() => { s.geld -= p; s.zimmer[id] = st + 1; melde('zimmer', { id, st: st + 1 }); }); return true;
  };
  S.produktFrei = p => ['anhaenger', 'knopf', 'haken'].includes(p) || FORSCHUNG.some(f => (f.produkt === p || (f.mit && f.mit.includes(p))) && lv(f.id));
  S.druckerFrei = a => a === 'mini' || FORSCHUNG.some(f => f.drucker === a && lv(f.id));
  S.grundpreis = p => PRODUKTE[p].preis * (1 + .12 * lv('finish')) * (1 + .04 * S.meister(p)) * (1 + bonus('preis') + S.erfolgBonus()) * (1 + .15 * pat('preis')) * (s.hart ? .88 : 1) * (1 + .03 * s.gekauft) * (S.anteil() >= .5 ? 1.05 : 1);
  // Wer Verschiedenes druckt, verkauft besser: 3 % je weiterem Produkt, höchstens 15 %
  S.sorten = () => new Set(s.drucker.map(d => d.produkt)).size;
  S.auswahl = () => .03 * Math.min(5, S.sorten() - 1);
  S.preisStufe = p => s.preise[p] == null ? 1 : s.preise[p];
  S.stueckpreis = (p, m, pr, x, f) => (1 + farbBonus(p, f)) * S.zusatzWert(x) * PREISE[S.preisStufe(p)].preis * S.wert(p, m, pr) * S.grundpreis(p) * s.nachfrage[p] * (1 + S.auswahl()) * (1 + .01 * tf('schliff')) * (s.trend && s.trend.p === p ? 1.6 : 1) * (s.kampf && s.kampf.p === p ? .7 : 1) * (s.aktiv.preis ? 1.5 : 1);
  S.kgPreis = m => STOFF[m].preis * s.kurs[m];
  S.forschPreis = f => Math.round(f.preis * Math.pow(f.mal || 1, f.max ? lv(f.id) : 0) * (1 - zi('labor')) / 10) * 10;
  S.teamPreis = a => Math.round(TEAM[a].preis * Math.pow(TEAM[a].mal, s.team.filter(w => w.art === a).length) / 10) * 10;
  S.lohn = a => TEAM[a].lohn * [1, 1.6, 4, 12][s.ort];
  S.tageskosten = () => {
    const strom = s.drucker.reduce((a, d) => a + S.strom(d), s.arme.length * ARM.strom + s.bots.length * ROBO.strom) * (1 - .15 * tf('strom')), lohn = s.team.reduce((a, w) => a + S.lohn(w.art) * (hat(w, 'sparsam') ? .5 : 1), 0);
    const h = s.hart ? 1.6 : 1, miete = ORTE[s.ort].miete * h;
    return { miete, strom: strom * h, lohn: lohn * h, summe: miete + (strom + lohn) * h };
  };
  S.proMinute = () => {
    const ab = s.t - 60;
    const z = s.kasse.reduce((a, k) => a + (k[0] > ab ? k[1] : 0), 0);
    return z / Math.min(60, Math.max(10, s.t)) * 60;
  };
  S.filialProS = () => FILIALEN.slice(0, s.filialen).reduce((a, f) => a + filialProS(f), 0) * (1 + .25 * s.imp);
  S.impPreis = () => 8e9 * Math.pow(2.3, s.imp);
  S.stufenPreis = d => d.st >= 5 ? 0 : Math.round(DRUCKER[d.art].preis * .6 * Math.pow(1.8, d.st - 1) / 10) * 10;
  S.boosterPreis = () => Math.round(Math.max(150, S.proMinute() * .4) / 10) * 10;
  S.patentGewinn = () => s.filialen ? Math.floor(Math.pow(s.stat.umsatz / 2e7, .4)) : 0;
  S.startgeld = () => 320 + (pat('start') ? 1000 * Math.pow(5, pat('start')) : 0);
  // Gemütlich (ohne „hart“): keine Fristen, keine Strafen, weniger Fehldrucke und Verschleiß
  S.gemuetlich = () => !s.hart;
  S.tag = () => Math.floor(s.t / TAG) + 1;

  // ---- Raumplan (auch von der Grafik genutzt)
  S.raum = (ort = s.ort) => {
    const o = ORTE[ort], gang = o.sp * 1.25 + .9, vorn = (o.re - 1) / 2 * 3.2 + 1.35;
    const x0 = -o.sp * 1.25 - 1, z0 = -o.re * 1.6 - 1, nz = zaehl(s.zimmer);
    return { links: nz ? x0 - ZT : x0, zende: z0 + nz * ZL, gang, dock: { x: gang + .3, z: vorn }, x0, x1: gang + 2.6, z0, z1: o.re * 1.6 + 1.1 };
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
  // Ein Stapel trägt Produkt, Filament und Profil im Namen, etwa 'topf:petg:1'
  const stapel = d => [d.produkt, d.fil || '', d.profil, S.zusatz(d), S.farbeVon(d)].join(':');
  const jeTeil = p => .5 * ERHOLUNG / (PRODUKTE[p].markt * ORTE[s.ort].markt * (1 + .4 * lv('marke')) * (1 + bonus('markt'))) * PREISE[S.preisStufe(p)].druck;   // so viel Nachfrage kostet ein verkauftes Teil
  function verkaufe(was, n, ort, mal = 1) {
    const teil = was.split(':'), [p, m, prText, zus, fa] = teil, pr = prText ? +prText : 1;
    if (FILAMENTE[m]) s.filamente[m] = (s.filamente[m] || 0) + n;
    if (pr === 0) s.leben.fein += n; else if (pr === 3) s.leben.vollgas += n;
    if (zus && zus.includes('b')) s.leben.bunt += n;
    let summe = 0, imAuftrag = 0, v;
    const vorher = S.meister(p);
    s.verkauft[p] = (s.verkauft[p] || 0) + n; s.leben.teile += n; zaehle('teile', n, p);
    const fk = p + ':' + fa;
    if (fa && !s.entdeckt[fk] && (s.probe[fk] = (s.probe[fk] || 0) + n) >= PROBE) { delete s.probe[fk]; s.entdeckt[fk] = 1; melde('farbe', { p, f: fa, wert: S.farbWert(p, fa) }); }
    for (let i = 0; i < n; i++) {
      const a = s.auftraege.filter(a => nimmt(a, teil)).sort((a, b) => genau(b) - genau(a) || a.rest - b.rest)[0];
      s.stat.teile++;
      if (a) {
        a.da++; imAuftrag++;
        if (a.da >= a.n) {
          s.auftraege.splice(s.auftraege.indexOf(a), 1);
          if (a.endlos) endlosFertig(a);
          if (a.wunsch) { s.kapseln++; s.leben.wunsch++; if (a.wunsch.g) s.gaeste[a.wunsch.g] = (s.gaeste[a.wunsch.g] || 0) + 1; }
          einnahme(a.lohn); s.ruf += a.ruf; s.stat.auftraege++; s.leben.auftraege++; if (STAMM[a.kunde]) { const t = S.treue(a.kunde); s.stamm[a.kunde] = (s.stamm[a.kunde] || 0) + 1; const t2 = S.treue(a.kunde); if (t2 > t) { s.leben.treu = Math.max(s.leben.treu, t2); melde('treue', { k: a.kunde, t: t2 }); } } if (a.gross) s.leben.gross++; zaehle('auftrag', 1);
          melde('auftragFertig', { a }); dankpost(a);
        }
      } else if (s.projekt && (v = s.projekt.teile.find(t => nimmt(t, teil)))) {
        imAuftrag++; v.da++; v.ton.push(zus && zus.includes('b') ? 'bunt' : fa || (m && m !== 'pla' ? m : ''));
        if (s.projekt.teile.every(t => t.da >= t.n)) projektFertig();
      } else if (s.tier && s.tier.teile && (v = s.tier.teile.find(t => nimmt(t, teil)))) {
        imAuftrag++; v.da++; v.f = fa || v.f; if (s.tier.teile.every(t => t.da >= t.n)) tierFertig();
      } else if ((v = s.vertraege.find(v => v.p === p && v.da < v.n))) { v.da++; imAuftrag++; }
      else {
        summe += S.stueckpreis(p, m, pr, zus, fa);
        s.nachfrage[p] = Math.max(.3, s.nachfrage[p] - jeTeil(p));
      }
    }
    summe *= mal * (1 + zi('laden')); if (summe) einnahme(summe);
    if (S.meister(p) > vorher) melde('meister', { p, st: S.meister(p) });
    melde('verkauf', { p, n, summe, imAuftrag, ort });
  }
  const ERHOLUNG = .02;

  // ---- Lager für fertige Teile. fertig: Stapel (Produkt:Filament:Profil:Zusatz) -> Anzahl, vorrat: Produkt -> Stufe in VORRAT
  const VORRAT = [0, .1, .25, .5, 1], REGAL = [80, 300, 1200, 5000], REGALPREIS = [200, 3000, 60000, 1500000];
  S.VORRAT = VORRAT; S.REGALSTUFEN = 3;
  S.fertigMax = () => Math.round(REGAL[s.ort] * (1 + .5 * s.regal) * (1 + zi('lager')));
  S.fertigVon = (p, m) => Object.entries(s.fertig).reduce((a, [k, n]) => { const t = k.split(':'); return a + ((!p || t[0] === p) && (!m || t[1] === m) ? n : 0); }, 0);
  // selbst: Produkt -> 1, wenn ein Auftrag fertig ist und der Drucker einfach weiterläuft. Dann füllt sich die kleinste Vorratsstufe von allein. -1 heißt: abgewählt
  S.vorratStufe = p => s.vorrat[p] || (s.aufheben && s.selbst[p] > 0 ? 1 : 0);
  S.vorratZiel = (p, i = S.vorratStufe(p)) => Math.round(S.fertigMax() * VORRAT[i]);
  S.regalPreis = () => REGALPREIS[s.ort] * Math.pow(3, s.regal);
  // Passt ein Teil zu einem Auftrag? t = [Produkt, Filament, Profil, Zusatz, Farbe]
  const passt = (a, [p, m, pr, , f]) => a.p === p && (!a.m || a.m === m) && (!a.f || a.f === f) && (!a.wunsch || ((!a.wunsch.m || a.wunsch.m.includes(m)) && (a.wunsch.pr == null || a.wunsch.pr === +pr)));
  const nimmt = (a, t) => a.da < a.n && passt(a, t), genau = a => (a.wunsch ? 4 : 0) + (a.f ? 2 : 0) + (a.m ? 1 : 0);   // farbige Teile gehen immer zuerst an den, der die Farbe bestellt hat
  const bedarf = t => [...s.auftraege, ...(s.projekt ? s.projekt.teile : []), ...(s.tier && s.tier.teile || []), ...s.vertraege].reduce((a, x) => a + (nimmt(x, t) ? x.n - x.da : 0), 0);
  // Was am Drucker noch nicht zum Auftrag passt. Leer heißt: alles richtig.
  S.fehltFuer = (d, a) => {
    if (d.produkt !== a.p) return ['produkt'];
    const l = [], w = a.wunsch || {};
    if ((a.m && a.m !== d.fil) || (w.m && !w.m.includes(d.fil))) l.push('filament');
    if (w.pr != null && w.pr !== d.profil) l.push('profil');
    if (a.f && S.farbeVon(d) !== a.f) l.push(d.bunt ? 'bunt' : 'farbe');
    return l;
  };
  S.druckenFuer = a => s.drucker.filter(d => passt(a, stapel(d).split(':'))).length;
  S.lagerFuer = a => Object.keys(s.fertig).reduce((n, k) => n + (passt(a, k.split(':')) ? s.fertig[k] : 0), 0);
  // Band vom Versand zum Lagerregal. Was darauf fährt, ist schon eingebucht und nur zum Ansehen da.
  S.zumLager = [];
  S.REGALBREIT = [5, 6, 8, 10];
  S.lagerBahn = () => { const r = S.raum(); return { xa: r.dock.x + 1.9, x: r.x1 + .62, z: r.dock.z + .3, ende: r.z0 + .6 + S.REGALBREIT[s.ort] * .62 }; };
  const lagerWeg = () => { const b = S.lagerBahn(); return b.x - b.xa + b.z - b.ende; };
  S.lagerPunkt = t => { const b = S.lagerBahn(), w = lagerWeg() - t.rest * BANDV, a = b.x - b.xa; return w < 0 ? null : w < a ? [b.xa + w, b.z] : [b.x, b.z - (w - a)]; };
  const stapelWert = k => { const [p, m, pr, x] = k.split(':'); return S.zusatzWert(x) * S.wert(p, m, pr ? +pr : 1); };
  const ausRegal = (k, n) => { if ((s.fertig[k] -= n) <= 0) delete s.fertig[k]; };
  // Frisch gedruckt: erst die Kunden, dann der gewünschte Vorrat, der Rest geht in den Verkauf
  function ablegen(was, n, ort, mal) {
    const t = was.split(':'), p = t[0], b = bedarf(t);
    if (b && n >= b && s.aufheben && !s.vorrat[p] && !s.selbst[p]) { s.selbst[p] = 1; melde('selbstlager', { p, n: S.vorratZiel(p) }); }
    const frei = Math.min(S.vorratZiel(p) - S.fertigVon(p), S.fertigMax() - S.fertigVon());
    const rein = Math.max(0, Math.min(n - b, frei));
    if (rein) { s.fertig[was] = (s.fertig[was] || 0) + rein; melde('eingelagert', { p, n: rein, ort }); if (lv('strasse') && S.zumLager.length < 24) for (let i = 0; i < Math.min(3, rein); i++) S.zumLager.push({ was, karton: i ? 1 : 0, rest: lagerWeg() / BANDV + i * .5 / BANDV }); }
    if (n > rein) verkaufe(was, n - rein, ort, mal);
  }
  // Offene Aufträge und Verträge holen sich passende Teile aus dem Regal, einfache zuerst
  function ausLager() {
    for (const k of Object.keys(s.fertig).sort((a, b) => stapelWert(a) - stapelWert(b))) {
      const n = Math.min(s.fertig[k], bedarf(k.split(':')));
      if (n > 0) { ausRegal(k, n); verkaufe(k, n, S.raum().dock); }
    }
  }
  const besteZuerst = p => Object.keys(s.fertig).filter(k => k.split(':')[0] === p).sort((a, b) => stapelWert(b) - stapelWert(a));
  const lagerMal = () => lv('strasse') ? 1.12 : 1;
  // Was ein Verkauf aus dem Lager einbringt. Die Nachfrage sinkt dabei mit jedem Teil.
  S.lagerErloes = (p, n) => {
    let q = s.nachfrage[p], summe = 0; const weg = jeTeil(p);
    for (const k of besteZuerst(p)) { const [, m, pr, x, f] = k.split(':'), voll = S.stueckpreis(p, m, pr ? +pr : 1, x, f) / s.nachfrage[p]; for (let i = Math.min(n, s.fertig[k]); i > 0; i--, n--) { summe += voll * q; q = Math.max(.3, q - weg); } }
    return summe * lagerMal();
  };
  S.verkaufeLager = (p, n) => {
    if (!S.fertigVon(p)) return 'Davon liegt nichts im Lager.';
    for (const k of besteZuerst(p)) { const w = Math.min(n, s.fertig[k]); if (w > 0) { n -= w; ausRegal(k, w); verkaufe(k, w, S.raum().dock, lagerMal()); } }
    return true;
  };
  S.setzeVorrat = (p, i) => { if (!PRODUKTE[p] || VORRAT[i] == null) return 'Das geht nicht.'; if (i) { s.vorrat[p] = i; delete s.selbst[p]; } else { delete s.vorrat[p]; s.selbst[p] = -1; } return true; };
  S.setzeAufheben = an => { s.aufheben = an ? 1 : 0; return true; };
  S.baueRegal = () => {
    if (s.regal >= S.REGALSTUFEN) return 'Das Regal ist voll ausgebaut.';
    const g = kostet(S.regalPreis()); if (g !== true) return g;
    s.geld -= S.regalPreis(); s.regal++; return true;
  };

  // ---- Aktionen; liefern true oder einen Grund als Text
  const kostet = b => s.geld >= b ? true : 'Dafür fehlt dir noch Geld.';
  S.kaufeDrucker = (art, platz) => {
    const p = DRUCKER[art];
    if (!S.druckerFrei(art)) return 'Diesen Drucker musst du erst erforschen.';
    const belegt = S.belegt();
    if (platz == null || belegt.has(platz)) { platz = 0; while (belegt.has(platz)) platz++; }
    if (platz >= S.plaetze()) return 'Alle Stellplätze sind belegt. Zieh um oder verkaufe einen Drucker.';
    const g = kostet(p.preis); if (g !== true) return g;
    s.geld -= p.preis;
    const d = neuerDrucker(art, platz, s.naechsteId++);
    const vor = s.drucker.filter(x => DRUCKER[x.art].tech === p.tech).pop();
    if (vor && S.kannProdukt(d, vor.produkt) === true) { d.produkt = vor.produkt; d.fil = S.kannFilament(d, vor.fil) === true && S.risiko(d, vor.fil).warping === 0 ? vor.fil : d.fil; ordne(d); }
    s.drucker.push(d);
    melde('gebaut', { d });
    return true;
  };
  S.kaufeArm = platz => {
    if (!lv('greif')) return 'Den Greifarm musst du erst erforschen.';
    const belegt = S.belegt(), frei = [...Array(S.plaetze()).keys()].filter(i => !belegt.has(i));
    if (!frei.length) return 'Alle Stellplätze sind belegt. Zieh um oder verkaufe einen Drucker.';
    // Ohne Wunsch kommt er dorthin, wo er die meisten Drucker erreicht, die noch keinen Arm haben
    if (platz == null || belegt.has(platz)) { const wert = i => s.drucker.filter(d => nebenan(d.platz, i) && !S.armVon(d)).length; platz = frei.sort((a, b) => wert(b) - wert(a) || a - b)[0]; }
    const p = S.armPreis(), g = kostet(p); if (g !== true) return g;
    s.geld -= p;
    const arm = { id: s.naechsteId++, platz, st: 1, phase: null, t: 0, zu: null, last: null, band: [], fahrt: 0, teile: 0 };
    s.arme.push(arm); melde('armGebaut', { g: arm });
    return true;
  };
  S.verbessereArm = id => {
    const g = s.arme.find(g => g.id === id); if (!g) return 'Den Greifarm gibt es nicht mehr.';
    if (g.st >= ARM.max) return 'Dieser Greifarm ist voll ausgebaut.';
    const p = S.armStufenPreis(g), k = kostet(p); if (k !== true) return k;
    s.geld -= p; g.st++;
    return true;
  };
  S.verkaufeArm = id => {
    const g = s.arme.find(g => g.id === id); if (!g) return 'Den Greifarm gibt es nicht mehr.';
    if (g.last) liefereArm(g, ...g.last);
    for (const b of g.band) liefereArm(g, b.was, b.n);
    s.geld += S.armErstattung(g); s.arme.splice(s.arme.indexOf(g), 1);
    return true;
  };
  // Tauscht den Platz mit dem, was daneben steht. dx und dz sind -1, 0 oder 1
  S.versetzeArm = (id, dx, dz) => {
    const g = s.arme.find(g => g.id === id); if (!g) return 'Den Greifarm gibt es nicht mehr.';
    const o = ORTE[s.ort], c = g.platz % o.sp + dx, r = Math.floor(g.platz / o.sp) + dz;
    if (c < 0 || c >= o.sp || r < 0 || r >= o.re) return 'Dort ist die Halle zu Ende.';
    const ziel = r * o.sp + c, da = [...s.drucker, ...s.arme].find(x => x.platz === ziel);
    if (da) da.platz = g.platz;
    g.platz = ziel;
    return true;
  };
  // Frei umstellen: art d (Drucker) oder a (Greifarm), ziel = Stellplatz. Ist er besetzt, tauschen beide
  S.stelleUm = (art, id, ziel) => {
    const x = (art === 'a' ? s.arme : s.drucker).find(x => x.id === id); if (!x) return 'Das steht hier nicht mehr.';
    if (!(ziel >= 0 && ziel < S.plaetze())) return 'Dort ist kein Stellplatz.';
    const da = [...s.drucker, ...s.arme].find(y => y.platz === ziel); if (da === x) return true;
    if (da) da.platz = x.platz;
    x.platz = ziel; return true;
  };
  S.naherPlatz = (x, z) => { let b = -1, w = 1.9; for (let i = 0; i < S.plaetze(); i++) { const p = S.platzPos(i), l = Math.hypot(p.x - x, p.z - z); if (l < w) { w = l; b = i; } } return b; };
  const FEST = ['poster', 'neon', 'uhr', 'lichter'];              // hängen an der Wand
  S.dekoFrei = id => !!s.deko[id] && !FEST.includes(id);
  S.stelleDeko = (id, x, z, dreh = 0) => {
    if (!S.dekoFrei(id)) return 'Das bleibt an der Wand.';
    const r = S.raum(), innen = x < r.x1 && x > r.x0 && z > r.z0 && z < r.z1;
    if (x < r.links - 2.6 || x > r.x1 + 3.6 || z < r.z0 - 2.6 || z > r.z1 + 2.6) return 'So weit draußen ist kein Boden mehr.';
    if (innen && (x > r.x1 - .4 || x < r.x0 + .4 || z > r.z1 - .3 || z < r.z0 + .4)) return 'Zu nah an der Wand.';
    if (x < r.x0 + .4 && x > r.links - .4 && z < r.zende + .3 && (x > r.x0 - .5 || x < r.links + .4 || z > r.zende - .4 || z < r.z0 + .4)) return 'Zu nah an der Wand.';
    for (let i = 0; i < S.plaetze(); i++) { const p = S.platzPos(i); if (Math.abs(p.x - x) < 1.1 && Math.abs(p.z - z) < 1.15) return 'Das ist ein Stellplatz. Stell es daneben oder nach draußen.'; }
    s.dekoOrt[id] = [x, z, dreh]; return true;
  };
  S.setzeLook = (k, w) => { if (w) s.look[k] = w; else delete s.look[k]; return true; };
  // ---- Förderstraße: je Reihe ein Band zum Gang, dort weiter bis zum Versandtisch
  const BANDV = 2.4, BANDZ = 1.9;   // Tempo und Abstand hinter der Druckerreihe. Der Laufweg liegt davor bei GEHZ.
  const GEHZ = () => lv('strasse') ? 1.2 : 1.35, GASSE = () => lv('strasse') ? S.raum().x0 + .5 : S.raum().gang;
  S.bahnen = () => { const r = S.raum(), o = ORTE[s.ort], z = i => S.platzPos(i * o.sp).z + BANDZ; return { x: r.gang - .55, ende: r.gang + 1.15, x0: r.x0 + 1.1, reihen: Array.from({ length: o.re }, (_, i) => z(i)), zL: z(o.re - 1) }; };
  function aufsBand(was, n, x, z) {
    const b = S.bahnen(), zb = b.reihen.reduce((a, q) => Math.abs(q - z) < Math.abs(a - z) ? q : a);
    // Ein Stapel verteilt sich auf bis zu vier Stücke hintereinander
    const k = Math.min(4, n), rest = (Math.max(0, b.x - x) + Math.abs(b.zL - zb) + b.ende - b.x) / BANDV;
    for (let i = 0; i < k; i++) s.strecke.push({ was, n: Math.floor(n / k) + (i < n % k ? 1 : 0), z: zb, rest: rest + i * .5 / BANDV, karton: i ? 1 : 0 });
  }
  S.bandPunkt = t => { const b = S.bahnen(), w = t.rest * BANDV, a = b.ende - b.x, c = b.zL - t.z; return w < a ? [b.ende - w, b.zL] : w < a + c ? [b.x, b.zL - (w - a)] : [b.x - (w - a - c), t.z]; };
  // Die Verpackungsmaschine zählt nur für Teile, die Helfer bringen, nicht beim Einsammeln von Hand
  S.packTakt = 0;
  const verpackt = m => { S.packTakt++; return m * (1 + PACKM.je * s.packm); };
  const vomBand = t => { s.leben.strasse += t.n; ablegen(t.was, t.n, { x: S.bahnen().ende, z: S.bahnen().zL }, verpackt(1.12)); };
  S.packmPreis = () => PACKM.preis[s.packm] || 0;
  S.kaufePackm = () => {
    if (!lv('packm')) return 'Die Verpackungsmaschine musst du erst erforschen.'; if (s.packm >= 3) return 'Die Maschine ist voll ausgebaut.';
    const p = S.packmPreis(), g = kostet(p); if (g !== true) return g;
    s.geld -= p; s.packm++; melde('packm', { st: s.packm }); return true;
  };
  S.roboMax = () => ROBO.max[s.ort];
  S.roboPreis = () => Math.round(ROBO.preis * Math.pow(ROBO.mal, s.bots.length) / 100) * 100;
  // Ladeplätze hinten links an der Wand
  S.ladePlatz = i => { const r = S.raum(); return { x: r.x0 + 1.6 + i * .85, z: r.z0 + .55 }; };
  S.kaufeRobo = () => {
    if (!lv('robo')) return 'Die Roboter musst du erst erforschen.'; if (s.bots.length >= S.roboMax()) return 'Hier ist kein Ladeplatz mehr frei. Am nächsten Standort gibt es mehr.';
    const p = S.roboPreis(), g = kostet(p); if (g !== true) return g;
    const l = S.ladePlatz(s.bots.length); s.geld -= p; s.bots.push({ id: s.naechsteId++, art: 'robo', x: l.x, z: l.z, dir: 0, weg: [], ziel: null, last: {}, t: 0, akku: 1, teile: 0 }); melde('robo', { n: s.bots.length }); return true;
  };

  // ---- Druckplan: je Drucker eine Liste { p, m, f, n, a }. Gewechselt wird erst, wenn die Ablage leer ist.
  // jetzt ist der laufende Posten, basis das, was der Drucker ohne Plan druckt
  S.planMax = () => [0, 3, 6, 6][lv('schlange')];
  const planTot = j => j.n <= 0 || (j.a && !s.auftraege.some(a => a.id === j.a && a.da < a.n));
  S.planWartet = d => !!d.aus && !d.laeuft && (d.jetzt ? planTot(d.jetzt) : !!(d.plan && d.plan.length));
  const stelleAuf = (d, j) => { if (S.setzeProdukt(d.id, j.p) !== true) return false; if (d.fil && j.m && S.setzeFilament(d.id, j.m) !== true) return false; if (d.fil && j.f) d.bunt = 0; S.setzeFarbe(d.id, j.f || ''); return true; };
  // Von Hand etwas anderes eingestellt: das gilt, der laufende Posten ist damit weg
  const planPasst = d => d.produkt === d.jetzt.p && (!d.jetzt.m || d.fil === d.jetzt.m) && d.farbe === (d.jetzt.f || '');
  function planWeiter(d) {
    if (d.jetzt && !planPasst(d)) { d.jetzt = null; d.basis = null; }
    if (d.jetzt ? !planTot(d.jetzt) : !d.plan.length) return false;
    if (d.aus) return true;
    d.jetzt = null;
    while (d.plan.length) {
      const j = d.plan.shift(); if (planTot(j)) continue;
      const vor = d.basis || { p: d.produkt, m: d.fil, f: d.farbe, bunt: d.bunt };
      if (stelleAuf(d, j)) { d.basis = vor; d.jetzt = j; return false; }
      stelleAuf(d, vor);
    }
    if (d.basis) { const b = d.basis; d.basis = null; stelleAuf(d, b); d.bunt = b.bunt || 0; melde('planFertig', { d }); }
    return false;
  }
  S.plane = (id, j) => {
    const d = s.drucker.find(d => d.id === id); if (!d) return 'Den Drucker gibt es nicht mehr.';
    if (!lv('schlange')) return 'Den Druckplan musst du erst erforschen.';
    if (d.plan.length >= S.planMax()) return 'Der Plan für diesen Drucker ist voll.';
    const k = S.kannProdukt(d, j.p); if (k !== true) return k;
    if (j.m) { const q = S.kannFilament(d, j.m); if (q !== true) return q; }
    d.plan.push({ p: j.p, m: j.m || null, f: j.f || '', n: klemm(Math.round(j.n) || 1, 1, 9999), a: j.a || null }); return true;
  };
  S.planWeg = (id, i) => { const d = s.drucker.find(d => d.id === id); if (!d) return false; if (i < 0) { if (d.jetzt) d.jetzt.n = 0; } else d.plan.splice(i, 1); return true; };
  S.planVor = (id, i) => { const d = s.drucker.find(d => d.id === id); if (!d || !d.plan[i] || i < 1) return false; d.plan.splice(i - 1, 0, d.plan.splice(i, 1)[0]); return true; };
  S.geplantBei = a => s.drucker.find(d => (d.jetzt && d.jetzt.a === a.id && !planTot(d.jetzt)) || d.plan.some(j => j.a === a.id));
  // Der Drucker, der einen Auftrag am schnellsten fertig hätte
  const planLast = d => [...(d.jetzt ? [d.jetzt] : []), ...d.plan].reduce((t, j) => t + Math.max(0, j.n) * PRODUKTE[j.p].zeit, 0) / S.tempo(d);
  S.planbar = a => a.wunsch || a.endlos ? [] : s.drucker.filter(d => S.kannProdukt(d, a.p) === true && (!a.m || S.kannFilament(d, a.m) === true) && d.plan.length < S.planMax()).sort((x, y) => planLast(x) + a.n * PRODUKTE[a.p].zeit / S.tempo(x) - planLast(y) - a.n * PRODUKTE[a.p].zeit / S.tempo(y));
  S.planeAuftrag = (aid, id) => {
    const a = s.auftraege.find(a => a.id === aid); if (!a) return 'Diesen Auftrag gibt es nicht mehr.';
    if (!lv('schlange')) return 'Den Druckplan musst du erst erforschen.'; if (S.geplantBei(a)) return 'Der Auftrag ist schon eingeplant.';
    const l = S.planbar(a), d = id ? l.find(d => d.id === id) : l[0]; if (!d) return 'Gerade hat kein passender Drucker Platz im Plan.';
    const r = S.plane(d.id, { p: a.p, m: a.m, f: a.f, n: a.n - a.da, a: a.id }); if (r === true) melde('geplant', { a, d }); return r;
  };
  const liefereArm = (g, was, n) => { const p = S.platzPos(g.platz); s.leben.arm += n; g.teile += n; if (lv('strasse')) aufsBand(was, n, p.x - 1, p.z + BANDZ); else ablegen(was, n, { x: p.x + 1, z: p.z + .95 }, verpackt(1)); };
  function greife(g, dt) {
    for (const b of g.band) b.rest -= dt;
    while (g.band.length && g.band[0].rest <= 0) { const b = g.band.shift(); liefereArm(g, b.was, b.n); }
    if (g.phase && (g.t -= dt * S.armTempo(g)) > 0) return;
    if (g.phase === 'hin') {
      const d = S.nachbarn(g).find(d => d.id === g.zu);
      if (d && d.aus) { g.last = [stapel(d), d.aus]; d.aus = 0; }
      g.phase = 'her'; g.t += ARM.her; return;
    }
    if (g.phase === 'her') {
      if (g.last) g.band.push({ was: g.last[0], n: g.last[1], rest: ARM.band });
      g.last = null; g.zu = null; g.phase = 'heim'; g.t += ARM.heim; return;
    }
    g.phase = null;
    const d = S.nachbarn(g).filter(d => d.aus && !s.arme.some(x => x !== g && x.zu === d.id)).sort((a, b) => b.aus - a.aus)[0];
    if (d) { g.zu = d.id; g.phase = 'hin'; g.t = ARM.hin; g.fahrt++; }
  }
  S.erstattung = d => { let b = DRUCKER[d.art].preis; for (let i = 1; i < d.st; i++) b += S.stufenPreis({ art: d.art, st: i }); for (const u in UMBAU) if (S.umbauDa(d, u)) b += S.umbauPreis(d, u); return Math.round(b / 2); };
  // Wählt ein Filament, das zum Produkt und zum Drucker passt, möglichst ohne Warping
  function ordne(d) {
    if (!d.fil) return;
    const l = S.filamenteFuer(d, d.produkt);
    if (!l.includes(d.fil)) d.fil = l.sort((a, b) => S.risiko(d, a).warping - S.risiko(d, b).warping)[0];
    d.profil = Math.min(d.profil, FILAMENTE[d.fil].voll);
  }
  // Leert die Ablage und nimmt das angefangene Teil vom Bett, bevor sich etwas ändert
  function raeume(d) {
    if (d.aus) S.sammle(d.id);
    if (d.laeuft && !d.fehl) lagerPlus(S.stoff(d), S.kg(d));
    Object.assign(d, { fort: 0, laeuft: false, fehl: false, leer: false });
  }
  S.setzeFilament = (id, m) => {
    const d = s.drucker.find(d => d.id === id); if (!d) return 'Den Drucker gibt es nicht mehr.';
    const k = S.kannFilament(d, m); if (k !== true) return k;
    if (PRODUKTE[d.produkt].nur && !PRODUKTE[d.produkt].nur.includes(m)) return `${PRODUKTE[d.produkt].n} braucht ${PRODUKTE[d.produkt].nur.map(x => FILAMENTE[x].n).join(' oder ')}.`;
    if (d.fil !== m) { raeume(d); d.fil = m; ordne(d); }
    return true;
  };
  S.setzeProfil = (id, i) => {
    const d = s.drucker.find(d => d.id === id); if (!d) return 'Den Drucker gibt es nicht mehr.';
    if (d.fil && i > FILAMENTE[d.fil].voll) return `${FILAMENTE[d.fil].n} schafft höchstens „${PROFILE[FILAMENTE[d.fil].voll].n}“.`;
    if (d.profil !== i) { if (d.aus) S.sammle(id); d.profil = i; }
    return true;
  };
  // Füllung (inf), Stützen (stu), bunt, Düsentemperatur (dt) und Tempo (mm)
  S.stelleEinz = (id, k, v) => {
    const d = s.drucker.find(d => d.id === id); if (!d || !(k in EINZEL) || k === 'zust') return 'Das geht hier nicht.';
    if (!d.fil) return 'Das geht nur bei Filamentdruckern.';
    if (k === 'bunt' && v && (d.art !== 'vier' || !lv('bunt'))) return 'Bunt druckt nur der Vierfarber, und nur mit der Forschung „Mehrfarbdruck“.';
    v = k === 'inf' ? klemm(v, 0, 2) : k === 'dt' ? klemm(v, -15, 20) : k === 'mm' ? Math.round(klemm(v, .7, 1.3) * 10) / 10 : v ? 1 : 0;
    if (d[k] !== v) { if (d.aus) S.sammle(id); d[k] = v; }
    return true;
  };
  const klemm = (v, a, b) => Math.min(b, Math.max(a, v));
  // Wer auf weniger Einstellungen zurückgeht, bekommt für die ausgeblendeten wieder die Vorgabe
  S.setzeTiefe = i => { s.einst = i; for (const d of s.drucker) { if (d.aus) S.sammle(d.id); if (i < 2) { d.dt = 0; d.mm = 1; } if (i < 1) { d.inf = 1; d.stu = 0; } } return true; };
  S.setzePreis = (p, i) => { s.preise[p] = i; return true; };
  S.warte = id => {
    const d = s.drucker.find(d => d.id === id); if (!d) return 'Den Drucker gibt es nicht mehr.';
    if (d.zust > .97) return 'Der Drucker ist wie neu.';
    const p = S.wartungPreis(d), g = kostet(p); if (g !== true) return g;
    s.geld -= p; d.zust = 1; s.leben.wartung++; melde('gewartet', { d });
    return true;
  };
  // Nach den festen Zielen geht es endlos weiter, jedes Mal das Dreifache
  S.zielJetzt = () => { const i = s.ziel - ZIELE.length, n = 3e10 * Math.pow(3, i); return ZIELE[s.ziel] || { umsatz: n, ok: s => s.leben.umsatz >= n, geld: n * .03 }; };
  // Fehldruck gerettet: Der Druck läuft dort weiter, wo er abgebrochen ist
  S.rette = (id, perfekt) => {
    const d = s.drucker.find(d => d.id === id); if (!d || !d.fehl) return false;
    Object.assign(d, { fehl: false, laeuft: true, fehlBei: 0, zust: Math.min(1, d.zust + .25) }); s.leben.fix++; zaehle('fix', 1);
    const geld = perfekt ? Math.round(S.stueckpreis(d.produkt, d.fil, d.profil, S.zusatz(d), S.farbeVon(d)) * 2) : 0; if (geld) einnahme(geld);
    melde('gerettet', { d, geld }); return true;
  };
  S.erweitere = () => {
    if (!s.gewonnen) return 'Das geht erst nach der letzten Filiale.';
    const g = kostet(S.impPreis()); if (g !== true) return g;
    s.geld -= S.impPreis(); s.imp++; melde('erweitert', { n: s.imp });
    return true;
  };
  // ---- Team: Namen, Erfahrung, Talente
  const hat = (w, t) => w.tal && w.tal.includes(t);
  function person(w) { const da = s.team.map(x => x.name), frei = NAMEN.filter(n => !da.includes(n)); w.name = wahl(frei.length ? frei : NAMEN); w.ep = 0; w.tal = [wahl(talenteFuer(w))]; }
  const talenteFuer = w => Object.keys(TALENTE).filter(t => !hat(w, t) && (!TALENTE[t].nur || TALENTE[t].nur === w.art));
  S.talenteFuer = talenteFuer;
  S.teamStufe = w => { let i = 0; while (i < STUFEN.length && w.ep >= STUFEN[i]) i++; return i; };
  S.punkte = w => (S.teamStufe(w) >= 2 ? 1 : 0) + (S.teamStufe(w) >= 4 ? 1 : 0) + 1 - w.tal.length;   // noch wählbare Talente
  const lerne = (w, n) => { const v = S.teamStufe(w); w.ep += n * (hat(w, 'lernt') ? 2 : 1); if (S.teamStufe(w) > v) melde('teamStufe', { w, st: S.teamStufe(w) }); };
  const teamTempo = w => (1 + .08 * S.teamStufe(w)) * (hat(w, 'flink') ? 1.2 : 1);
  S.lerneTalent = (id, t) => { const w = s.team.find(w => w.id === id); if (!w || S.punkte(w) < 1 || !talenteFuer(w).includes(t)) return 'Dieses Talent geht gerade nicht.'; w.tal.push(t); return true; };
  S.entlassePerson = id => { const w = s.team.find(w => w.id === id); if (!w) return 'Da ist niemand.'; liefere(w); s.team.splice(s.team.indexOf(w), 1); return true; };
  // ---- Stammkunden
  S.treue = k => { const n = s.stamm[k] || 0; let i = 0; while (i < TREUE.length && n >= TREUE[i]) i++; return i; };
  // ---- Firmenverträge: jeden Tag eine feste Menge, ab der Halle
  S.vertragMax = () => s.ort < 2 ? 0 : s.ort;
  const rateFuer = (p, m) => s.drucker.filter(d => S.kannProdukt(d, p) === true && (!m || S.kannFilament(d, m) === true)).reduce((a, d) => a + S.tempo(d), 0) / PRODUKTE[p].zeit;
  function neuerVertrag() {
    const l = [...new Set(s.drucker.map(d => d.produkt))].filter(S.produktFrei); if (!l.length) return;
    const p = wahl(l), rate = rateFuer(p), n = Math.max(5, Math.round(rate * TAG * rnd(.12, .25))), tage = 3 + Math.floor(Math.random() * 4);
    const lohn = Math.round(n * S.grundpreis(p) * S.wert(p, PRODUKTE[p].nur && PRODUKTE[p].nur[0]) * rnd(1.25, 1.5) / 5) * 5;
    s.vertragAngebote.push({ id: s.naechsteId++, firma: wahl(FIRMEN), p, n, da: 0, tage, rest: tage, patzer: 0, lohn, ruf: 4 + 3 * s.ort, bis: 2 * TAG });
    if (s.vertragAngebote.length > 2) s.vertragAngebote.shift();
    melde('vertragAngebot', {});
  }
  S.nimmVertrag = id => {
    const v = s.vertragAngebote.find(v => v.id === id); if (!v) return 'Dieser Vertrag ist nicht mehr zu haben.';
    if (s.vertraege.length >= S.vertragMax()) return `Mehr als ${S.vertragMax()} Verträge gleichzeitig schaffst du hier nicht.`;
    s.vertragAngebote.splice(s.vertragAngebote.indexOf(v), 1); v.neu = 1; s.vertraege.push(v); return true;
  };
  function vertragsTag() {
    for (const v of [...s.vertraege]) {
      if (v.neu && v.da < v.n) { v.neu = 0; continue; }       // der angebrochene erste Tag zählt nur, wenn er geschafft ist
      const gut = v.da >= v.n; v.neu = 0; if (gut || s.hart) v.rest--;
      einnahme(gut ? v.lohn : Math.round(v.lohn * v.da / v.n * .5)); if (!gut && s.hart) v.patzer++;
      v.da = 0;
      if (v.patzer > 1) { s.vertraege.splice(s.vertraege.indexOf(v), 1); s.ruf = Math.max(0, s.ruf - v.ruf); melde('vertragWeg', { v }); }
      else if (v.rest <= 0) { s.vertraege.splice(s.vertraege.indexOf(v), 1); const b = v.lohn * v.tage * .3; einnahme(b); s.ruf += v.ruf; s.leben.vertraege++; melde('vertragFertig', { v, b }); }
      else melde('vertragTag', { v, gut });
    }
  }
  // ---- Rivalen: Umsatz je Minute, zieht dir hinterher. Anteil = dein Umsatz am ganzen Markt
  S.anteil = () => { const ich = s.ich || 0, r = s.rivalen.reduce((a, r) => a + r.kraft, 0); return ich / (ich + r || 1); };
  S.rivalPreis = r => Math.max(5e6, r.kraft * 25) * (1 + .5 * s.gekauft);
  S.uebernimm = i => {
    const r = s.rivalen.find(r => r.i === i); if (!r) return 'Diesen Rivalen gibt es nicht mehr.';
    if (s.ort < 3) return 'Übernahmen gehen erst ab der Fabrik.';
    const g = kostet(S.rivalPreis(r)); if (g !== true) return g;
    s.geld -= S.rivalPreis(r); s.gekauft++; s.leben.gekauft++; melde('uebernommen', { n: S.rivalName(r) });
    r.gen = (r.gen || 1) + 1; r.kraft *= .25; return true;       // nach einer Weile tritt ein Nachfolger an
  };
  S.rivalName = r => RIVALEN[r.i].n + (r.gen > 1 ? ' ' + r.gen : '');
  // ---- Ereignisse
  S.ereignisPreis = o => o.lager ? 0 : o.k ? Math.round(Math.max(40, S.proMinute() * o.k * .6) / 10) * 10 : 0;
  S.ereignisText = e => { const E = EREIGNISSE[e.id]; return E.x.replace('{p}', e.p && PRODUKTE[e.p].n).replace('{m}', e.m && STOFF[e.m].n).replace('{r}', e.r).replace('{w}', e.w); };
  function neuesEreignis() {
    const moeglich = Object.keys(EREIGNISSE).filter(id => id === 'abwerben' ? s.team.length > 2 : id === 'schule' ? s.team.length : id === 'kampf' ? s.ort > 0 : id === 'feucht' ? s.drucker.some(d => d.fil) && lv('trocken') < 3 : true);
    const id = wahl(moeglich), x = wahl(s.team.filter(w => w.art !== 'buero')), d = wahl(s.drucker);
    s.ereignis = { id, rest: 45, p: d.produkt, m: S.stoff(d), r: S.rivalName(wahl(s.rivalen)), w: id === 'praktikum' ? wahl(NAMEN) : x && x.name, wid: x && x.id };
    melde('ereignis', { e: s.ereignis });
  }
  S.entscheide = (i, selbst) => {
    const e = s.ereignis; if (!e) return 'Das hat sich schon erledigt.';
    const E = EREIGNISSE[e.id], o = E.wahl[i], p = S.ereignisPreis(o), g = kostet(p); if (g !== true) return g;
    s.geld -= p; s.ereignis = null; s.leben.ereignisse += selbst ? 1 : 0;
    const ruf = Math.round((3 + 3 * s.ort) * (1 + bonus('ruf'))), eins = i === 0; let t = o.i;
    if (e.id === 'strom' && !eins) s.still = 20;
    if (e.id === 'viral') s.trend = { p: e.p, rest: eins ? 150 : 60 };
    if (e.id === 'star' && eins) { s.ruf += ruf * 2; t = `+${ruf * 2} Ruf durch das Video.`; }
    if (e.id === 'posten' && eins) { const kg = Math.min(S.lagerMax() - s.lager[e.m], Math.max(0, s.geld) / (S.kgPreis(e.m) / 2)); s.geld -= kg * S.kgPreis(e.m) / 2; s.lager[e.m] += kg; t = `${Math.round(kg)} kg ${STOFF[e.m].n} zum halben Preis gekauft.`; }
    if (e.id === 'steuer' && !eins) { if (Math.random() < .5) t = 'Alles in Ordnung, die Prüfung ist vorbei.'; else { const b = Math.min(s.geld, Math.round(Math.max(60, S.proMinute() * 1.5))); s.geld -= b; t = 'Nachzahlung fällig.'; melde('ereignisGeld', { b: -b }); } }
    if (e.id === 'feucht' && !eins) s.feuchtZeit = 60;
    if (e.id === 'schule' && eins) { s.ruf += ruf; s.teamPause = 20; t = `+${ruf} Ruf, die Klasse ist begeistert.`; }
    if (e.id === 'abwerben') { const w = s.team.find(w => w.id === e.wid); if (w) { if (eins) lerne(w, 60); else S.entlassePerson(w.id); } t = eins ? `${e.w} bleibt und lernt dazu.` : `${e.w} wechselt zu ${e.r}.`; }
    if (e.id === 'kampf') { if (i === 2 || (i === 1 && Math.random() < .5)) { s.kampf = { p: e.p, rest: 90 }; t = `${PRODUKTE[e.p].n} bringt eine Weile weniger.`; } else if (i === 1) { s.ruf += ruf; t = `+${ruf} Ruf: Qualität überzeugt.`; } }
    if (e.id === 'praktikum') { if (eins) { s.drucker.forEach(d => { d.zust = Math.min(1, d.zust + .3); }); const d = wahl(s.drucker.filter(d => d.laeuft && !d.fehl)); if (d) d.fehlBei = Math.max(.01, d.fort); } else { s.ruf += ruf; t = `+${ruf} Ruf, die Kundschaft ist begeistert.`; } }
    melde('entschieden', { t, selbst, n: E.n }); return true;
  };
  // ---- Endlosaufträge: ab der Fabrik, jede Stufe größer und knapper
  function neuerEndlos() {
    const L = s.endlos, l = Object.keys(PRODUKTE).map(p => ({ p, rate: s.drucker.filter(d => S.kannProdukt(d, p) === true).reduce((a, d) => a + S.tempo(d), 0) / PRODUKTE[p].zeit })).filter(x => x.rate > 0);
    if (!l.length) return;
    const { p, rate } = wahl(l), n = Math.max(10, Math.round(rate * .6 * (80 + 12 * Math.min(40, L)))), luft = 1.25 + 1.1 * Math.pow(.93, L) + (s.hart ? 0 : .8);
    s.auftraege.push({ id: s.naechsteId++, endlos: L, p, n, da: 0, kunde: 'Weltmarkt', frist: 0, rest: Math.round(n / (rate * .6) * luft), lohn: Math.round(n * S.grundpreis(p) * S.wert(p, PRODUKTE[p].nur && PRODUKTE[p].nur[0]) * (1.5 + .08 * L) / 5 + S.proMinute() * (.1 + .01 * L)) * 5, ruf: 10 + 2 * L });
    melde('endlos', { L });
  }
  S.startEndlos = () => {
    if (s.ort < 3) return 'Endlosaufträge gibt es ab der Fabrik.';
    if (s.auftraege.some(a => a.endlos)) return 'Der Endlosauftrag läuft schon.';
    neuerEndlos(); return true;
  };
  function endlosFertig(a) { s.leben.endlos = Math.max(s.leben.endlos, a.endlos); s.endlos = a.endlos + 1; s.kapseln++; if (a.endlos % 5 === 0) { s.patente++; melde('endlosPatent', {}); } }
  // ---- Wochenziele. nr kommt von der Oberfläche, damit die Logik kein Datum braucht
  const WOCHE = { teile: 'Verkaufe {n} Teile', umsatz: 'Nimm {n} € ein', auftraege: 'Erfülle {n} Aufträge', fix: 'Beseitige {n} Fehldrucke', wartung: 'Mach {n}-mal Wartung' };
  S.pruefeWoche = nr => {
    if (!s.woche || s.woche.nr !== nr) {
      const r = s.drucker.reduce((a, d) => a + S.tempo(d) / PRODUKTE[d.produkt].zeit, 0), rund = n => { const q = Math.pow(10, Math.floor(Math.log10(n)) - 1); return Math.round(n / q) * q; };
      s.woche = { nr, alle: 0, ziele: [{ art: 'teile', n: rund(Math.max(200, r * 2400 * RUHE)) }, { art: 'umsatz', n: rund(Math.max(3000, S.proMinute() * 60 * RUHE)) }, { art: wahl(['auftraege', 'fix', 'wartung']), n: 15 }].map(z => ({ ...z, ab: s.leben[z.art], ok: 0 })) };
    }
    for (const z of s.woche.ziele) if (!z.ok && s.leben[z.art] - z.ab >= z.n) { z.ok = 1; s.kapseln += 2; melde('wochenziel', { z }); }
    if (!s.woche.alle && s.woche.ziele.every(z => z.ok)) { s.woche.alle = 1; s.kapseln += 3; s.patente++; s.leben.wochen++; melde('woche', {}); }
  };
  // Überträgt Produkt, Filament und Profil auf alle gleichen Drucker, die es können. Liefert die Anzahl.
  S.wieDieser = id => {
    const v = s.drucker.find(d => d.id === id); let n = 0;
    for (const d of s.drucker) if (d !== v && d.art === v.art && S.setzeProdukt(d.id, v.produkt) === true && (!v.fil || S.setzeFilament(d.id, v.fil) === true)) { S.setzeProfil(d.id, v.profil); for (const k of ['inf', 'stu', 'bunt', 'dt', 'mm']) S.stelleEinz(d.id, k, v[k]); n++; }
    return n;
  };
  S.ruesteNach = (id, u) => {
    const d = s.drucker.find(d => d.id === id); if (!d) return 'Den Drucker gibt es nicht mehr.';
    const da = S.umbauDa(d, u); if (da !== false) return da ? 'Das ist schon eingebaut.' : 'Das geht bei diesem Drucker nicht.';
    if (u === 'heizung' && S.bauraum(d) < 1) return 'Dafür braucht der Drucker zuerst ein Gehäuse.';
    const p = S.umbauPreis(d, u), g = kostet(p); if (g !== true) return g;
    s.geld -= p; d[{ gehaeuse: 'gh', heizung: 'hz', duese: 'dh' }[u]] = 1; s.leben.umbau++; melde('umgebaut', { d, u });
    return true;
  };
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
    gemuetNeu(() => { s.geld -= DEKO[id].preis; s.deko[id] = 1; melde('deko', { id }); });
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
  S.gruendeNeu = pleite => {
    const n = pleite ? 0 : S.patentGewinn(); if (n < 1 && !pleite) return 'Eröffne zuerst eine Filiale.';
    const alt = s; S.neu();
    for (const k of ['leben', 'verkauft', 'erfolge', 'deko', 'booster', 'geschenk', 'pat', 'probe', 'entdeckt', 'vorlieben', 'figuren', 'splitter', 'kapseln', 'filamente', 'hart', 'einst', 'preise', 'woche', 'look', 'hartEcht', 'werke', 'tueftel', 'post', 'gaeste', 'feste', 'tier']) s[k] = alt[k];
    s.patente = alt.patente + n; s.neu = alt.neu + (pleite ? 0 : 1); s.geld = S.startgeld();
    FORSCHUNG.filter(f => !f.max).sort((a, b) => a.ruf - b.ruf).slice(0, 2 * pat('plan')).forEach(f => { s.f[f.id] = 1; });
    melde(pleite ? 'pleite' : 'neugruendung', { n });
    return true;
  };
  // Gilt nur für diesen Drucker, mit alle auch für die anderen mit demselben Produkt
  S.setzeFarbe = (id, f, alle) => {
    const d = s.drucker.find(d => d.id === id); if (!d) return 'Den Drucker gibt es nicht mehr.';
    for (const x of alle ? s.drucker.filter(x => x.produkt === d.produkt) : [d]) if (x.farbe !== (f || '')) { if (x.aus) S.sammle(x.id); x.farbe = f || ''; }
    return true;
  };
  // Solange du an einem Drucker etwas aussuchst, wartet er auf dich
  let wartet = null;
  S.halte = id => { wartet = id; };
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
    const neu = !s.figuren[id], sp = SELTEN[FIGUREN[id].s].splitter + tf('schmelz'), vor = S.reihen();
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
    if (art === 'teile') a.p = wahl(Object.keys(PRODUKTE).filter(p => techs.has(PRODUKTE[p].tech) && s.drucker.some(d => S.kannProdukt(d, p) === true)));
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
    const k = S.kannProdukt(d, p); if (k !== true) return k;
    for (const x of alle ? s.drucker.filter(x => x.art === d.art) : [d]) {
      if (x.produkt === p || S.kannProdukt(x, p) !== true) continue;
      const vor = x.produkt; raeume(x); x.produkt = p; ordne(x);
      if (s.selbst[vor] > 0 && !s.drucker.some(y => y.produkt === vor)) delete s.selbst[vor];
    }
    return true;
  };
  const lagerPlus = (m, kg) => { s.lager[m] = Math.min(S.lagerMax(), s.lager[m] + kg); };
  S.sammle = (id, vonHand) => {
    const d = s.drucker.find(d => d.id === id); if (!d || !d.aus) return false;
    const n = d.aus; d.aus = 0;
    if (vonHand) { s.leben.hand++; zaehle('hand', 1); }
    ablegen(stapel(d), n, S.platzPos(d.platz));
    return true;
  };
  S.repariere = id => {
    const d = s.drucker.find(d => d.id === id); if (!d || !d.fehl) return false;
    if (d.fil && lv('recycl')) { const kg = S.kg(d) * d.fort * .8; lagerPlus(d.fil, kg); s.leben.recycelt += kg; }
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
    s.team.push({ id: s.naechsteId++, art, x: lv('strasse') && art !== 'buero' ? GASSE() : r.dock.x, z: r.dock.z + .2, weg: [], ziel: null, last: {}, t: 0 });
    person(s.team[s.team.length - 1]);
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
    s.strecke.splice(0).forEach(vomBand); s.dekoOrt = {};
    s.geld -= o.preis; s.ort++;
    // Reihe und Spalte bleiben gleich, damit Greifarme ihre Nachbarn behalten
    const spAlt = ORTE[s.ort - 1].sp; for (const x of [...s.drucker, ...s.arme]) x.platz = Math.floor(x.platz / spAlt) * o.sp + x.platz % spAlt;
    const r = S.raum();
    s.team.forEach((w, i) => { w.x = r.dock.x; w.z = r.dock.z - i * .5; w.weg = []; w.ziel = null; }); s.bots.forEach((b, i) => { const l = S.ladePlatz(i); Object.assign(b, { x: l.x, z: l.z, weg: [], ziel: null }); });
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
  S.normale = () => s.auftraege.filter(a => !a.endlos && !a.wunsch);
  S.nimmAn = id => {
    const a = s.angebote.find(a => a.id === id); if (!a) return 'Dieses Angebot ist abgelaufen.';
    if (a.wunsch ? s.auftraege.some(a => a.wunsch) : S.normale().length >= 3) return a.wunsch ? 'Erfülle erst den Wunschauftrag, den du schon hast.' : 'Du kannst höchstens drei Aufträge gleichzeitig annehmen.';
    s.angebote.splice(s.angebote.indexOf(a), 1);
    a.rest = a.frist; s.auftraege.push(a);
    return true;
  };
  // Auftrag oder Vertrag zurückgeben. Gemütlich kostet das nichts
  S.gibAb = id => {
    for (const l of [s.auftraege, s.vertraege]) { const i = l.findIndex(a => a.id === id); if (i >= 0) { l.splice(i, 1); if (s.hart) s.ruf = Math.max(0, s.ruf - 2); return true; } }
    return 'Das ist schon erledigt.';
  };
  S.lehneAb = id => { s.angebote = s.angebote.filter(a => a.id !== id); return true; };

  function neuesAngebot() {
    const techs = new Set(s.drucker.map(d => DRUCKER[d.art].tech));
    let kann = Object.keys(PRODUKTE).filter(p => techs.has(PRODUKTE[p].tech) && s.drucker.some(d => S.kannProdukt(d, p) === true));
    // Die ersten Kunden wollen, was schon gedruckt wird. Erst danach kommen Produkte, für die man umstellen muss.
    if (s.leben.auftraege < 2) { const jetzt = kann.filter(p => s.drucker.some(d => d.produkt === p)); if (jetzt.length) kann = jetzt; }
    const k = wahl(KUNDEN), st = STAMM[k], lieb = st ? kann.filter(p => st.mag.includes(p)) : [], treu = S.treue(k), p = lieb.length && Math.random() < .5 + .1 * treu ? wahl(lieb) : wahl(kann);
    // Manche Kunden wollen ein bestimmtes Filament und zahlen dafür
    const sicher = PRODUKTE[p].tech === 'pla' ? Object.keys(FILAMENTE).filter(m => (!PRODUKTE[p].nur || PRODUKTE[p].nur.includes(m)) && s.drucker.some(d => S.kannFilament(d, m) === true && S.bauraum(d) >= FILAMENTE[m].raum)) : [];
    const m = sicher.length > 1 && Math.random() < .5 ? wahl(sicher) : null, fm = m || (PRODUKTE[p].nur && PRODUKTE[p].nur[0]);
    const rate = s.drucker.filter(d => S.kannProdukt(d, p) === true && (!fm || S.kannFilament(d, fm) === true)).reduce((a, d) => a + S.tempo(d), 0) / PRODUKTE[p].zeit;
    // Lieber wenige Teile, die gut bezahlt werden, als Berge vom Gleichen
    const viel = Math.max(3, rate * rnd(25, 60)), n = Math.round(viel < 8 ? viel : 8 + Math.pow(viel - 8, .62));
    const a = { id: s.naechsteId++, p, n, da: 0, kunde: k, frist: Math.round((n / rate * 2 + 60) / 10) * 10, bis: 100,
      wofuer: wahl(S.fest() && Math.random() < .35 ? FESTE[S.fest().id].anlass : ANLASS[p]), lohn: Math.round((n + Math.min(n * .5, .15 * (viel - n))) * S.grundpreis(p) * S.wert(p, fm) * rnd(1.5, 2) / 5) * 5, ruf: [3, 5, 8, 12][s.ort] + Math.round(rnd(0, 2)) };
    if (m) { a.m = m; a.ruf += 1 + s.ort; }
    if (s.stat.auftraege && Math.random() < .4) { a.f = wahl(Object.keys(FARBEN)); a.lohn = Math.round(a.lohn * 1.25 / 5) * 5; a.ruf++; }
    a.ruf = Math.round(a.ruf * (1 + bonus('ruf') + .2 * pat('ruf') + .1 * tf('karte')));
    // Großaufträge lohnen sich über die Menge. Je Teil zahlen sie etwas weniger als normale.
    if (s.ort && Math.random() < .16) { a.gross = true; a.n = Math.round(a.n * 2.2); a.lohn = Math.round(a.lohn * 2 / 5) * 5; a.ruf = Math.round(a.ruf * 1.8); a.frist = Math.round(a.frist * 1.9 / 10) * 10; }
    a.lohn = Math.round(a.lohn * (1 + .02 * S.gemuet()) / 5) * 5;
    if (treu) a.lohn = Math.round(a.lohn * (1 + .05 * treu) / 5) * 5;
    if (s.team.some(w => w.art === 'buero' && hat(w, 'charme'))) a.ruf = Math.round(a.ruf * 1.1);
    s.angebote.push(a);
    melde('angebot', { a });
  }

  // ---- Projekte. Ohne Frist, immer nur eines, was druckbar ist steht vorn
  const projektGeht = i => PROJEKTE[i].teile.filter(([p]) => !s.drucker.some(d => S.kannProdukt(d, p) === true)).map(t => t[0]);
  S.projekte = () => {
    const l = PROJEKTE.map((_, i) => ({ i, fehlt: projektGeht(i), mal: (s.werke[i] || { mal: 0 }).mal })).sort((a, b) => a.mal - b.mal || a.i - b.i), runde = Math.min(...l.map(x => x.mal));
    const offen = l.filter(x => !x.fehlt.length), neu = offen.filter(x => x.mal === runde);
    return [...(neu.length ? neu : offen).slice(0, 3), ...l.filter(x => x.fehlt.length && x.mal === runde).slice(0, 1)];
  };
  S.projektLohn = i => Math.round(Math.max(PROJEKTE[i].teile.reduce((a, [p, n]) => a + n * S.grundpreis(p), 0) * 3, S.proMinute() * 2) * (1 + .2 * tf('hand')) / 5) * 5;
  S.projektRuf = () => Math.round([7, 12, 20, 34][s.ort] * (1 + .1 * tf('karte')));
  S.starteProjekt = i => {
    if (!PROJEKTE[i]) return 'Das gibt es nicht.'; if (s.projekt) return 'Mach erst das Projekt fertig, das du schon hast.';
    if (projektGeht(i).length) return `Dafür brauchst du noch: ${projektGeht(i).map(p => PRODUKTE[p].n).join(', ')}.`;
    s.projekt = { i, lohn: S.projektLohn(i), ruf: S.projektRuf(), teile: PROJEKTE[i].teile.map(([p, n]) => ({ p, n, da: 0, ton: [], projekt: 1 })) }; return true;
  };
  S.lassProjekt = () => { s.projekt = null; return true; };
  function projektFertig() {
    const p = s.projekt; s.projekt = null; s.werke[p.i] = { mal: (s.werke[p.i] || { mal: 0 }).mal + 1, ton: p.teile.map(t => t.ton) };
    einnahme(p.lohn); s.ruf += p.ruf; s.kapseln++; s.splitter += PROJEKTSPLITTER; s.leben.projekte++; melde('projekt', { p });
  }

  // ---- Wunschaufträge: der Kunde beschreibt nur, wofür er die Teile braucht. Filament, Farbe und Profil sucht man selbst aus.
  // ---- Lebendige Welt: Jahreszeit und Feste nach echtem Datum, Wetter nach Spieltag. Alles nur schön, nichts davon kostet etwas.
  let uhrzeit = () => new Date();
  S.setzeDatum = f => { uhrzeit = f || (() => new Date()); };
  S.jahreszeit = () => ['winter', 'winter', 'fruehling', 'fruehling', 'fruehling', 'sommer', 'sommer', 'sommer', 'herbst', 'herbst', 'herbst', 'winter'][uhrzeit().getMonth()];
  const JAHRESZEIT = { fruehling: 'Frühling', sommer: 'Sommer', herbst: 'Herbst', winter: 'Winter' };
  const ostern = j => { const a = j % 19, b = j / 100 | 0, c = j % 100, h = (19 * a + b - (b / 4 | 0) - ((b - ((b + 8) / 25 | 0) + 1) / 3 | 0) + 15) % 30, l = (32 + 2 * (b % 4) + 2 * (c / 4 | 0) - h - c % 4) % 7, m = (a + 11 * h + 22 * l) / 451 | 0, x = h + l - 7 * m + 114; return new Date(j, (x / 31 | 0) - 1, x % 31 + 1); };
  // von und bis als [Monat, Tag], beide Tage zählen mit
  const FESTE = {
    neujahr:    { n: 'Neujahr', von: [12, 31], bis: [1, 6], gruss: 'Ein frohes neues Jahr! Nachts steigen Raketen auf.', anlass: ['für den Glückstisch', 'als Glücksbringer fürs neue Jahr'] },
    valentin:   { n: 'Valentinstag', von: [2, 11], bis: [2, 15], gruss: 'Überall hängen Herzen.', anlass: ['für jemand ganz Besonderen', 'als kleine Liebeserklärung'] },
    ostern:     { n: 'Ostern', gruss: 'Auf der Wiese liegen bunte Eier.', anlass: ['fürs Osternest', 'für die Eiersuche im Hof'] },
    mai:        { n: 'Maifest', von: [4, 30], bis: [5, 4], gruss: 'Auf der Wiese steht der Maibaum.', anlass: ['für den Maibaum', 'für den Tanz in den Mai'] },
    sommerfest: { n: 'Sommerfest', von: [6, 20], bis: [6, 30], gruss: 'Die Nachbarschaft feiert mit Zelt und Lampions.', anlass: ['fürs Sommerfest', 'für die Tombola'] },
    ernte:      { n: 'Herbstfest', von: [9, 28], bis: [10, 7], gruss: 'Strohballen und Kürbisse stehen bereit.', anlass: ['für den Herbstmarkt', 'für die Erntetafel'] },
    halloween:  { n: 'Halloween', von: [10, 25], bis: [11, 1], gruss: 'Die Kürbisse leuchten im Dunkeln.', anlass: ['für die Gruselparty', 'als Deko für die Haustür'] },
    weihnacht:  { n: 'Weihnachten', von: [12, 1], bis: [12, 27], gruss: 'Auf der Wiese leuchtet der große Baum.', anlass: ['für den Gabentisch', 'für den Weihnachtsbaum'] },
  };
  const festTage = (id, j) => {
    if (id === 'ostern') { const o = ostern(j); return [new Date(j, o.getMonth(), o.getDate() - 7), new Date(j, o.getMonth(), o.getDate() + 1)]; }
    const f = FESTE[id]; return [new Date(j - (f.von[0] > f.bis[0] ? 1 : 0), f.von[0] - 1, f.von[1]), new Date(j, f.bis[0] - 1, f.bis[1])];
  };
  // Alle Feste in zeitlicher Folge, das laufende oder nächste zuerst. jahr ist das Jahr, in dem das Fest endet
  S.kalender = () => {
    const d = uhrzeit(), heute = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    return Object.keys(FESTE).map(id => { for (let j = heute.getFullYear(); ; j++) { const [von, bis] = festTage(id, j); if (bis >= heute) return { id, von, bis, jahr: j, jetzt: von <= heute }; } }).sort((a, b) => a.von - b.von);
  };
  let festMerk = null, festTag = '';
  S.fest = () => { const d = uhrzeit(), t = d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate(); if (t !== festTag) { festTag = t; festMerk = S.kalender().find(f => f.jetzt) || null; } return festMerk; };
  S.paeckchenDa = () => { const f = S.fest(); return !!f && !s.feste[f.id + f.jahr]; };
  S.nimmPaeckchen = () => { if (!S.paeckchenDa()) return 'Dieses Päckchen hast du schon geöffnet.'; const f = S.fest(); s.feste[f.id + f.jahr] = 1; s.kapseln++; melde('paeckchen', { f }); return true; };
  S.festeVon = id => Object.keys(s.feste).filter(k => k.replace(/\d+$/, '') === id).length;
  // Das Wetter bleibt zwei Spieltage gleich
  const WETTER = { klar: 'Sonnig', wolken: 'Bewölkt', regen: 'Regen', schnee: 'Schnee', bluete: 'Blütenwind', laub: 'Laubwind' };
  const WETTERLAGE = { fruehling: ['klar', 'bluete', 'klar', 'regen', 'wolken'], sommer: ['klar', 'klar', 'wolken', 'klar', 'regen'], herbst: ['laub', 'klar', 'regen', 'laub', 'wolken'], winter: ['schnee', 'klar', 'schnee', 'wolken', 'schnee'] };
  S.wetter = () => { if (s.feuchtZeit > 0) return 'regen'; const b = Math.floor(s.t / TAG / 2), h = Math.abs(Math.sin(b * 12.9898 + 4.1) * 43758.5453) % 1; return WETTERLAGE[S.jahreszeit()][Math.floor(h * 5)]; };

  // ---- Besondere Gäste: kommen statt eines normalen Wunschauftrags und bitten um etwas Bestimmtes
  const GAESTE = {
    astro:    { n: 'Nova Sternberg', wer: 'aus der Raumstation', t: 'Da oben schwebt ständig etwas davon. Hast du Ersatz für mich?', dank: 'Grüße aus der Umlaufbahn! Hier oben dreht sich alles um deine Teile, sogar wörtlich.' },
    koch:     { n: 'Bela Pfeffer', wer: 'aus der Sterneküche', t: 'Mein Menü braucht ein Extra, das niemand sonst hat.', dank: 'Alle haben gefragt, wo ich das herhabe. Das Dessert blieb dafür fast liegen.' },
    musik:    { n: 'Lou Saitenklang', wer: 'spielt auf der Straße', t: 'Ich spiele heute vor deiner Tür. Druckst du mir etwas für die Bühne?', dank: 'Das nächste Lied handelt von deiner Werkstatt. Es hat drei Strophen.' },
    erfinder: { n: 'Professor Quirl', wer: 'aus dem Erfinderclub', t: 'Meine Maschine ist fast fertig! Es fehlt nur noch eine Kleinigkeit.', dank: 'Sie läuft! Was sie genau macht, finde ich auch noch heraus.' },
    oma:      { n: 'Oma Hilde', wer: 'von gegenüber', t: 'Ihr Lieben, macht ihr mir etwas Schönes für die ganze Familie?', dank: 'Die Enkel haben sich so gefreut. Nächstes Mal bringe ich Kuchen mit.' },
    kapitaen: { n: 'Käpt’n Tau', wer: 'vom Hafen', t: 'Mein Schiff legt morgen ab, und an Bord fehlt noch etwas.', dank: 'Ahoi! Es hat Sturm, Salz und eine neugierige Möwe überstanden.' },
    zauber:   { n: 'Mirabella Hut', wer: 'zaubert im Varieté', t: 'Ich brauche etwas, das ich verschwinden lassen kann.', dank: 'Der Trick hat geklappt. Jetzt müsste ich nur wissen, wo alles geblieben ist.' },
    detektiv: { n: 'Kim Lupe', wer: 'ermittelt in der Nachbarschaft', t: 'Ein Fall, eine Spur, und mir fehlt ein Beweisstück zum Vergleichen.', dank: 'Fall gelöst! Es war die Katze. Dein Beweisstück steht jetzt im Regal.' },
  };
  S.wunschText = a => a.wunsch.g && GAESTE[a.wunsch.g] ? { t: GAESTE[a.wunsch.g].t, tipp: 'Filament und Profil sind egal, nur die Farbe zählt.' } : WUENSCHE[a.wunsch.i];

  // ---- Dankespost: Briefe mit Foto. Gespeichert wird nur, worum es geht, der Text steht hier.
  const DANK = {
    'Café Lötkolben': ['Seit gestern fragen alle Gäste, wo es das zu kaufen gibt.', 'Der Kaffee schmeckt gleich doppelt so gut. Komm vorbei, der nächste geht aufs Haus.'],
    'Spieleladen Würfelglück': ['Unsere Runde ging bis halb drei. Deine Teile haben jede Schlacht überlebt.', 'Gewonnen habe ich nicht, aber ich hatte die schönsten Sachen am Tisch.'],
    'Stadtgärtnerei': ['Bei uns blüht alles, und deine Teile stehen mittendrin.', 'Die Tomaten wachsen seitdem schneller. Zufall ist das bestimmt nicht.'],
    'Fahrradladen Kette': ['Hält. Mehr kann ich gar nicht sagen. Doch: Danke!', 'Habe die erste Probefahrt gemacht. Nichts klappert, alles gut.'],
    'Modellbauclub': ['Nachgemessen: auf den Zehntelmillimeter genau. Der ganze Club ist begeistert.', 'Auf der Ausstellung gab es dafür den zweiten Platz. Den ersten bekam ein Zeppelin.'],
    'Theater am Kanal': ['Die Premiere war ausverkauft, und in der ersten Reihe hat jemand geweint. Vor Freude!', 'Aus der letzten Reihe sieht es aus wie echt. Aus der ersten auch.'],
    'Praxis Dr. Zahn': ['Passt auf Anhieb. Im Wartezimmer hängt jetzt ein Foto von euch.', 'Sogar die Kinder lächeln. Das will hier etwas heißen.'],
    'Zirkus Fantasto': ['Manege frei! Das Publikum hat geklatscht, bis das Zelt wackelte.', 'Der Löwe hat sich verliebt. Wir brauchen bald Nachschub.'],
  }, DANK_ALLE = ['Alles ist gut angekommen. Das Foto musste einfach sein.', 'Danke für die schöne Arbeit. Es steht schon auf dem besten Platz.'];
  S.postText = b => b.g && GAESTE[b.g] ? GAESTE[b.g].dank : (DANK[b.k] || DANK_ALLE)[b.i] || DANK_ALLE[0];
  function dankpost(a) {
    const g = a.wunsch && a.wunsch.g, stamm = !!STAMM[a.kunde], erst = stamm && !s.post.some(b => b.k === a.kunde);
    if (a.endlos || !(g || erst || Math.random() < (stamm ? .2 : .06))) return;
    const l = DANK[a.kunde] || DANK_ALLE, b = { id: s.naechsteId++, k: a.kunde, g: g || '', p: a.p, n: a.n, f: a.f || '', m: a.m || '', i: erst ? 0 : Math.floor(Math.random() * l.length), tag: S.tag(), neu: 1 };
    s.post.unshift(b); if (s.post.length > 40) s.post.pop(); melde('post', { b });
  }
  S.liesPost = () => { for (const b of s.post) b.neu = 0; };

  // ---- Werkstatttier: ein kleiner Roboter aus selbst gedruckten Teilen. Die Farben der Teile werden seine Farben.
  const TIER = [['anhaenger', 6, 'Ketten und Gelenke'], ['knopf', 4, 'Augen und Knöpfe'], ['haken', 2, 'Gehäuse']];
  S.tierDa = () => !!(s.tier && !s.tier.teile);
  S.baueTier = () => { if (s.tier) return 'Dein Werkstatttier gibt es schon.'; s.tier = { teile: TIER.map(([p, n]) => ({ p, n, da: 0, f: '' })), name: '', lieb: 0, fund: '' }; return true; };
  function tierFertig() { const t = s.tier.teile; gemuetNeu(() => { Object.assign(s.tier, { koerper: t[2].f, augen: t[1].f, kette: t[0].f, name: 'Schräubchen', teile: null }); }); melde('tier'); }
  S.nenneTier = n => { n = String(n).replace(/[<>"&]/g, '').trim().slice(0, 16); if (!n || !S.tierDa()) return 'Gib deinem Tier einen Namen.'; s.tier.name = n; return true; };
  S.faerbeTier = (was, f) => { if (!S.tierDa() || !['koerper', 'kette'].includes(was) || (f && !FARBEN[f])) return false; s.tier[was] = f; return true; };
  // Einmal am echten Tag hat es beim ersten Streicheln etwas gefunden
  S.streichle = () => { if (!S.tierDa()) return false; s.tier.lieb++; const d = uhrzeit(), h = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; if (s.tier.fund === h) return true; s.tier.fund = h; s.splitter++; return 'fund'; };

  const WUENSCHE = [
    { t: 'Sie stehen das ganze Jahr draußen in der Sonne.', m: ['asa'], tipp: 'Such ein Filament, das wetterfest ist.' },
    { t: 'Sie müssen sich biegen lassen, ohne zu brechen.', m: ['tpu'], tipp: 'Such ein Filament, das flexibel ist.' },
    { t: 'Ich möchte sie auch im Dunkeln finden.', m: ['leucht'], tipp: 'Such ein Filament, das nachleuchtet.' },
    { t: 'Sie sollen aussehen wie vom Tischler.', m: ['holz'], tipp: 'Such ein Filament, das nach Holz aussieht.' },
    { t: 'Auf der Bühne darf es ruhig funkeln.', m: ['glitzer'], tipp: 'Such ein Filament mit Glitzer.' },
    { t: 'Sie werden oft nass.', m: ['petg', 'asa'], tipp: 'Such ein Filament, das Wasser verträgt.' },
    { t: 'Sie bekommen Schläge ab und werden heiß.', m: ['pc', 'peek'], tipp: 'Such ein schlagfestes Filament, das Hitze verträgt.' },
    { t: 'So leicht und steif wie möglich, bitte.', m: ['pacf'], tipp: 'Such ein Filament mit Kohlefaser.' },
    { t: 'Man soll keine einzige Schicht sehen.', pr: 0, tipp: 'Wähle das Druckprofil mit den dünnsten Schichten.' },
  ];
  S.WUENSCHE = WUENSCHE;
  function neuerWunsch() {
    const moegl = [];
    for (const p in PRODUKTE) { const l = s.drucker.filter(d => S.kannProdukt(d, p) === true); if (l.length) WUENSCHE.forEach((w, i) => {
      const m = w.m && w.m.filter(m => PRODUKTE[p].tech === 'pla' && (!PRODUKTE[p].nur || PRODUKTE[p].nur.includes(m)) && l.some(d => S.kannFilament(d, m) === true));
      if (!w.m || m.length) moegl.push([p, i, l, m ? m[0] : PRODUKTE[p].nur ? PRODUKTE[p].nur[0] : null]); }); }
    if (!moegl.length) return;
    if (s.leben.wunsch && Math.random() < .4) {   // ein besonderer Gast, am liebsten jemand, der noch nie da war
      const [p, , l] = wahl(moegl), w = Math.min(...Object.keys(GAESTE).map(g => s.gaeste[g] || 0)), g = wahl(Object.keys(GAESTE).filter(g => (s.gaeste[g] || 0) === w)), n = Math.max(2, Math.round(60 * Math.min(...l.map(d => S.tempo(d))) / PRODUKTE[p].zeit)), m = PRODUKTE[p].nur ? PRODUKTE[p].nur[0] : null;
      const a = { id: s.naechsteId++, p, n, da: 0, kunde: GAESTE[g].n, frist: 1e9, bis: 1e9, f: wahl(Object.keys(FARBEN)), wunsch: { i: -1, g, m: null, pr: null }, lohn: Math.round(Math.max(n * S.grundpreis(p) * S.wert(p, m, 1) * 3, S.proMinute() * 1.5) / 5) * 5, ruf: [6, 10, 16, 24][s.ort] };
      s.angebote.push(a); melde('gast', { a }); return;
    }
    const i = wahl([...new Set(moegl.map(x => x[1]))]), [p, , l, m] = wahl(moegl.filter(x => x[1] === i)), w = WUENSCHE[i], k = wahl(Object.keys(STAMM));
    const n = Math.max(2, Math.round(60 * Math.min(...l.map(d => S.tempo(d))) / PRODUKTE[p].zeit));
    const a = { id: s.naechsteId++, p, n, da: 0, kunde: k, frist: 1e9, bis: 1e9, f: wahl(Object.keys(FARBEN)), wunsch: { i, m: w.m || null, pr: w.pr == null ? null : w.pr },
      lohn: Math.round(Math.max(n * S.grundpreis(p) * S.wert(p, m, w.pr == null ? 1 : w.pr) * 3, S.proMinute() * 1.5) / 5) * 5, ruf: [6, 10, 16, 24][s.ort] };
    s.angebote.push(a); melde('wunsch', { a });
  }

  // ---- Team
  function geh(w, x, z) {
    const g = GASSE();   // mit Förderstraße laufen alle links an den Bändern vorbei, statt über das Sammelband zu steigen
    w.weg = Math.abs(w.z - z) > .4 ? [[g, w.z], [g, z], [x, z]] : [[x, z]];
  }
  const traegt = w => Object.values(w.last).reduce((a, b) => a + b, 0);
  function liefere(w) {
    for (const p in w.last) if (lv('strasse')) aufsBand(p, w.last[p], w.x, w.z + BANDZ - GEHZ()); else ablegen(p, w.last[p], S.raum().dock, verpackt(1));
    w.last = {};
  }
  function arbeite(w, dt) {
    if (w.weg.length) {
      let rest = dt * 3 * (w.art === 'pack' ? 1 + .15 * lv('wagen') : 1.2) * (1 + bonus('team') + zi('pause')) * (s.aktiv.team ? 2 : 1) * teamTempo(w);
      while (rest > 0 && w.weg.length) {
        const [x, z] = w.weg[0], dx = x - w.x, dz = z - w.z, l = Math.hypot(dx, dz);
        if (l <= rest) { w.x = x; w.z = z; w.weg.shift(); rest -= l; }
        else { w.x += dx / l * rest; w.z += dz / l * rest; w.dir = Math.atan2(dx, dz); rest = 0; }
      }
      return;
    }
    if (w.t > 0) { w.t -= dt; return; }
    const d = w.ziel && s.drucker.find(d => d.id === w.ziel);
    const vergeben = new Set([...s.team, ...s.bots].map(x => x !== w && x.ziel).filter(Boolean));
    if (w.art === 'pack') {
      const max = 10 + 8 * lv('wagen') + (hat(w, 'stark') ? 8 : 0);
      if (w.ziel === 'dock') { lerne(w, 1 + traegt(w) / 10); liefere(w); w.ziel = null; w.t = .3; return; }
      if (d) {
        const n = Math.min(d.aus, max - traegt(w));
        if (n > 0) { d.aus -= n; w.last[stapel(d)] = (w.last[stapel(d)] || 0) + n; w.t = .35; w.dir = Math.PI; }
        if (lv('strasse') && traegt(w)) { lerne(w, 1 + traegt(w) / 10); liefere(w); w.dir = 0; }   // umdrehen und aufs Band
        w.ziel = null; return;
      }
      const naechster = traegt(w) < max && s.drucker.filter(d => d.aus && !vergeben.has(d.id) && (d.aus >= S.ablage() || !S.armVon(d))).sort((a, b) => b.aus - weit(w, b) - a.aus + weit(w, a))[0];
      if (naechster) { zu(w, naechster); return; }
      if (traegt(w)) { const k = S.raum().dock; w.ziel = 'dock'; if (!lv('strasse')) geh(w, k.x, k.z); }
      else w.ziel = null;
    } else if (w.art === 'buero') {
      w.t = 2;
      const a = S.normale().length < 3 && s.angebote.filter(a => !a.wunsch && S.druckenFuer(a)).sort((a, b) => b.ruf - a.ruf)[0];
      if (a) { S.nimmAn(a.id); lerne(w, 12); melde('disponent', { a }); }
      else if (lv('schlange') > 2) {   // plant ein, was noch keiner druckt. Groß- und Wunschaufträge bleiben dir.
        const neu = a => !a.gross && !a.wunsch && !a.endlos && !S.druckenFuer(a) && S.planbar(a).some(d => !d.plan.length), da = S.normale().find(a => neu(a) && !S.geplantBei(a)), b = !da && S.normale().length < 3 && s.angebote.filter(neu).sort((a, b) => b.ruf - a.ruf)[0];
        if (b) { S.nimmAn(b.id); lerne(w, 12); melde('disponent', { a: b }); } if (da || b) S.planeAuftrag((da || b).id);
      }
    } else {
      if (d) {
        if (d.fehl && !w.schraubt) { w.schraubt = true; w.t = 2; w.dir = Math.PI; return; }
        if (!d.fehl && d.zust < .5 && !w.schraubt) { w.schraubt = true; w.t = 2; w.dir = Math.PI; return; }
        lerne(w, 4); if (d.fehl) { if (hat(w, 'retter') && Math.random() < .5) S.rette(d.id); else S.repariere(d.id); } else if (d.zust < .5) S.warte(d.id);
        w.schraubt = false; w.ziel = null; return;
      }
      w.ziel = null; w.schraubt = false;
      const k = s.drucker.find(d => d.fehl && !vergeben.has(d.id)) || s.drucker.filter(d => d.zust < .4 && !vergeben.has(d.id) && S.wartungPreis(d) < s.geld * .5).sort((a, b) => a.zust - b.zust)[0];
      if (k) zu(w, k);
    }
  }
  function zu(w, d) { const p = S.platzPos(d.platz); w.ziel = d.id; geh(w, p.x, p.z + GEHZ()); }
  // ---- Roboter: holen ab wie Packer, fahren zum Laden aber links herum an die Wand
  function rolle(b, i, dt) {
    const l = S.ladePlatz(i), links = S.raum().x0 + 1, daheim = Math.abs(b.z - l.z) < .05 && Math.abs(b.x - l.x) < .05;
    if (b.weg.length) {
      const [x, z] = b.weg[0], dx = x - b.x, dz = z - b.z, w = Math.hypot(dx, dz), eng = s.team.some(t => Math.hypot(t.x - b.x, t.z - b.z) < .75), v = Math.min(w, dt * ROBO.tempo * (eng ? .5 : 1));   // neben Leuten fährt er langsam
      if (w) { b.x += dx / w * v; b.z += dz / w * v; b.dir = Math.atan2(dx, dz); } b.akku = Math.max(0, b.akku - v / ROBO.weit); if (w - v < 1e-4) b.weg.shift(); return;
    }
    if (b.t > 0) { b.t -= dt; return; }
    const voll = traegt(b), fahre = (x, z) => { if (b.z < l.z + .3) b.weg = [[links, b.z], [links, z], [x, z]]; else geh(b, x, z); };
    if (b.ziel === 'dock') { b.teile += voll; liefere(b); b.ziel = null; b.t = .4; return; }
    if (b.ziel === 'laden') { b.dir = 0; b.akku = Math.min(1, b.akku + dt / 14); if (b.akku < .95) return; b.ziel = null; }
    const d = b.ziel && s.drucker.find(d => d.id === b.ziel);
    if (d) {
      const n = Math.min(d.aus, ROBO.traegt - voll); if (n > 0) { d.aus -= n; b.last[stapel(d)] = (b.last[stapel(d)] || 0) + n; b.t = .6; }
      if (lv('strasse') && traegt(b)) { b.teile += traegt(b); liefere(b); } b.ziel = null; return;
    }
    b.ziel = null;
    const vergeben = new Set([...s.team, ...s.bots].map(x => x !== b && x.ziel).filter(Boolean)), fern = d => { const p = S.platzPos(d.platz); return .15 * (Math.abs(p.x - b.x) + Math.abs(p.z - b.z)); };
    const k = b.akku > .15 && voll < ROBO.traegt && s.drucker.filter(d => d.aus && !vergeben.has(d.id) && (d.aus >= S.ablage() || S.planWartet(d) || !S.armVon(d))).sort((x, y) => y.aus - fern(y) - x.aus + fern(x))[0];
    if (k) { const p = S.platzPos(k.platz); b.ziel = k.id; fahre(p.x, p.z + GEHZ()); return; }
    if (voll) { const o = S.raum().dock; b.ziel = 'dock'; if (!lv('strasse')) fahre(o.x, o.z); return; }
    if (daheim) { if (b.akku < .95) b.ziel = 'laden'; else b.dir = 0; return; }
    b.ziel = 'laden'; b.weg = [[links, b.z], [links, l.z], [l.x, l.z]];
  }
  // Mit Band lohnt es sich, erst die eigene Reihe abzulaufen
  const weit = (w, d) => { if (!lv('strasse')) return 0; const p = S.platzPos(d.platz), g = GASSE(); return .25 * (Math.abs(w.z - p.z - GEHZ()) > .4 ? w.x - g + Math.abs(w.z - p.z) + p.x - g : Math.abs(w.x - p.x)); };

  // ---- Zeit
  S.schritt = dt => { while (dt > 0) { const h = Math.min(dt, .1); tick(h); dt -= h; } };
  let pruefe = 0;
  function ursache(d) { const r = S.risiko(d); let w = Math.random() * Object.values(r).reduce((a, b) => a + b, 0); for (const g in r) if ((w -= r[g]) <= 0 && r[g]) return g; return 'haftung'; }
  function tick(dt) {
    const tagVorher = S.tag();
    s.t += dt;
    const ablage = S.ablage();
    if (s.still > 0) s.still -= dt;
    for (const d of s.still > 0 ? [] : s.drucker) {
      if (d.fehl || d.id === wartet) continue;
      if (!d.laeuft) {
        d.leer = false;
        if (d.plan.length || d.jetzt) { if (planWeiter(d)) continue; } if (d.aus >= ablage) continue;
        const m = S.stoff(d); const kg = S.kg(d); if (s.lager[m] < kg) { d.leer = true; continue; }
        d.je = Math.min(DRUCKER[d.art].platte, Math.floor(s.lager[m] / kg + 1e-9), d.jetzt ? Math.max(1, d.jetzt.n) : 1e9);
        s.lager[m] = Math.max(0, s.lager[m] - kg * d.je);
        d.laeuft = true; d.fort = 0;
        d.fehlBei = s.stat.teile >= 12 && Math.random() < S.fehler(d) ? rnd(.25, .8) : 0;
      }
      d.fort += dt * S.tempo(d) / PRODUKTE[d.produkt].zeit / (d.je || 1);
      d.zust = Math.max(0, d.zust - dt / 1100 * [.8, 1, 1.3, 2][d.profil] * (s.hart ? 1.4 : .6) * (1 - .25 * lv('wartung')) * (d.fil && FILAMENTE[d.fil].hart && !S.gehaertet(d) ? 2 : 1));
      if (d.fehlBei && d.fort >= d.fehlBei) { d.fehl = true; d.grund = ursache(d); s.stat.fehl++; melde('fehldruck', { d }); }
      else if (d.fort >= 1) { d.fort = 1; d.laeuft = false; d.aus += d.je || 1; if (d.jetzt && planPasst(d)) d.jetzt.n -= d.je || 1; const r = S.routine(d); d.teile = (d.teile || 0) + (d.je || 1); melde('fertig', { d }); if (S.routine(d) > r) melde('routine', { d, r: r + 1 }); }
    }
    for (const g of s.arme) greife(g, dt);
    for (const t of s.strecke) t.rest -= dt;
    if (S.zumLager.length) { for (const t of S.zumLager) t.rest -= dt; S.zumLager = S.zumLager.filter(t => t.rest > 0); }
    if (s.strecke.length && s.strecke.some(t => t.rest <= 0)) { const l = s.strecke.filter(t => t.rest <= 0); s.strecke = s.strecke.filter(t => t.rest > 0); l.forEach(vomBand); }
    if (s.teamPause > 0) s.teamPause -= dt; else for (const w of s.team) arbeite(w, dt);
    s.bots.forEach((b, i) => rolle(b, i, dt));
    if (s.feuchtZeit > 0) s.feuchtZeit -= dt;
    if (s.kampf && (s.kampf.rest -= dt) <= 0) s.kampf = null;
    if (s.ereignis) { if (s.hart && (s.ereignis.rest -= dt) <= 0) S.entscheide(EREIGNISSE[s.ereignis.id].wahl.length - 1); }
    else if (s.stat.teile > 40 && (s.bisEreignis -= dt) <= 0) { s.bisEreignis = rnd(150, 260) * (s.hart ? 1 : 1.6); neuesEreignis(); }
    s.ich = (s.ich || 0) + (S.proMinute() - (s.ich || 0)) * Math.min(1, dt / 30);
    for (const r of s.rivalen) r.kraft += (Math.max(30 * (r.i + 1), s.ich * RIVALEN[r.i].ziel * (1 + .2 * Math.sin(s.t / 170 + r.i * 2))) - r.kraft) * dt / 400;
    if (s.hart) for (const v of s.vertragAngebote) v.bis -= dt;
    s.vertragAngebote = s.vertragAngebote.filter(v => v.bis > 0);
    if (S.vertragMax() && (s.bisVertrag -= dt) <= 0) { s.bisVertrag = rnd(70, 130); neuerVertrag(); }
    for (const p in s.nachfrage) s.nachfrage[p] += (1 - s.nachfrage[p]) * ERHOLUNG * dt;
    if (s.filialen) einnahme(S.filialProS() * dt);
    for (const b in s.aktiv) if ((s.aktiv[b] -= dt) <= 0) delete s.aktiv[b];
    if (s.drohne) { if ((s.drohne.rest -= dt) <= 0) s.drohne = null; else if (!s.hart && s.drohne.rest < 3) s.drohne.rest += 2 * Math.PI / .42; }   // gemütlich: kreist, bis jemand sie antippt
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

    for (const a of s.auftraege) if (s.hart || a.endlos) a.rest -= dt;
    for (const a of s.auftraege.filter(a => a.rest <= 0)) { if (a.endlos) { melde('endlosWeg', { a }); continue; } if (s.stamm[a.kunde]) s.stamm[a.kunde]--; s.ruf = Math.max(0, s.ruf - 2); melde('auftragWeg', { a }); }
    s.auftraege = s.auftraege.filter(a => a.rest > 0);
    if (s.hart) for (const a of s.angebote) a.bis -= dt;
    s.angebote = s.angebote.filter(a => a.bis > 0);
    if ((s.bisAngebot -= dt) <= 0) { s.bisAngebot = rnd(22, 40) / (1 + .06 * S.gemuet()); const l = s.angebote.filter(a => !a.wunsch); if (l.length >= 4 && !s.hart) s.angebote.splice(s.angebote.indexOf(l[0]), 1); if (l.length < 4 || !s.hart) neuesAngebot(); }
    if (s.stat.auftraege >= 2 && !s.angebote.some(a => a.wunsch) && !s.auftraege.some(a => a.wunsch) && (s.bisWunsch -= dt) <= 0) { s.bisWunsch = rnd(70, 130); neuerWunsch(); }

    ausLager();
    if (s.trend && (s.trend.rest -= dt) <= 0) s.trend = null;
    if (lv('auto')) for (const m in s.lager) {
      const max = S.lagerMax();
      if (s.lager[m] < max * .25 && s.drucker.some(d => S.stoff(d) === m)) {
        const kg = Math.min(max * .4, Math.max(0, s.geld) / S.kgPreis(m));
        if (kg > .1) { s.geld -= kg * S.kgPreis(m); s.lager[m] += kg; }
      }
    }
    // Rettungsring: nie ohne Material und Geld festsitzen
    if ((!s.hart || s.t < 600) && s.lager.pla < .02 && s.geld < 1.4 * STOFF.pla.preis * Math.max(1, S.lagerMax() / 10) && !s.drucker.some(d => d.aus || d.laeuft || d.fehl)) {
      const d = s.drucker.find(d => d.fil); s.lager.pla += 1; d.leer = false; d.fil = 'pla'; if (PRODUKTE[d.produkt].nur) d.produkt = 'anhaenger'; melde('spende');
    }

    if (S.tag() !== tagVorher) {
      vertragsTag();
      const k = S.tageskosten(), bezahlt = Math.min(k.summe, Math.max(0, s.geld - 40));
      s.geld -= s.hart ? k.summe : bezahlt;
      if (s.hart && s.geld < 0) { if (++s.minus >= 3) { S.gruendeNeu(true); return; } melde('minus', { n: 3 - s.minus }); } else s.minus = 0;
      melde('tag', { bezahlt, k });
      for (const m in s.kurs) s.kurs[m] = Math.min(1.45, Math.max(.7, s.kurs[m] + rnd(-.18, .18)));
      if (S.tag() % 6 === 0 && s.stat.teile > 30) { s.messe = { rest: TAG, ab: s.stat.umsatz, ziel: Math.max(200, S.proMinute() * TAG / 60) }; melde('messe'); }
      if (S.tag() > 1 && (!s.mode || S.tag() >= s.mode.bis)) { s.mode = { f: wahl(Object.keys(FARBEN).filter(f => !s.mode || f !== s.mode.f)), bis: S.tag() + 4 }; melde('mode', { f: s.mode.f }); }
      if (S.tag() % 2 === 1) {
        const p = wahl(Object.keys(PRODUKTE).filter(S.produktFrei));
        s.trend = { p, rest: 75 }; melde('trend', { p });
      }
    }
    const z = S.zielJetzt();
    if (z.ok(s)) { s.ziel++; s.geld += z.geld; melde('ziel', { z }); }
  }
  // Gutschrift für die Zeit, in der das Spiel zu war: anfangs höchstens zwei Stunden und 40 % des Tempos
  S.offline = sek => {
    sek = Math.min(7200 * (1 + pat('offline')), sek);
    if (sek < 60 || !(s.team.length + s.arme.length + s.bots.length)) return 0;
    let b = Math.max(0, S.proMinute() / 60 - S.tageskosten().summe / TAG) * sek * (.4 + .12 * pat('offline') + Math.min(.2, .05 * (s.arme.length + s.bots.length)));
    sek *= RUHE; b *= RUHE; s.geld += b; S.bericht = { sek: sek / RUHE, geld: b, teile: Math.round(s.drucker.reduce((a, d) => a + S.tempo(d) / PRODUKTE[d.produkt].zeit, 0) * sek * .4), team: s.team.length, arme: s.arme.length, kosten: S.tageskosten().summe / TAG * sek }; return b;
  };

  Object.assign(S, { RUHE, TECH, STOFF, FILAMENTE, BAURAUM, PROFILE, UMBAU, GRUND, PRODUKTE, DRUCKER, ORTE, FORSCHUNG, TUEFTEL, PROJEKTSPLITTER, ARM, EINZEL, JAHRESZEIT, FESTE, WETTER, GAESTE, TIER, ROBO, PACKM, LOOK, STAMM, PROJEKTE, ANLASS, TREUE, RIVALEN, TALENTE, STUFEN, EREIGNISSE, INFILL, PREISE, EINST, WOCHE, TEAM, FILIALEN, ZIELE, ZIMMER, GEMUET, DEKO, BOOSTER, PATENTE, MEISTER, ROUTINE, ERFOLGE, FARBEN, PROBE, SERIE, FIGUREN, SELTEN, STERNE, MESSE, TAG, proFiliale: filialProS });
  root.Sim = S;
  if (typeof module !== 'undefined') module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);

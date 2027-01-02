# Druck-Imperium

3D-Tycoon-Spiel im Browser: Bau aus einer Garage mit einem Drucker ein 3D-Druck-Imperium auf.

**Spielen:** https://xnicoo48.github.io/druck-imperium/

Läuft am Computer und am Handy. Der Spielstand liegt nur in deinem Browser.

## Aufbau

Kein Build nötig. Lokal über einen kleinen Webserver starten, etwa `python3 -m http.server`, sonst lädt der Browser die 3D-Modelle nicht und das Spiel zeigt einfache Ersatzmodelle. Three.js und Schrift kommen aus dem Netz.

- `sim.js`: Spielregeln und alle Zahlen (Preise, Drucker, Produkte, Forschung), ohne Grafik
- `scene.js`: 3D-Welt mit Three.js
- `maschinen.js`: lädt die animierten Maschinen und verbindet sie mit dem Spiel
- `code/druckerei.js`, `modelle/`: das 3D-Druckerei-Paket, unverändert. Namen der Modelle und Teile nicht ändern, der Code braucht sie.
- `code/three-global.js`: reicht das geladene Three.js an Module weiter
- `ui.js`, `style.css`: Oberfläche, Eingaben, Speichern
- `test/bot.js`: spielt das Spiel samt Neugründung automatisch durch und lädt einen alten Spielstand (`test/altstand*.json`), `node test/bot.js 2`

Spielstände: neue Felder in `Sim.neu()` anlegen, IDs und die Reihenfolge der `ZIELE` nicht ändern.

## Hauptmenü

Das Spiel öffnet mit dem Hauptmenü (`MENUE` in `ui.js`) über der eigenen Werkstatt. Solange es offen ist, steht das Spiel. Der Verdienst in Abwesenheit kommt erst beim Weiterspielen, `offenSeit` merkt sich den Zeitpunkt. Ohne Spielstand wird erst nach „Spiel starten“ gespeichert.

## Einstieg

Neue Spiele starten mit einem kurzen Tutorial (`EINSTIEG` in `ui.js`). Jeder Schritt hat einen Text, eine Bedingung `ok` und ein Ziel `wo` für den Pfeil. Alte Spielstände ohne das Feld `tutor` überspringen es.

## Filament und Druck

- `FILAMENTE` in `sim.js`: Preis, Wert, Tempo, nötiger Bauraum, Feuchtigkeit und schnellstes Profil je Filament.
- `PROFILE`: Schichthöhe gegen Tempo, Preis und Fehlerrisiko. `UMBAU`: Gehäuse, Bauraumheizung, gehärtete Düse.
- `S.risiko(d)` liefert das Fehlerrisiko nach Ursache, daraus entsteht der Hinweis beim Fehldruck.
- Fertige Teile tragen Produkt, Filament und Profil im Schlüssel, etwa `topf:petg:1`.

## Spielsysteme

- Kein Ende: Endlosaufträge ab der Fabrik, Expansionen nach der letzten Filiale, Ziele ohne Obergrenze, Wochenziele.
- Gemütlich (Standard) oder hart. Gemütlich gibt es keine Fristen und Strafen, alles wartet. Hart hat Fristen, und drei Tage im Minus heißen Pleite.
- Grundtakt: `RUHE` in `sim.js`. Eine echte Sekunde bei 1× sind 0,5 Spielsekunden, `ui.js` rechnet Zeiten und Einnahmen für die Anzeige um.
- Lager für fertige Teile: `fertig`, `vorrat` und `regal` in `sim.js`. Neue Drucke gehen erst an Aufträge und Verträge, dann in den eingestellten Vorrat, der Rest wird verkauft (`ablegen`). Offene Aufträge bedienen sich selbst (`ausLager`).
- Farbe gilt je Drucker (`d.farbe`) und steckt im Stapel (Produkt:Filament:Profil:Zusatz:Farbe). Aufträge können eine Farbe verlangen, alle vier Tage wechselt die Modefarbe (`s.mode`).
- Wunschaufträge (`WUENSCHE`): Der Kunde beschreibt den Zweck, Filament und Profil sucht man selbst. Der Disponent nimmt sie nicht an.
- Ein Drucker wartet, solange seine Tafel offen ist (`S.halte`).
- Meldungen: immer nur eine gleichzeitig, leise Meldungen nur nach 30 Sekunden Ruhe (`hinweis` in `ui.js`).
- Stammkunden mit Treue, Firmenverträge, Rivalen mit Marktanteilen, Ereignisse mit Entscheidungen, Team mit Erfahrung und Talenten.
- Verschleiß und Wartung, Fehldrucke selbst reparieren, Recycler, Mehrfarbdruck, Druckeinstellungen in drei Tiefen.
- Förderstraße (`bahnen`, `bandPunkt` in `sim.js`), Umstellen per Ziehen (`W.umbauen` in `scene.js`), Wände und Böden (`LOOK`).
- `klang.js` erzeugt die Druckergeräusche, `musik.js` die Lieder. `sw.js` und `manifest.webmanifest` machen das Spiel installierbar und offline spielbar.
- Tests: `node test/regeln.js` und `node test/bot.js`

## Animierte Maschinen

- FDM-Drucker = Krümel Mini, Resin-Drucker = Harzwerk (`KIT` in `scene.js`). `folge()` in `maschinen.js` führt sie zum Druckfortschritt aus `sim.js`, gedruckt wird das gewählte Produkt.
- Greifarm und Förderband sind eine Station (`ARM`, `greife` in `sim.js`). Sie leert die Drucker links und rechts daneben, verkauft wird am Ende des Bands. Die Zeiten in `ARM` passen zu `transfer()` in `druckerei.js`.
- Die vollen Modelle laden nur am Computer und nur bei höchstens 3 Druckern dieser Art oder 2 Armen. Sonst gelten die `_leicht`-Dateien.

## Handy

- Hochformat (bis 760 px Breite) und Querformat (bis 500 px Höhe) haben eigene Layouts am Ende von `style.css`.
- Gesten in `scene.js` (`eingabe`): ein Finger verschiebt, zwei Finger zoomen und drehen, Drucker halten und streichen sammelt ein.
- Grafikstufen in `scene.js` (`STUFEN`, `W.miss`): Bei „automatisch“ sinkt die Stufe, wenn ein Bild im Schnitt länger als 23 ms braucht. Bringt eine Stufe nichts, geht es zurück.

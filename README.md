# Druck-Imperium

3D-Tycoon-Spiel im Browser: Bau aus einer Garage mit einem Drucker ein 3D-Druck-Imperium auf.

**Spielen:** https://xnicoo48.github.io/druck-imperium/

Läuft am Computer und am Handy. Der Spielstand liegt nur in deinem Browser.

## Aufbau

Kein Build nötig: `index.html` öffnen (Three.js und Schrift kommen aus dem Netz).

- `sim.js`: Spielregeln und alle Zahlen (Preise, Drucker, Produkte, Forschung), ohne Grafik
- `scene.js`: 3D-Welt mit Three.js
- `ui.js`, `style.css`: Oberfläche, Eingaben, Speichern
- `test/bot.js`: spielt das Spiel samt Neugründung automatisch durch und lädt einen alten Spielstand (`test/altstand*.json`), `node test/bot.js 2`

Spielstände: neue Felder in `Sim.neu()` anlegen, IDs und die Reihenfolge der `ZIELE` nicht ändern.

## Einstieg

Neue Spiele starten mit einem kurzen Tutorial (`EINSTIEG` in `ui.js`). Jeder Schritt hat einen Text, eine Bedingung `ok` und ein Ziel `wo` für den Pfeil. Alte Spielstände ohne das Feld `tutor` überspringen es.

## Filament und Druck

- `FILAMENTE` in `sim.js`: Preis, Wert, Tempo, nötiger Bauraum, Feuchtigkeit und schnellstes Profil je Filament.
- `PROFILE`: Schichthöhe gegen Tempo, Preis und Fehlerrisiko. `UMBAU`: Gehäuse, Bauraumheizung, gehärtete Düse.
- `S.risiko(d)` liefert das Fehlerrisiko nach Ursache, daraus entsteht der Hinweis beim Fehldruck.
- Fertige Teile tragen Produkt, Filament und Profil im Schlüssel, etwa `topf:petg:1`.

## Handy

- Hochformat (bis 760 px Breite) und Querformat (bis 500 px Höhe) haben eigene Layouts am Ende von `style.css`.
- Gesten in `scene.js` (`eingabe`): ein Finger verschiebt, zwei Finger zoomen und drehen, Drucker halten und streichen sammelt ein.
- Grafikstufen in `scene.js` (`STUFEN`, `W.miss`): Bei „automatisch“ sinkt die Stufe, wenn ein Bild im Schnitt länger als 23 ms braucht. Bringt eine Stufe nichts, geht es zurück.

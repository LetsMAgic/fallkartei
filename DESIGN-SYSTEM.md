# Die Fallkartei – Designsystem (1.8.0, Entwicklungsstand)

## Grundsatz

Die bestehende Fallkartei bleibt erkennbar. Gestaltung unterstützt Inhalt und Bedienung; neue Funktionen verwenden vorhandene Komponenten statt eigener Einzellösungen. Keine zusätzlichen geschützten Bildquellen, kein externes Tracking.

## Zentrale Tokens

Die CSS-Variablen in `style.css` sind die technische Referenz. Bestehende Grundfarben bleiben erhalten:

| Rolle | Variable | Dunkle Grundfarbe |
| --- | --- | --- |
| Hintergrund | --bg | #08090c |
| Fläche | --surface | #111318 |
| Sekundäre Fläche | --surface-2 | #171a20 |
| Hervorgehobene Fläche | --surface-3 | #20242c |
| Kontur | --line | #2b303a |
| Primärtext | --text | #f4f5f7 |
| Sekundärtext | --muted | #9da4af |
| Akzent | --blue | #2980ff |
| Status positiv | --green | #45c97b |

Karten nutzen --fk-card-radius, Controls --fk-control-radius. Standardabstand --fk-gap (12px). Icons im Navigationsbereich nutzen ein 24er Koordinatensystem, optische Standardgröße --fk-icon-size (20px); optisch schwerere Symbole dürfen etwas kleiner sein. SVG-Linien einheitlich gerundet. Keine neue Schriftfamilie.

## Bewegung

- Kurze Rückmeldung: --fk-motion-fast (130 ms).
- Seiten, Dialoge und Statuswechsel: --fk-motion-normal (220 ms).
- Easing: --fk-ease.
- Keine dauerhaften Dekorationsanimationen, keine Layoutverschiebung beim Nachladen von Bildern.
- Betriebssystemeinstellung für reduzierte Bewegung hat Vorrang; zusätzlich ist eine lokale Einstellung verfügbar.
- Rückmeldungen dürfen Speicher- und Fehlerzustände nicht verdecken; Fokus, Scrollposition und Navigation bleiben erhalten.

## Komponenten

- Schnellfilter: eine horizontal scrollbare Zeile, Auswahlzustand und aria-pressed; erweiterte Filter verbleiben im Dialog.
- Cover: quadratischer Platzhalter, vorhandene erlaubte Quellen, kein verzerrtes Bild, keine neuen externen Quellen.
- Empfehlungen: wirkliche Gründe aus dem Empfehlungsmodell; Passungsindex ist keine Wahrscheinlichkeit und bei zu wenig Profilwissen nicht numerisch anzeigen.
- Sammlungen: vorhandene Tags und lokaler Hörverlauf; keine Änderung an den persönlichen Listen durch dynamische Vorschläge.
- Einstellungen: nach Wiedergabe, Darstellung, Daten, Empfehlungen, Inhalten, Hilfe und Rechtlichem gruppieren.

## Abnahme vor Freigabe

Geprüfter Build mit passendem SHA-256-Manifest, Katalog- und Qualitäts-Tests, Chromium/Firefox/WebKit. Zusätzlich visuelle Kontrolle im tatsächlichen iOS-Standalone-Modus, kleine Displaybreiten, große Schrift, VoiceOver, Offline-Verhalten, Profilbildexport und alle Dialoge. Hell-, Dunkel- und Systemmodus verwenden dieselben semantischen Tokens. Bestehende Profile behalten Dunkel als Standard; System reagiert auf prefers-color-scheme. Sondergrafiken bleiben in ihrer beabsichtigten Farbwelt. Vor der Freigabe: visuelle Kontrast- und Komponentenprüfung in beiden Modi.

## Helle Palette

Hintergrund `#f4f5f8`, Fläche `#ffffff`, sekundäre Fläche `#eceef3`, hervorgehobene Fläche `#e0e5ed`, Kontur `#cbd2de`, Text `#172131`, Sekundärtext `#526174`, Blau `#195dba`, Grün `#146a3b`. Cover bleiben unverändert. Kein globaler Invert-Filter.

## Jahresrückblick

Monatsverlauf und Top-Folgen werden aus konkreten Hörterminen gebildet. Keine rückwirkende Zuordnung zeitloser Bewertungen; fehlende Laufzeiten sind gekennzeichnet. Der separate Jahres-PNG ist 2160 × 2740 Pixel groß und verwendet keine nachzuladenden Cover, damit er offline zuverlässig erzeugt werden kann.

Einstellungszeilen verwenden ein festes Raster: ein 38-Pixel-Symbolfeld, flexible Textspalte, 20-Pixel-Aktionsindikator. Farben kennzeichnen Funktionsgruppen; Schalter bleiben echte, tastaturbedienbare Checkboxen. Die Farbbedeutung wird nie ausschließlich über Farbe vermittelt.

## Fallakten und fehlende Inhalte

Cover erzeugen eine weiche, rein dekorative Hintergrundatmosphäre aus der bereits vorhandenen Bildquelle. Keine neue Bildquelle und kein CORS-Pixelzugriff. Zufallsauswahl: maximal 520 ms, bei reduzierter Bewegung ohne Zwischenanimation, Abbruch möglich. Keine künstlichen Metadaten. Die Startseite zeigt höchstens die unmittelbar nächste datierte Hauptreihen-Ankündigung mit ladbarem Cover, niemals eine spätere als Ersatz.

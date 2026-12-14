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

Geprüfter Build mit passendem SHA-256-Manifest, Katalog- und Qualitäts-Tests, Chromium/Firefox/WebKit. Zusätzlich visuelle Kontrolle im tatsächlichen iOS-Standalone-Modus, kleine Displaybreiten, große Schrift, VoiceOver, Offline-Verhalten, Profilbildexport und alle Dialoge. Der Hell-/Systemmodus ist in diesem Entwicklungsstand noch nicht vollständig umgesetzt; keine Freigabe als abgeschlossene Funktion ohne konsistente Kontrast- und Komponentenprüfung.

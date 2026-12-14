# Backup-Integrität in 1.8.0

## Merge-Regeln

| Daten | Zusammenführen | Bewusstes Ersetzen |
| --- | --- | --- |
| Datierte Hörtermine | Vereinigung nach Termin-ID. Gleiche ID, Folge und Zeitpunkt beschreiben einen Termin. Dieselbe ID mit anderer Folge oder anderem Zeitpunkt bricht den gesamten Merge ab. Verschiedene IDs am selben Zeitpunkt bleiben erhalten. | Der validierte Dateistand wird übernommen. |
| Undatierte Hörvorgänge | Pro Folge wird in jedem Profil der datierte Bestand vom Gesamtzähler abgezogen. Der größere der beiden nichtnegativen Reste wird zur Anzahl der vereinigten datierten IDs addiert. Die Regel ist für Zähler und Termine unabhängig von Importreihenfolge und Wiederholung. | Der bekannte Zähler bleibt erhalten. |
| Bewertung und aktive Notiz | Bei konkurrierenden expliziten Werten entscheidet der verfügbare Episoden-Zeitstempel. Bei Gleichstand gewinnt lexikografisch der spätere kanonische Wert (UTF-16, leere Werte zuerst). Ein fehlendes historisches Feld überschreibt keinen vorhandenen Wert. Die bekannten Formate enthalten keine getrennten Änderungszeiten für Bewertung und Notiz. | Der Dateistand einschließlich ausdrücklich leerer Werte ersetzt den bisherigen. |
| Offene Notizfassungen | Vereinigung aller Alternativen nach exakt gespeichertem Text, einschließlich abweichender aktiver Fassungen. Die Konfliktauflösung erfordert eine ausdrückliche Auswahl. Ein späterer Import eines alten Backups mit offenen Fassungen kann diese wieder zur Prüfung vorlegen. | Nur die Konfliktfassungen der Datei bleiben im aktiven Profil. Die vorherige Kopie bleibt separat abrufbar. |
| Playlists, Warteschlange und Anheftungen | Playlists werden nach ID und vorhandener Änderungszeit abgeglichen. Die Folgenreihenfolge gehört zur gewählten Playlist. Warteschlange und Anheftungen werden in der bisherigen Reihenfolge ergänzt. Bei historischen Listen ohne ID stützt sich die Wiedererkennung auf Position und historischen Inhalt. Änderungen oder Umsortierungen solcher Dateien können getrennte Listen ergeben. | Die Listen und ihre Reihenfolge stammen aus der Datei. |
| Einstellungen und Profil | Vorhandene Importwerte behalten die bisherige Vorrangregel. Fehlende Felder historischer Dateien behalten den lokalen Wert. Ergänzende Empfehlungslisten, Favoriten und Profilname folgen den bestehenden Merge-Regeln. | Die expliziten Dateieinstellungen und die Standardwerte für fehlende historische Felder bilden das neue Profil. |
| Wiederherstellungsdaten | Notfall- und Altkopien tragen eine eigene Exportkennung und erzeugen beim Import gegebenenfalls einen Hinweis. Interne Wiederherstellungsquittungen und lokale Entwürfe werden über ihren eigenen Pfad behandelt. Sie sind keine regulären Profilfelder. | Der geänderte Profilstand erhält in derselben Transaktion eine neue Epoch und eine lokale Kopie seines Vorgängers. |

Das Maximum für undatierte Vorgänge vermeidet eine Doppelzählung gemeinsamer Historie. Unabhängige undatierte Vorgänge in beiden Dateien sind anhand der Zähler allein nicht unterscheidbar. Sie können daher im zusammengeführten Zähler unterrepräsentiert sein. Aus einem Zähler entstehen keine Termine. Ein bereits im historischen Feld `heardAt` gespeicherter gültiger Zeitpunkt kann als vorhandener Termin übernommen werden.

## Export und Tests

Ein regulärer Download oder die Übergabe an System-Teilen verwendet Profil-Epoch und Daten aus derselben abgeschlossenen IndexedDB-Transaktion. Die Sicherungserinnerung bezieht sich auf den ausgegebenen Stand und wird separat gegen dieselbe Epoch aktualisiert. Ein bereits an den Systemdialog übergebenes Backup ist eine Momentaufnahme. Bei fehlgeschlagenem Teilen prüft der Download-Fallback erneut. Ein abgebrochener Dialog erzeugt keine Datei und zählt nicht als Sicherung. Ein Fehler beim Schreiben der Erinnerung lässt einen bereits ausgegebenen, gültigen Stand bestehen.

| Prüfbereich | Abdeckung |
| --- | --- |
| 1.8.0 / Audit-7.4-Dateien | Tatsächlicher Download nach Merge in beiden Reihenfolgen, Wiederholungsimport, Reload, Export → Ersetzen → Export und vollständiger Vergleich der persönlichen Daten. |
| 1.7.5 | Lebender Service-Worker- und Datenwechsel mit gleicher Origin, leeres Legacy-Backup mit bereits offenem Konflikt und Speicherung früherer Daten. |
| Ältere Formate | Import von Aliasfeldern und historischen Zählern, stabile IDs für wiederholt importierte Listen ohne ID, Katalogmigration früherer Vorschauversionen sowie Altclient-Isolation im Browser. |
| Dateifehler | Fremde und beschädigte Datei, widersprüchliche Termin-IDs über Dateigrenzen, Dubletten, ungültige Datentypen sowie zukünftige Versionsnummern. |
| Parallelität und Wiederherstellung | Echte IndexedDB-Warteschlange hinter einem Reset, veralteter Tab mit noch offenem Teilepfad, separater Download der alten Sicherung und bestehende Tests für Restentwürfe und dauerhafte Quittungen. |
| Umfang und Bedienung | 15.000 Termine im bestehenden Browsertest, sichtbare Sperre bei aufgehaltener Transaktion, zusätzlicher Tap, Transaktionsabbruch und erneute Eingabe. |

`scripts/backup-integrity-browser.mjs` ergänzt die Drei-Engine-Matrix und legt die tatsächlichen JSON-Downloads und das Wartebild in den CI-Artefakten ab. Die Teile-Schnittstelle wird kontrolliert simuliert. Der physische iPhone-Dialog und die wechselseitige Backup-Kompatibilität mit einer SwiftUI-App benötigen ihre eigene Abnahme.

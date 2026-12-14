# Fallkartei 2.0 – technische Übergabe (Entwurf)
Stand: 1.8.0-Entwicklungsbranch, Dezember 2026. Keine native App implementiert, keine Veröffentlichung freigegeben.

## Ziel und Nicht-Ziele
Eigenständige native SwiftUI-App, kein WebView-Wrapper. Die PWA bleibt vollständig eigenständig nutzbar. Keine erzwungenen Accounts, keine externe Telemetrie, keine kostenpflichtige KI als Voraussetzung. Die erste native Version startet mit lokalen Daten und Dateimigration, nicht mit einem neuen Cloud-Backend.

## Funktionsinventur und Zuständigkeiten
| Bereich | Aktuelle Referenz | Abnahme in Swift |
| --- | --- | --- |
| Start, Empfehlung, Zufallsakte, Neuerscheinungen, Warteschlange | app-controller.js | Zustände, Gründe und Auswahlgrenzen identisch |
| Katalog, Suche, Sortieren, Filter, drei Ansichten, Quellen, Ausgabezuordnung | catalog.js, core.js, app-controller.js | Gleiche IDs, Tags, Story-Beziehungen und Verfügbarkeiten |
| Hörstatus, vier Bewertungen, Wiederholungen, Notizen, Schnellbewertung, Anheftungen | core.js, app-controller.js | Keine implizite Verdopplung von Hörterminen; explizite Rückgängig-Funktionen |
| Eigene, kuratierte und dynamische Playlists, Vorschläge und Smart Playlists | playlists.js | Gleiche Mitgliedschaft, Reihenfolge, Dauer und Fortschritt |
| Hörprofil, Ranglisten, Jahresrückblick, Export, besondere Profilzustände | recommendations.js, core.js, app-controller.js | Identische Berechnungen und erhaltene bisherige Zustände |
| Einstellungen, Streaminglinks, Darstellung, Hilfe, Quellen | index.html, app-controller.js | System/Hell/Dunkel, Bewegungsreduktion, bevorzugter Dienst |
| Sicherung, Wiederherstellung, Importvorschau, Konflikte, atomare Speicherung | backup.js, core.js | Keine verlorenen Änderungen oder erfundenen Zeitpunkte |
| Lokaler/offline Katalog, Versionswechsel, Datenintegrität | catalog.js, sw.js, scripts/build-release.mjs | Offline-Start, letzter gültiger Katalog und validiertes Update |

Vollständige Gleichwertigkeit wird erst anhand einer Abnahmematrix und realer Tests bestätigt. Bestehende Sonderfunktionen und Zustände werden intern inventarisiert und nicht in öffentlichen Ankündigungen vorweggenommen.

## Datenvertrag
- Quelle: `core.js` (`defaultUser`, `normalizeUser`, `normalizeEpisodeState`, `normalizeHistory`, `mergeLocalChanges`) und `backup.js` (`parseBackupText`, Import/Export).
- Backup-Envelope: `{app:"die-fallkartei",version:"1.8.0",exportedAt:ISO-8601,data:User}`. Bestehende Aliasformate nur gemäß dem tatsächlichen Parser unterstützen.
- User: `version`, `episodes` (Objekt mit numerischen IDs als JSON-Schlüssel), `playlists`, `pinned`, `history`, `settings`, `updatedAt`. Einstellungen einschließlich unbekannter kompatibler Felder round-trip-fähig behandeln.
- EpisodeState: `heard`, `rating` (null/minus/neutral/plus/super), `heardAt`, `listenCount`, `note`, `updatedAt`. Hörtermine: `id,nr,at`; keine neuen Termine aus einem Gesamtzähler erfinden.
- Playlist: `id,name,description,episodeNrs,createdAt,updatedAt,generated`. Reihenfolge und manuell festgelegte Favoritenslots erhalten.
- Zeitstempel im Austausch als ISO-8601 mit Zeitzone; Jahresauswertung nach lokalem Kalender. Legacy-Migrationen und Konflikterhalt aus Referenztests portieren.
- Native Persistenzentscheidung (Vorschlag): transaktionaler lokaler Store mit expliziter Schema-Version und vorheriger Sicherung. SwiftData oder SQLite erst nach einem kleinen Migrationstest verbindlich auswählen. App-Version und Austauschformat getrennt weiterentwickeln; PWA-Import akzeptiert derzeit keine höheren Versionsnummern. Vor bidirektionalem Austausch kompatibles Envelope bzw. eigene Schema-Version definieren. Keine stillen Downgrades.
- iCloud nur später und optional; vorher Konflikte, Offline-Verhalten und Löschen/Export definieren. Keine automatische gemeinsame Datenbank mit der PWA behaupten.

## Gemeinsamer Katalog
Der aktuelle PWA-Seed ist `episodes-seed.js` (339 Einträge). Der Native-Prototyp soll daraus einen JSON-Datensatz mit denselben stabilen IDs, Metadatenquellen, Tags und Relationen erzeugen. Nicht unabhängig zwei Kataloge pflegen. Vorgeschlagen ist eine versionierte, atomar geprüfte JSON-Veröffentlichung aus einer gemeinsamen Quelle; keine Live-Abhängigkeit beim Start. Aktualisierungen dürfen keine persönlichen IDs oder Daten löschen. Quellen-/Rechteprüfung getrennt von Softwarelizenz führen. Bis zur Klärung bei Bedarf ein internes, synthetisches bzw. rechtefreies Testset nutzen.

## Empfehlungsparität
Referenz: `recommendations.js`, insbesondere buildTasteProfile, recommendationScore, recommendationCandidates, chooseRecommendation, matchPresentation. Nicht neu erfinden: Story-Deduplizierung, Haupt- und Nebenmotive, relativer Formatgeschmack, Seltenheit, Charaktere, Inhaltsähnlichkeit, Autoren, Verhalten, Community-Signal, Kontext, Diversität. Aktuelle Standardgewichte: tag 25, secondary 15, pair 10, similarity 10, category 10, character 8, author 7, behavior 6, quality 5, context 2, diversity 2. Werte werden intern angepasst/normalisiert; reine Gewichtetabelle reicht nicht zur Portierung. Passungsindex ist keine Wahrscheinlichkeit (5–95, unter fünf bewerteten Geschichten allgemeiner Tipp). Für Vergleichstests Uhrzeit und Zufall fixieren, Feature- und Score-Ausgaben aus JavaScript als Referenz-Fixtures generieren und Swift gegen diese prüfen. Toleranz für Float-Werte definieren; Ranking bei Gleichstand stabil sortieren.

## Design und native Mehrwerte
DESIGN-SYSTEM.md ist visuelle Basis, SwiftUI-Systemkomponenten haben Vorrang. Zuerst Start, Folgenliste, Folgendetail, echter lokaler Import/Export. Danach vollständige Funktionsparität und auf dem iPhone prüfen. WidgetKit, Haptik, App Intents/Spotlight und lokale natürlichsprachige Fallrecherche sind native Ausbaustufen, nicht Voraussetzung für den ersten Prototyp. KI soll nur bekannte Katalogeinträge und belegte Felder liefern und bei fehlenden Informationen abstinent bleiben. Keine fremden Figuren/Mascots kopieren.

## Reihenfolge
1. PWA 1.8.0 prüfen und veröffentlichen. 2. Separates natives Projekt anlegen. 3. Gemeinsamen Datenvertrag und synthetische Fixtures testen. 4. Native Basisansichten und Datenspeicherung. 5. Vollständige Funktionsparität, Bedienung und Migration. 6. Native Extras, TestFlight nach passender Rechteprüfung. 7. App-Store-Einreichung erst nach geklärten Nutzungsrechten und eigener Freigabe.

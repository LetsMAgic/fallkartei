# Automatische Katalogpflege

Die öffentliche App ist statisch. Deshalb veröffentlicht eine geplante GitHub Action ausschließlich den öffentlichen Katalog. Dreimetadaten-Quellen werden bei jedem Lauf vollständig neu gelesen. Unveröffentlichte Inhalte bleiben im Arbeitsspeicher des Jobs; sie werden nicht als Rohdaten, Logs, Cache-Artefakte oder Dateien im öffentlichen Repository gespeichert. Dreimetadaten selbst ist öffentlich.

- Veröffentlichungstag: Kalenderdatum in Europe/Berlin; ein noch gesperrter Datensatz wird erst durch einen erfolgreichen Publisher-Lauf freigeschaltet, nicht durch die lokale Uhr des Clients.
- Vorschau: maximal eine pro Hauptreihe, Specials bzw. Neuvertonungen, nur bei bestätigtem Datum und erreichbarem Cover. Identitätsfelder sind für stabile Verweise notwendig; keine Beschreibung, Laufzeit, Rollen, Streaminglinks oder Tags.
- Bei verschobenem/fehlendem Datum wird eine Vorschau neu berechnet. Bereits veröffentlichte Einträge werden nicht automatisch entfernt.
- Fehlende Felder werden bei späteren Läufen nachgetragen; nichtleere vorhandene Daten bleiben erhalten.
- Neue Specials werden anhand ihrer stabilen Dreimetadaten-ID zugeordnet. Neue Titel mit Datum vor dem 14.12.2026 werden nicht rückwirkend importiert. Alte Archivbestände bleiben redaktionell.
- Keine zusätzlichen fremden Inhaltsangaben oder Coverdateien in das öffentliche Repository kopieren; die bereits etablierte Online-Anreicherung wird nur auf freigegebene Folgen angewandt.
- Manuelle Sperren und geprüfte Termin-/Kategorie-Korrekturen: release-overrides.json. Schlüssel main:242 bzw. spezial:443 oder kurzgeschichten:<Metadaten-ID>. Die Kategorie/Zuordnung für unbekannte Formate kann redaktionell korrigiert werden.
- Probelauf: node --experimental-default-type=module scripts/sync-catalog.mjs --dry-run. Tests: node --experimental-default-type=module --test tests/release-automation.test.mjs.

Der Client lädt den öffentlichen Katalog beim Start und nach Rückkehr in die App; offline bleibt der letzte validierte Stand bzw. der unveränderliche Offline-Seed erhalten. Der geplante Publisher aktualisiert nur episodes.json, nicht den versionierten App-Build. Vor einer Freigabe müssen CI und ein Probelauf erfolgreich sein. GitHub Actions/Pages sind nicht sekundengenau; nach einem Quellen- oder Deploymentfehler wird beim nächsten Lauf erneut versucht.

# Quellen, Namensrechte und externe Inhalte

## Projektstatus

Die Fallkartei ist ein inoffizielles, nicht-kommerzielles Fanprojekt. Es besteht keine Verbindung zu Sony Music Entertainment, EUROPA, dem KOSMOS Verlag oder weiteren beteiligten Rechteinhabern.

## Marken und geschützte Inhalte

„Die drei ???“, zugehörige Namen, Marken, Titel, Cover, Illustrationen, Hörspielinhalte, Figuren und sonstige geschützte Bestandteile gehören den jeweiligen Rechteinhabern.

Die Fallkartei nutzt diese Bezeichnungen ausschließlich beschreibend, um die verwalteten Hörspielfolgen zuzuordnen. Es wird kein Anspruch auf Rechte an diesen Inhalten erhoben.

## Metadaten

Ergänzende Folgeninformationen werden aus öffentlich verfügbaren Quellen zusammengeführt. Dazu gehören insbesondere:

- [dreimetadaten.de](https://dreimetadaten.de/) für ergänzende Metadaten, Rollen, Kapitel sowie Cover- und Streaminglinks
- [rocky-beach.com](https://www.rocky-beach.com/) für Community-Wertungen der Hörspielserie. Der Projekt-Workflow ruft den öffentlichen Bewertungsstand regelmäßig automatisiert ab und veröffentlicht ihn erst nach einem Abgleich von Folgennummer und Titel mit dem lokalen Katalog.

Die installierte Fallkartei fragt rocky-beach.com für diesen Ranking-Abgleich nicht direkt auf dem Nutzergerät ab. Die App lädt den zuvor geprüften Datenstand aus der eigenen GitHub-Pages-Bereitstellung. Bei einem fehlgeschlagenen Quellenabruf bleibt der zuletzt gültige beziehungsweise eingebaute Datenstand erhalten.

Die Daten können unvollständig, veraltet oder fehlerhaft sein. Die Fallkartei garantiert keine dauerhafte Verfügbarkeit oder Richtigkeit externer Informationen.

## Cover

Coverdateien werden nicht als vollständiger Bildbestand in diesem Repository gespeichert. Die App lädt Cover optional über externe Links, die in den Metadaten hinterlegt sind. Wenn eine Bildquelle nicht erreichbar ist, wird ein neutraler Platzhalter angezeigt.

Alle Rechte an den angezeigten Covern und Illustrationen verbleiben bei den jeweiligen Rechteinhabern. Die externe Einbindung stellt keine Lizenzübertragung dar.

## Streamingdienste

Markennamen und Links zu Spotify, Apple Music, BookBeat, Amazon Music, YouTube Music, Deezer und Amazon dienen ausschließlich als Verweise auf externe Angebote. Die Fallkartei steht in keiner geschäftlichen Verbindung zu diesen Diensten.

## Eigenes Projektmaterial

Der Name **Die Fallkartei**, das App-Interface, der selbst erstellte Quellcode und das für dieses Projekt erstellte App-Icon sind eigenständige Projektbestandteile. Für den Quellcode wird derzeit keine Open-Source-Lizenz erteilt.

## Ergänzungen ab 1.4.0

- Metadaten zu den eigenständigen Live-Geschichten wurden anhand offizieller Serien-/Produktinformationen sowie der jeweiligen Streaming-Veröffentlichungen ergänzt.
- Bei Specials ohne vorhandenes Cover kann die App das Artwork zur Laufzeit über die öffentliche Apple-iTunes-Lookup-Schnittstelle aus dem bereits hinterlegten Apple-Music-Eintrag auflösen.
- Die App speichert diese externen Cover nicht im Repository, sondern nur als lokale URL-Zuordnung im Browser-Cache.
- Die Verbindungsdaten der Smart Playlist beschreiben redaktionell hinterlegte Handlungsstränge, wiederkehrende Figuren und dokumentierte Rückbezüge. Sie sind keine automatische Inhaltsanalyse.
- Das Verbindungsnetz wurde in Version 1.5.6 anhand einer Community-Zusammenstellung von u/MoreScarletSongs auf r/dreifragezeichen erweitert und anschließend manuell auf den Fallkartei-Katalog abgebildet. Beschreibungen und Gewichtungen wurden für die App eigenständig formuliert.

## Ergänzung 1.5.13 – O Geisterbaum

Für das am 13.11.2026 veröffentlichte Adventskalender-Hörspiel `O Geisterbaum` wurden die statischen Fallback-Metadaten aus öffentlich zugänglichen Produkt- und Plattformangaben abgeglichen. Maßgeblich waren insbesondere die offizielle EUROPA-Produktseite für Cover, Sprecher und Produktionsangaben, die KOSMOS-Buchseite für die Vorlage sowie veröffentlichte Plattform- und Tonträgerdaten für Datum, Laufzeit, Kapitel und Streamingziele. Sobald Dreimetadaten einen vollständigen Datensatz bereitstellt, kann die bestehende Online-Metadatenfunktion präzisere beziehungsweise direkte Anbieterlinks übernehmen.


## Ergänzungen ab 1.6.0

Für zusätzliche Sammlungen wurden strukturierte Metadaten aus [Dreimetadaten (YourMJK)](https://github.com/YourMJK/dreimetadaten) übernommen und für den Fallkartei-Katalog bearbeitet (Auswahl, Zuordnung, normalisierte Felder, Kategorien und eigene Kurzbeschreibungen). Für entsprechend lizenzierte Metadaten gilt [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); Rechte an eingebundenen Drittinhalten bleiben unberührt. Weitere Quellen sind in den einzelnen Katalogeinträgen verlinkt, darunter offizielle EUROPA-Produktinformationen und öffentlich zugängliche Hörspielverzeichnisse. Nicht bestätigte Angaben werden nicht als vollständig verifiziert ausgegeben.

## Ergänzungen ab 1.6.1

Weitere Ausgabedaten und Coververweise beruhen auf Dreimetadaten, öffentlich zugänglichen Produktinformationen von EUROPA, dem Hörbucharchiv von 3Fragezeichen.de sowie MusicBrainz und dem Cover Art Archive. Quellen sind, soweit vorhanden, je Eintrag als `metadataSource` und `coverSourceUrl` hinterlegt. Externe Cover bleiben Eigentum der jeweiligen Rechteinhaber; Links bedeuten keine Übertragung von Bildrechten. Redaktionelle Kurzbeschreibungen, Hauptthemen und Nebenmotive sind eigene Zuordnungen anhand der verfügbaren Inhaltsangaben; unbekannte Angaben bleiben offen.

## Ergänzungen ab 1.6.4

Weitere Coververweise wurden anhand des [Rocky-Beach-Coverarchivs](https://www.rocky-beach.com/cover/), des [Hörbucharchivs von 3Fragezeichen.de](https://www.3fragezeichen.de/Hoerbuch_uebersicht.php), offizieller EUROPA-Seiten und [USM Audio](https://www.usmaudio.de/) den jeweiligen Ausgaben zugeordnet. Die Geisterinsel-Filmhörspielabbildung zeigt eine USM-Neuauflage. Alle Cover werden weiterhin extern geladen; Rechte verbleiben bei den jeweiligen Rechteinhabern. Für nicht belegte Ausgaben bleiben neutrale Platzhalter bestehen.

## Ergänzungen ab 1.6.6

Für die geheimen Steine wird die bei [Gratis-Hoerspiele.de](https://www.gratis-hoerspiele.de/die-drei-und-die-geheimen-steine/) dokumentierte Coverabbildung der Teile 1–14 extern eingebunden. Für Super-Papagei 2004 (Live) wird das bereits verlinkte EUROPA-Cover der Studio-Neuvertonung ausdrücklich als Ersatzabbildung verwendet; es ist kein Nachweis für das DVD-Originalcover. Die Bildrechte bleiben bei den Rechteinhabern.

## Ergänzungen ab 1.6.7

Eigenständig formulierte, spoilerarme Zusammenfassungen und Themenzuordnungen orientieren sich an den vorhandenen Dreimetadaten-Ausgaben (Spezial, Kurzgeschichten, DiE DR3i und Sonstige), EUROPA-Produkt-/Tourinformationen, dem Planetariumsprogramm und KOSMOS-Produktbeschreibungen. Die jeweilige Referenz steht bei den überarbeiteten Einträgen in `descriptionSource` (bzw. vorhandener `metadataSource`). Nicht als wörtliche offizielle Klappentexte ausgegeben. Vorhandene Texte bleiben erhalten, wo keine sichere Verbesserung vorliegt. Eine strukturelle Prüfung ist keine vollständige individuelle Inhaltsverifikation.

Historische Lesungen, Sprachfassungen und Live-Fassungen nutzen bei belegter gemeinsamer Buchvorlage eine eigenständig formulierte Inhaltsangabe zur Handlung des zugeordneten Hauptfalls. Abweichungen zwischen Fassungen sind möglich; die Ausgabedaten bleiben separat. Für Filmhörspiele wurden die jeweiligen Verlagsinformationen statt einer automatischen Gleichsetzung mit der Hauptreihe verwendet.


## Ergänzungen ab 1.6.8

Die [Nutzungsbedingungen von Dreimetadaten](https://github.com/YourMJK/dreimetadaten#verwendung) nehmen Beschreibungstexte und Cover ausdrücklich von CC BY 4.0 aus. Eigenständig formulierte Inhaltsangaben für Specials werden daher beibehalten, sofern keine gesonderte Freigabe vorliegt. Bei belegten gemeinsamen Geschichten verwendet die App die bereits vorhandene Inhaltsangabe der Originalfolge als gemeinsame Referenz, nicht eine neue Umschreibung oder einen neu kopierten Verlagstext. Produktspezifische Daten und Hinweise auf mögliche Abweichungen bleiben getrennt. Offizielle Produktlinks und technische Metadatenquellen sind im eingeklappten Folgenwissen zugänglich.


## Ergänzungen ab 1.6.9

Die Inhaltsangabe zu Das Dorf der Teufel wurde aus einer vom Projektbetreiber bereitgestellten Vorlage übernommen. Weitere nicht gesondert bereitgestellte Verlagstexte wurden nicht neu kopiert. Alle übrigen Quellenhinweise gelten unverändert.


## Ergänzungen ab 1.6.10

Auf Wunsch des Projektbetreibers wird der bestehende direkte Metadatenabruf im Browser so angepasst, dass bei eindeutig zugeordneten Folgen die dort vorhandene vollständige Inhaltsangabe bevorzugt wird. Es werden keine zusätzlichen fremden Beschreibungstexte in das öffentliche Repository übernommen. Bereits vorhandene lokale Ersatzbeschreibungen bleiben unverändert. Die CC-BY-Lizenz von dreimetadaten.de umfasst Beschreibungstexte weiterhin nicht; eine gesonderte Freigabe der Rechteinhaber ist nicht nachgewiesen. Die Nutzung im Browser und das lokale Zwischenspeichern sind keine Lizenzübertragung. Namensnennung und Quellenlinks bleiben erhalten.

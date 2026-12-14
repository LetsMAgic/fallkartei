<p align="center">
  <img src="./social-preview.png" width="100%" alt="Die Fallkartei – persönlicher Hörspielbegleiter">
</p>

<p align="center">
  <img alt="Version 1.7.5" src="https://img.shields.io/badge/Version-1.7.5-f2f3f5?style=flat-square&labelColor=11141a&color=f2f3f5">
  <img alt="Progressive Web App" src="https://img.shields.io/badge/PWA-installierbar-2980ff?style=flat-square&labelColor=11141a">
  <img alt="Offline-first" src="https://img.shields.io/badge/Offline-first-38a169?style=flat-square&labelColor=11141a">
  <img alt="Kein Backend" src="https://img.shields.io/badge/Backend-keins-e53935?style=flat-square&labelColor=11141a">
</p>

<p align="center">
  <strong>Die Fallkartei</strong> ist ein persönlicher, offlinefähiger Hörspielbegleiter für <strong>Die drei ???</strong>.
</p>

<p align="center">
  <a href="https://letsmagic.github.io/fallkartei/"><strong>App öffnen</strong></a>
  ·
  <a href="./FAQ.md">FAQ</a>
  ·
  <a href="./IMPRESSUM.md">Impressum</a>
  ·
  <a href="./PRIVACY.md">Datenschutz</a>
  ·
  <a href="./ATTRIBUTIONS.md">Quellen & Rechte</a>
  ·
  <a href="./CHANGELOG.md">Änderungen</a>
</p>

## Überblick

Die Fallkartei verbindet einen klassischen Hörstatus-Tracker mit persönlicher Suche, nachvollziehbaren Empfehlungen, Playlists und lokalen Backups. Im Mittelpunkt steht nicht nur die Frage, welche Folgen bereits gehört wurden, sondern vor allem:

> **Welche Folge passt gerade – und warum?**

Aus den eigenen Bewertungen entsteht ausschließlich lokal auf dem Gerät ein Geschmacksprofil. Daraus leitet die App passende Vorschläge, ähnliche Folgen und Hörpläne ab. Ein Benutzerkonto oder eigener Server ist nicht erforderlich.

## Funktionen

### Verwalten und bewerten

- Hörstatus und vollständiger Hörverlauf
- vierstufige Bewertung: **Minus**, **Neutral**, **Plus** und **Super**
- persönliche Notizen zu einzelnen Folgen
- Schnellbewertung mit echter Rückgängig-Funktion
- angeheftete Folgen und „Als Nächstes“-Warteschlange

### Finden und entdecken

- 339 Katalogeinträge: Hauptreihe und Specials in der Sammlung; historische und alternative Ausgaben im separaten Archiv
- Mehrfach-Themenfilter (UND/ODER), Hauptthemen und optionale Nebenmotive, anklickbare Tags
- Themen- und Sammlungsauswahl für Empfehlungen und Smart Playlists
- Verfügbarkeit, Ausgabedaten und Verweise auf alternative Fassungen
- Kategorienfilter für Hauptreihe und zusätzliche Formate; separater Sammlungsfortschritt im Hörprofil
- persönliche Empfehlungen mit Gründen und Profilstärke
- Suche nach Titel, Nummer, Figuren, Handlung, Kapiteln, Themen und Autoren
- Community-Rangliste, eigene Bewertungen und persönliche Empfehlungsliste
- ähnliche Folgen und kuratierte Zusammenhänge
- drei Katalogansichten: **Kompakt**, **Details** und **Cover**

### Planen und teilen

- eigene und kuratierte Playlists mit aufklappbaren Kategorien (Essentials/Themen)
- eigene Playlists direkt umbenennen, Beschreibungen bearbeiten und nach Bestätigung löschen (mit Rückgängig)
- Folgeempfehlungen „Passt dazu“ und bis zu zwölf Suchtreffer beim Befüllen von Playlists
- Smart-Playlist-Vorschau vor dem Speichern mit anklickbaren Folgendetails
- abwechslungsreiche Neugenerierung mit Zwei-Runden-Cooldown
- Planung nach Hörzeit, Stimmung, Hörstatus und Autor
- freiwilliger Anzeigename mit automatisch erzeugten Initialen
- drei selbst wählbare Lieblingsfolgen mit automatischer Ergänzung
- teilbares, personalisierbares Hörprofil als PNG-Grafik
- Playlist-Fortschritt und verbleibende Hörzeit

### Streaming und Offline-Nutzung

Unterstützte Links können unter anderem zu folgenden Diensten führen:

- Spotify
- Apple Music
- BookBeat
- Amazon Music
- YouTube Music
- Deezer
- Amazon

Der bevorzugte Anbieter erscheint als Hauptaktion. Weitere vorhandene Dienste bleiben platzsparend eingeklappt.

Die App ist als Progressive Web App installierbar. Oberfläche, Grundkatalog und persönliche Daten bleiben nach dem ersten Laden weitgehend offline verfügbar. Cover und aktualisierte Metadaten benötigen eine Internetverbindung.

## Installation

Die veröffentlichte App läuft direkt über GitHub Pages:

**https://letsmagic.github.io/fallkartei/**

Beim ersten Öffnen im Browser erkennt Die Fallkartei automatisch die passende Installationsmöglichkeit und führt Schritt für Schritt durch den Vorgang. Danach bleibt die Hilfe geschlossen und kann bei Bedarf erneut geöffnet werden.

### iPhone und iPad

In der neuen kompakten Safari-Ansicht erklärt die Hilfe:

1. unten rechts die drei Punkte öffnen
2. **Teilen** auswählen
3. **Zu Home-Bildschirm hinzufügen** antippen
4. mit **Hinzufügen** bestätigen

Bei Safari-Layouts mit direkt sichtbarem Teilen-Symbol wird ein verkürzter Ablauf angeboten.

### Android

In unterstützten Chromium-Browsern erscheint ein eigener Button, der direkt den nativen Installationsdialog öffnet. Ist dieser nicht verfügbar, zeigt die App eine verständliche Anleitung über das Drei-Punkte-Menü.

### Nach der Installation

Beim Start über das App-Symbol wird die Installationshilfe übersprungen und stattdessen die kurze Einführung der eigentlichen App geöffnet. Die Installation bleibt freiwillig; über **Im Browser fortfahren** kann Die Fallkartei auch ohne Installation verwendet werden.

## Daten und Datenschutz

Die Fallkartei verwendet:

- kein Benutzerkonto
- kein eigenes Backend
- keine Analyse- oder Werbetracker
- keine Cloud-Synchronisation

Bewertungen, Notizen, Playlists, Hörverlauf und Einstellungen werden lokal in IndexedDB gespeichert. Regelmäßige JSON-Backups werden empfohlen, insbesondere vor einem Gerätewechsel oder dem Löschen von Browserdaten.

Beim Hosting sowie beim Abruf externer Metadaten, Cover oder Dienste können technisch notwendige Verbindungsdaten durch die jeweiligen Drittanbieter verarbeitet werden.

Ausführliche Informationen stehen in [PRIVACY.md](./PRIVACY.md). Die Anbieterkennzeichnung steht in [IMPRESSUM.md](./IMPRESSUM.md).

## Cover, Metadaten und Quellen

Coverdateien werden nicht als Teil des Katalogs im Repository gespeichert. Die App verwendet externe Bild- und Metadatenlinks und zeigt bei nicht erreichbaren Bildern einen neutralen Platzhalter.

Ergänzende Informationen wie Beschreibungen, Laufzeiten, Kapitel, Sprecherrollen sowie Cover- und Streaminglinks werden aus öffentlich verfügbaren Metadatenquellen ergänzt. Community-Wertungen werden regelmäßig automatisiert aus der öffentlich zugänglichen Rocky-Beach-Hörspielbewertung übernommen. Vor einer Veröffentlichung werden Folgennummern und Titel gegen den lokalen Katalog geprüft; die App selbst ruft Rocky Beach dabei nicht direkt auf jedem Nutzergerät ab.

Details und rechtliche Hinweise stehen in [ATTRIBUTIONS.md](./ATTRIBUTIONS.md).

## Technischer Aufbau

Die App ist bewusst ohne Framework und ohne Build-Schritt umgesetzt:

- Vanilla JavaScript mit ES-Modulen
- IndexedDB für persönliche Daten und Metadaten-Cache
- Service Worker für Offline-Nutzung und kontrollierte Updates
- vollständig statisches Hosting über GitHub Pages
- keine Laufzeitabhängigkeiten

```text
index.html             Oberfläche und Dialoge
style.css              Layout, Komponenten und mobile Anpassungen
install-guide.css      Darstellung der geführten Installation
app.js                  Einstiegspunkt
install-guide.js       Geräteerkennung und Installationsführung
app-controller.js       Rendering und Interaktionen
core.js                 Zustand, Speicherung und Migration
catalog.js              Katalog, Metadaten und Suche
recommendations.js      Geschmacksprofil und Empfehlungen
playlists.js            Playlists und Smart-Planer
backup.js               Export, Import und Zusammenführung
sw.js                   Offline-Cache und Updates
manifest.json           PWA-Konfiguration
episodes-seed.js        eingebetteter Offline-Katalog
episodes.json           alternative Katalogquelle
rocky-rankings.json      automatisch gepflegter Community-Datenstand
update-rocky-rankings.mjs geprüfter Rocky-Beach-Abgleich
.github/workflows/update-rocky-rankings.yml  regelmäßige Aktualisierung
```

## Projektstatus

**Version 1.7.5** ist der aktuelle stabile Release. **Version 1.0.0** war der erste konsolidierte Release unter dem Namen **Die Fallkartei**. Der Quellcode ist im Repository einsehbar; die App wird über GitHub Pages bereitgestellt.

Metadaten können unvollständig, veraltet oder fehlerhaft sein. Hinweise können über GitHub Issues gemeldet werden, sofern sie für das Repository aktiviert sind.

## Rechtlicher Hinweis

Dies ist ein **inoffizielles, nicht-kommerzielles Fanprojekt** und steht in keiner Verbindung zu Sony Music Entertainment, EUROPA, dem KOSMOS Verlag oder weiteren beteiligten Rechteinhabern.

„Die drei ???“, zugehörige Marken, Titel, Cover, Illustrationen und sonstige geschützte Inhalte gehören den jeweiligen Rechteinhabern. Die Fallkartei erhebt keinerlei Anspruch auf diese Inhalte.

Für rechtliche Hinweise oder Anliegen von Rechteinhabern: **fallkartei@gmail.com**

Vollständige Anbieterangaben: [IMPRESSUM.md](./IMPRESSUM.md)

## Lizenz

Für dieses Repository wird derzeit keine Open-Source-Lizenz erteilt. Der Quellcode wird öffentlich zur technischen Bereitstellung und Nachvollziehbarkeit der App gehostet. Alle Rechte an den selbst erstellten Projektbestandteilen bleiben vorbehalten.

## Katalogtests

Bei Änderungen an Katalog oder Filterlogik lokal mit Node.js 22 ausführen: `node --experimental-default-type=module --test tests/catalog.test.mjs`. GitHub Actions führt die Prüfungen auch bei Pull Requests aus. Die Tests ersetzen keinen vollständigen Browser- oder PWA-Test.


### Versionierte Releases

Vor einem neuen Release `APP_VERSION`, die Build-Pfade in `index.html` und `sw.js` aktualisieren und `node scripts/build-release.mjs` ausführen. Die Tests prüfen die Übereinstimmung der veröffentlichten Build-Dateien mit dem Quellcode. Bestehende Builds nicht überschreiben.

## Automatische Folgenveröffentlichung

Die PWA behält einen vollständigen internen Katalog und zeigt nur erschienene Folgen plus die jeweils nächste datierte Ankündigung mit echtem Cover pro Hauptreihe/Specials/Neuvertonungen. Vorschauen haben keine Detailseite oder persönlichen Aktionen. Die Freischaltung erfolgt am deutschen Kalendertag auch mit dem letzten gültigen Offline-Datenstand. Dreimetadaten wird beim Start und während aktiver Nutzung (normal alle sechs Stunden, rund um neue Releases und bei Fehlern alle 15 Minuten) geprüft. Neue eindeutig zugeordnete Specials erhalten dieselbe ID wie in der nativen App (500000 + Dreimetadaten-ID). Mehrdeutige Ausgaben werden nicht geraten oder automatisch umnummeriert. GitHub Actions aktualisiert release-catalog.json stündlich, ohne App-Version oder Offline-Seed zu ändern; Pages wird nur bei geändertem Datenstand neu gebaut. Der Datenfeed enthält keine neu übernommenen fremden Beschreibungstexte oder Bilddateien; diese werden wie bisher direkt vom Gerät abgerufen. Persönliche Daten bleiben vollständig lokal. Der öffentliche Datenfeed ist keine Geheimhaltung zukünftiger Angaben. Bei geschlossener PWA ist Hintergrundausführung nicht garantiert; der Katalog wird beim nächsten Öffnen aktualisiert.

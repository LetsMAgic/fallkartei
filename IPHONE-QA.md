# Private iPhone-Abnahme – Fallkartei 1.8.0

Diese Testmethode veröffentlicht nichts. Der Mac liefert exakt die lokalen Release-Dateien über HTTPS im selben privaten WLAN. Die Live-App auf GitHub Pages bleibt getrennt. Nur eine Kopie des Profils importieren, kein Testbackup in die Live-App zurückspielen.

## Voraussetzungen
Mac und iPhone im selben vertrauenswürdigen WLAN, Python 3 und mkcert (Homebrew: `brew install mkcert`). Kein Portforwarding, kein öffentliches WLAN. Die Vorschau erzeugt eine temporäre lokale Zertifizierungsstelle; nur ihr öffentliches Zertifikat auf dem iPhone installieren, niemals private Schlüssel übertragen. Das Testprofil anschließend entfernen.

## Start
Im ausgepackten Repository des festgelegten Commits:

```bash
python3 scripts/preview-https.py
```

Falls ein VPN eine falsche IP liefert, in den macOS-WLAN-Einstellungen die private IPv4-Adresse nachsehen und `python3 scripts/preview-https.py --ip 192.168.x.y` mit der tatsächlichen Adresse ausführen. Die Ausgabe enthält die echte HTTPS-Adresse und den Pfad zum öffentlichen Zertifikat auf dem Schreibtisch. Das Terminal offen lassen.

## iPhone
1. Normale Fallkartei: Einstellungen → Daten → Backup exportieren. Original sichern.
2. Nur Fallkartei-Test-CA.cer vom Mac per AirDrop übertragen. In Einstellungen → Allgemein → VPN und Geräteverwaltung das heruntergeladene Profil installieren; anschließend Einstellungen → Allgemein → Info → Zertifikatsvertrauenseinstellungen, ausschließlich diese lokale Test-CA aktivieren. Wenn iOS die Installation nicht erlaubt, nicht die TLS-Warnung umgehen.
3. Ausgegebene HTTPS-Adresse in Safari öffnen. Keine Zertifikatswarnung akzeptieren. Über Teilen → Zum Home-Bildschirm hinzufügen, als Fallkartei Test benennen.
4. App über neues Testsymbol öffnen, Version 1.8.0 prüfen. Backup-Kopie importieren. Bei einem privaten IP-Wechsel entsteht ein anderer Origin, also ein separater Speicher.
5. Checkliste im Audit, insbesondere Zufall, Cover, Filter, Layout, Jahresrückblick, Export, Hörstatus/Notizen und Offline-Neustart nach vollständig geladenem Service Worker.
6. Testsymbol und Test-CA-Profil entfernen, Terminal mit Ctrl+C beenden und öffentliche Zertifikatsdatei löschen. Live-App und Originalbackup unverändert lassen.

Diese Methode muss auf dem tatsächlichen Gerät ausprobiert werden. Sie setzt eine erreichbare private WLAN-IP, zulässige Zertifikatsinstallation und gegebenenfalls Freigabe der lokalen macOS-Firewall voraus. Sie ist kein öffentliches Deployment und kein TestFlight.

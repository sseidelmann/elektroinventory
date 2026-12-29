# ElektroInventar

Installierbare Web-App (PWA) für Elektronik-Bauteile. Die Daten liegen auf dem Gerät und, nach dem Verbinden, in der Datei `elektroinventar.json` in deinem Google Drive.

## 1. Online stellen (HTTPS)

Die App braucht eine HTTPS-Adresse. Es wird nur der Programmcode hochgeladen, nicht dein Inventar.

- **GitHub Pages:** neues Repository anlegen (kostenlos nur öffentlich), den Inhalt dieses Ordners hochladen, unter *Settings → Pages* den Branch `main` auswählen. Adresse: `https://<benutzer>.github.io/<repo>/`
- **Netlify Drop** (ohne Git): den Ordner auf <https://app.netlify.com/drop> ziehen.

## 2. Google-Zugang einrichten (einmalig)

1. <https://console.cloud.google.com> öffnen und ein neues Projekt anlegen.
2. *APIs & Dienste → Bibliothek*: **Google Drive API** aktivieren.
3. *Google Auth Platform* (OAuth-Zustimmungsbildschirm): App-Name und E-Mail eintragen, Zielgruppe **Extern**, unter *Testnutzer* deine eigene Google-Adresse hinzufügen.
4. *Clients → Client erstellen*, Typ **Webanwendung**. Unter *Autorisierte JavaScript-Quellen* eintragen:
   - die Adresse aus Schritt 1 **ohne Pfad**, z. B. `https://<benutzer>.github.io`
   - zum lokalen Testen `http://localhost:8765`
5. Die Client-ID in `config.js` eintragen und die Datei neu hochladen.

## 3. Installieren

Adresse in Chrome auf dem Handy öffnen, Menü ⋮ → *App installieren*. Danach oben auf die Wolke tippen und mit Google verbinden.

Bisherige Daten aus der alten HTML-Datei: dort *Einstellungen → JSON-Backup speichern*, in der neuen App *JSON-Backup importieren*. Am besten vor dem ersten Verbinden.

## Verhalten der Synchronisation

| Punkt an der Wolke | Bedeutung |
| --- | --- |
| grau | nicht verbunden |
| grün | synchronisiert |
| blau | läuft gerade |
| gelb | offline oder Anmeldung abgelaufen, antippen |
| rot | Fehler, Text steht unter *Einstellungen* |

- Die Google-Anmeldung gilt etwa eine Stunde, auch wenn die App zwischendurch geschlossen wird. Danach erneuert die App sie beim ersten Antippen (kurz erscheint ein Google-Fenster). Brichst du das ab, reicht ein Tipp auf die Wolke.
- Wurde auf dem Gerät **und** in Drive etwas geändert, fragt die App, welcher Stand gelten soll.
- Die App sieht in Drive nur Dateien, die sie selbst angelegt hat. Eine von Hand hochgeladene `elektroinventar.json` findet sie nicht.

## Lokal testen

```bash
python3 -m http.server 8765 --bind 127.0.0.1
```

## APK (optional)

Die veröffentlichte Adresse bei <https://www.pwabuilder.com> eingeben und das Android-Paket erzeugen.

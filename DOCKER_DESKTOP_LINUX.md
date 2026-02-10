# Docker Desktop unter Linux starten

## Warum `systemctl --user start docker-desktop` nicht funktioniert

Die Meldung **„Unit docker-desktop.service could not be found“** erscheint, wenn **Docker Desktop** (die GUI-Variante von Docker) **nicht installiert** ist.

Auf deinem System läuft aktuell **Docker Engine** (z. B. das Paket `docker.io` von Ubuntu). Das reicht für dieses Projekt aus: `docker-compose` und alle Container (Postgres, Worker) funktionieren damit.

- **Docker Engine** = Dienste unter Linux (z. B. `systemctl start docker` mit **sudo**, kein User-Service).
- **Docker Desktop** = eigenes Programm mit GUI, installiert sich z. B. unter `/opt/docker-desktop` und legt dabei einen **User-Service** `docker-desktop.service` an.

Solange du nur Docker Engine nutzt, gibt es **keinen** User-Service `docker-desktop` – deshalb schlägt `systemctl --user start docker-desktop` fehl.

---

## Option 1: Nur Docker Engine (für dieses Projekt ausreichend)

- Docker starten (einmalig oder nach Neustart):
  ```bash
  sudo systemctl start docker
  ```
- Automatisch beim Boot starten:
  ```bash
  sudo systemctl enable docker
  ```
- Danach im Projektordner:
  ```bash
  docker-compose up -d postgres simulation-worker beeinflusser team-movement
  ```

Es ist **nicht nötig**, Docker Desktop zu installieren, um den Maintenance Copilot zu betreiben.

---

## Option 2: Docker Desktop installieren (optional)

Wenn du die **Docker-Desktop-Oberfläche** (Container verwalten, Images, Volumes etc.) nutzen willst:

1. Installation wie im Projekt beschrieben:
   ```bash
   sudo bash install-docker-and-desktop.sh
   ```
2. Nach der Installation:
   - **Aus dem Anwendungsmenü:** „Docker Desktop“ starten, oder
   - **Aus dem Terminal:**
     ```bash
     systemctl --user start docker-desktop
     ```
   Der Befehl funktioniert erst **nach** der Installation von Docker Desktop, weil erst dann die Unit `docker-desktop.service` angelegt wird.

---

## Kurzfassung

| Befehl | Bedeutung |
|--------|-----------|
| `systemctl --user start docker-desktop` | Startet **Docker Desktop** (nur vorhanden, wenn Docker Desktop installiert wurde). |
| `sudo systemctl start docker` | Startet die **Docker Engine** (z. B. unter Ubuntu mit `docker.io`). |

Für den Maintenance Copilot reicht die Docker Engine; der Fehler bei `systemctl --user start docker-desktop` ist erwartbar, wenn Docker Desktop nicht installiert ist.

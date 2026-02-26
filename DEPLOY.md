# Produktion mit Docker – Anleitung

Diese Anleitung bringt den Maintenance Copilot **auf einer beliebigen Maschine mit minimalem Aufwand** zum Laufen. Voraussetzung: **Docker** und **Docker Compose** (v2) sind installiert.

---

## Auf neuer Maschine in wenigen Schritten

### 1. Projekt besorgen

**Option A – Repository klonen (empfohlen):**
```bash
git clone https://github.com/DEIN_USERNAME/maintenance-copilot.git
cd maintenance-copilot
```

**Option B – Projektordner kopieren** (z. B. per USB, Netzwerk): Einfach den kompletten Ordner „Maintenance Copilot“ auf die Zielmaschine kopieren und im Terminal in diesen Ordner wechseln.

---

### 2. Umgebung anlegen (einmalig)

```bash
cp .env.example .env
```

**Für den ersten Start reicht die Standard-.env.** Die Default-Werte verbinden die Container untereinander; die App erreichst du unter **http://localhost:6715**.

**Für echte Produktion** in `.env` anpassen:

- **POSTGRES_PASSWORD** – Sicheres Passwort (in `docker-compose.yml` wird `POSTGRES_PASSWORD` aus der Umgebung gelesen, falls du es dort setzt).
- **OPENAI_API_KEY** / **ANTHROPIC_API_KEY** – Für KI-Agenten (optional, können leer bleiben).
- **LANGFUSE_*** – Nur nötig, wenn du Langfuse (Observability) mit eigenem Login nutzt.

---

### 3. Alle Dienste starten

**Ein Befehl startet alles (empfohlen):**
```bash
docker compose up -d --build
```

Dabei werden gebaut und gestartet:

- **postgres** – Datenbank (Port 5434 nach außen)
- **app** – Next.js Frontend (Port 6715)
- **agents** – Python-Agenten (intern)
- **simulation-worker** – Simulationsticks
- **team-movement** – Team-Bewegungen
- **beeinflusser** – Beeinflusser-Service
- **langfuse** – Observability (Port 3002)

**Alternative: Setup-Skript (legt .env an, wenn fehlend, und startet Docker):**
```bash
node scripts/setup-production.js
```

Das Skript kopiert bei fehlender `.env` die `.env.example` und startet `docker compose up -d --build`. Anschließend die angezeigten Schritte im Browser ausführen (siehe Schritt 4).

---

### 4. Migrationen ausführen (einmalig nach dem ersten Start)

1. Im Browser öffnen: **http://localhost:6715/settings**
2. Unter **Datenbank**: auf **„Migrationen ausführen“** klicken.
3. Optional: **„Demo-Daten einfügen“** (falls angeboten).

**Alternativ per Skript (wenn Node.js auf der Maschine installiert ist und DATABASE_URL in .env auf die erreichbare DB zeigt, z. B. localhost:5434):**
```bash
node scripts/run-migrate.js
```

Danach ist die App nutzbar unter **http://localhost:6715**.

---

## Kurzreferenz: Was muss ich auf der neuen Maschine tun?

| Schritt | Aktion |
|--------|--------|
| 1 | Projekt klonen oder Ordner kopieren, `cd maintenance-copilot` |
| 2 | `cp .env.example .env` (ggf. POSTGRES_PASSWORD/API-Keys anpassen) |
| 3 | `docker compose up -d --build` |
| 4 | Browser: http://localhost:6715/settings → **Migrationen ausführen** |

Damit ist das System lauffähig. Kein manuelles Installieren von Node, Python oder PostgreSQL auf dem Host nötig – alles läuft in Containern.

**Wichtig:** `docker compose` immer **aus dem Projektroot** ausführen (dort, wo `docker-compose.yml` und der Ordner `migrations/` liegen). Sonst findet die App die Migrationen nicht (Fehler „Migrations directory not found“ / „03_seed_demo.sql nicht gefunden“). Der App-Container erwartet das Volume `./migrations:/app/migrations` und die Umgebungsvariable `MIGRATIONS_DIR=/app/migrations`.

---

## Ports (Standard)

| Service     | Port (Host) | Beschreibung              |
|------------|-------------|---------------------------|
| app        | 6715        | Next.js Frontend           |
| postgres   | 5434        | PostgreSQL (für Skripte)  |
| langfuse   | 3002        | Langfuse UI                |
| agents     | 8000        | Nur intern (App → agents)  |

---

## Nützliche Befehle

```bash
# Alle Container starten
docker compose up -d --build

# Logs anzeigen (alle Dienste)
docker compose logs -f

# Nur App und Postgres
docker compose logs -f app postgres

# Alles stoppen
docker compose down

# Stoppen inkl. Datenbank-Volumes (alle Daten weg)
docker compose down -v
```

---

## Sicherheit in Produktion

- **POSTGRES_PASSWORD** in `.env` oder Umgebung mit starkem Passwort setzen; in `docker-compose.yml` kann `POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-postgres}` genutzt werden (Default nur für Entwicklung).
- **.env** nicht ins Repository committen (steht in `.gitignore`).
- Firewall: Nur benötigte Ports (z. B. 6715, ggf. 3002) von außen freigeben; Postgres (5434) und Agents (8000) nur intern oder für Admin-Zugriff nutzen.
- Für echten Produktionseinsatz: **HTTPS** über Reverse-Proxy (Nginx, Caddy) und sichere Langfuse-Keys verwenden.

### Langfuse: „Connection timed out“ oder extrem lange Wartezeiten

- **Port 3002** muss in der Firewall des Servers geöffnet sein, wenn du Langfuse von einem anderen Rechner aus aufrufst (z. B. `http://<SERVER>:3002`).
- Beim Zugriff von außen in der **.env** setzen: `LANGFUSE_NEXTAUTH_URL=http://<IP-oder-Hostname-des-Servers>:3002` (z. B. `http://192.168.1.100:3002`). Sonst leitet Langfuse auf `localhost` um und der Browser kann nicht verbinden.
- Beim ersten Start kann Langfuse einige Minuten brauchen (Datenbank-Setup). Logs prüfen: `docker compose logs -f langfuse`.

---

## Deploy per GitLab CI (Advisory-Server)

Wenn das Projekt in GitLab liegt und ein Runner mit Tag **advisory** auf dem Zielserver (oder mit SSH-Zugriff darauf) läuft:

1. **CI/CD-Variablen** in GitLab setzen (Settings → CI/CD → Variables):
   - **ADVISORY_HOST**: IP oder Hostname des Servers (z. B. `192.168.1.100` oder `server.example.com`). Ohne diese Variable wird `localhost` verwendet (dann muss der Job auf dem Server laufen).
   - **ADVISORY_USER**: SSH-Benutzer auf dem Server (z. B. `ubuntu`).
   - **SSH_PRIVATE_KEY**: Type **File**, der private SSH-Key für Zugriff auf den Server (Inhalt der Key-Datei). Optional als **Masked** markieren.

2. **Deploy-Job** in der Pipeline manuell starten (Stage **deploy**). Der Job baut die Images auf dem Server, startet `docker compose up`, wartet auf die App und **führt die Datenbank-Migrationen automatisch aus** (Energy/Telco-Branchen, Szenarien, Teams). Danach sind Energy und Telco in der App wählbar.

3. Optional: Unter **http://<SERVER>:6715/settings** kannst du **Demo-Daten einfügen** oder weitere Einstellungen vornehmen.

Die Dateien `conf/inventory.yml` und `conf/ssh_config` werden beim Lauf der Pipeline aus diesen Variablen erzeugt; die Version im Repo dient nur als Vorlage/Default.

---

## Repository hochladen (z. B. GitHub)

Falls du das Projekt auf eine andere Maschine bringen willst, indem du es zuerst hochlädst:

1. Auf GitHub: [New repository](https://github.com/new) anlegen (z. B. `maintenance-copilot`), ohne README/.gitignore.
2. Im Projektordner:
   ```bash
   git init
   git add .
   git commit -m "Initial commit – Maintenance Copilot"
   git branch -M main
   git remote add origin https://github.com/DEIN_USERNAME/maintenance-copilot.git
   git push -u origin main
   ```
3. Auf der anderen Maschine: `git clone ...` und dann Schritte 2–4 oben ausführen.

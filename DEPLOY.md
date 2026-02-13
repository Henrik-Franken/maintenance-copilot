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

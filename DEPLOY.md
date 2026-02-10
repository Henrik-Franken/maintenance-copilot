# Produktion mit Docker

Alle Services laufen als Docker-Container. Nach dem Klonen und Konfigurieren reicht `docker compose up -d`.

## Voraussetzungen

- Docker und Docker Compose (v2)
- Optional: Git (zum Klonen)

## 1. Repository klonen

```bash
git clone https://github.com/DEIN_USERNAME/maintenance-copilot.git
cd maintenance-copilot
```

## 2. Umgebung konfigurieren

```bash
cp .env.example .env
```

In `.env` anpassen:

- **DATABASE_URL**: Bei Nutzung von `docker compose` für alle Services bleibt der Wert aus `.env.example` nur für lokale Skripte (z. B. Migrationen vom Host). Die Container setzen ihre eigene `DATABASE_URL` (intern: `postgres:5432`).
- **POSTGRES_PASSWORD**: Für Produktion in `docker-compose.yml` oder per `.env` einen sicheren Wert setzen (und ggf. `POSTGRES_USER`/`POSTGRES_DB` anpassen).
- **OPENAI_API_KEY** / **ANTHROPIC_API_KEY**: Für KI-Agenten (optional).
- **LANGFUSE_***: Wenn Langfuse genutzt wird, Keys aus dem Langfuse-Dashboard eintragen.

Für reine Container-Umgebung (alles in Docker) müssen in `.env` mindestens gesetzt sein:

- `POSTGRES_PASSWORD` (wenn du von der Default-Konfiguration abweichst)
- Optional: API-Keys und Langfuse-Keys für Agenten/Observability

## 3. Alle Container starten

```bash
docker compose up -d --build
```

Es werden gebaut und gestartet:

- **postgres** – Datenbank (Port 5434 nach außen, intern 5432)
- **app** – Next.js Frontend (Port 6715)
- **agents** – Python-Agenten (Port 8000, nur intern)
- **simulation-worker** – Simulationsticks
- **team-movement** – Team-Bewegungen
- **beeinflusser** – Beeinflusser-Service
- **langfuse** – Observability (Port 3001)

## 4. Migrationen ausführen

Nach dem ersten Start:

1. Im Browser: **http://localhost:6715/settings** (bzw. deine gewählte Host-URL).
2. Unter „Datenbank“: **Migrationen ausführen** klicken.
3. Optional: **Demo-Daten einfügen** (über die gleiche Seite, falls angeboten).

Alternativ einmalig per Skript (vom Host, mit erreichbarer DB):

```bash
node scripts/reset-db-and-migrate.js
```

(Dabei muss `DATABASE_URL` in `.env` auf die von außen erreichbare DB zeigen, z. B. `localhost:5434`.)

## 5. App nutzen

- **App**: http://localhost:6715  
- **Einstellungen / DB-Status**: http://localhost:6715/settings  
- **Langfuse** (falls gestartet): http://localhost:3001  

## Nützliche Befehle

```bash
# Logs aller Services
docker compose logs -f

# Nur App und Postgres
docker compose logs -f app postgres

# Container stoppen
docker compose down

# Container inkl. Volumes löschen (DB-Daten weg)
docker compose down -v
```

## Ports (Standard)

| Service   | Port (Host) | Beschreibung        |
|----------|-------------|----------------------|
| app      | 6715        | Next.js Frontend     |
| postgres | 5434        | PostgreSQL           |
| langfuse | 3001        | Langfuse UI          |
| agents   | 8000        | Nur intern (App → agents) |

## Sicherheit in Produktion

- Starke **POSTGRES_PASSWORD** und ggf. eigener DB-User.
- **.env** nicht ins Repository committen (bereits in `.gitignore`).
- Firewall: Nur benötigte Ports (z. B. 6715, 3001) von außen freigeben; Postgres und Agents nur intern erreichbar lassen.
- Für echten Produktionseinsatz: HTTPS (z. B. Reverse-Proxy wie Nginx/Caddy) und sichere Langfuse-Keys verwenden.

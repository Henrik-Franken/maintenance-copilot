# Agentic AI Maintenance Copilot

Interaktiver Showcase für Predictive Maintenance (Energie, Telekommunikation). Nutzt **Next.js**-Frontend, **PostgreSQL** und einen **LangGraph-basierten Agenten-Layer** (Python); Observability mit **Langfuse**.

**Produktion mit Docker:** Siehe **[DEPLOY.md](DEPLOY.md)** – alle Container (App, Postgres, Agents, Simulation-Worker, Team-Movement, Langfuse) mit einer Anleitung.

---

## Schnellstart zum Testen

**Einmalig:** `.env` anlegen (z. B. `copy .env.example .env`) und eintragen:
   - **DATABASE_URL** (z. B. `postgresql://postgres:postgres@localhost:5434/maintenance_copilot`)
   - Optional: **NEXT_PUBLIC_SUPABASE_URL** und **NEXT_PUBLIC_SUPABASE_ANON_KEY** für Sync

**Im Projektroot** starten (Frontend + Docker-Dienste):

```bash
npm run dev
```

Oder **per Doppelklick** im Explorer: `start-dev.bat` starten.

Dabei werden **Postgres**, **Agents**, **Simulation-Worker** und **Team-Movement** per Docker gestartet, damit die Simulation läuft (Ticks, Telemetrie) und die KI-Agenten Daten erhalten.

Anschließend **im Browser** öffnen:

   - **http://localhost:6715** → App
   - **http://localhost:6715/settings** → Datenbank-Status, Migrationen, **Langfuse** öffnen (Port 3001)

---

## Lokaler Start (ohne Docker für die App)

1. **Umgebung**: Im **Projektroot** `.env` anlegen (aus `.env.example`); im Ordner **frontend** ggf. `.env.local` (Kopie von `.env`), damit Next.js `DATABASE_URL` sieht.

2. **Nur Datenbank per Docker starten** (im Projektroot):
   ```bash
   docker compose up -d postgres
   ```

3. **Frontend lokal starten**:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

4. **Konfiguration**:
   - **App**: http://localhost:6715  
   - **Einstellungen**: http://localhost:6715/settings  
     - Datenbank-Status prüfen, **Migrationen ausführen**, Demo-Daten einfügen  
     - **Langfuse** öffnen (Observability für Agenten-Traces): http://localhost:3001  

---

## Supabase-Daten in lokale DB kopieren

Falls du eine bestehende Supabase-Datenbank hast:

1. In `.env` eintragen: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (aus Supabase Dashboard).
2. Lokale PostgreSQL und Migrationen laufen (unter /settings „Migrationen ausführen“).
3. Im Projektroot:
   ```bash
   cd scripts && npm install && cd ..
   node scripts/sync-supabase-to-local.js
   ```

---

## Produktiv mit Docker (alle Dienste im Container)

```bash
docker compose up -d
```

- **App**: http://localhost:6715  
- **PostgreSQL**: Port 5434 (lokal gemappt)
- **Langfuse** (wenn im docker-compose): http://localhost:3001  
- **Agents**: Python FastAPI-Service für LangGraph-Agenten
- **Simulation-Worker**: Ticks, Telemetrie, Anomalien für laufende Simulationen
- **Team-Movement**: Bewegungen der Wartungsteams

Lokal ohne App-Container: `docker compose up -d postgres simulation-worker team-movement agents` und `npm run dev` im Frontend – so läuft die Simulation mit Ticks und Agenten.

---

## Weitere Dokumentation

- **[DOCUMENTATION.md](./DOCUMENTATION.md)** – Was das Tool kann, Aktivitätslog, KI-Aktivität, Karte, Turbinen
- **[DOCKER_SETUP.md](./DOCKER_SETUP.md)** – Docker-Installation und PostgreSQL-Setup
- **[DOCKER_DESKTOP_LINUX.md](./DOCKER_DESKTOP_LINUX.md)** – Docker Desktop unter Linux starten
- **[POSTGRES_PORTABLE.md](./POSTGRES_PORTABLE.md)** – Portable PostgreSQL ohne Admin-Rechte
- **[OHNE_ADMIN.md](./OHNE_ADMIN.md)** – Gehostete PostgreSQL ohne lokale Installation
- **[frontend/README.md](./frontend/README.md)** – Frontend-Dokumentation
- **[frontend/THEME.md](./frontend/THEME.md)** – Theme und Design-System

---

## Projektstruktur

```
Maintenance Copilot/
├── frontend/              # Next.js Frontend
│   ├── app/              # Next.js App Router
│   ├── components/       # React-Komponenten
│   ├── lib/              # Utilities, API-Client, DB-Queries
│   └── hooks/            # React Hooks
├── agents/               # LangGraph Agenten (Python, geplant)
├── scripts/              # Setup- und Utility-Skripte
├── migrations/           # Datenbank-Migrationen
├── services/             # Simulation-Worker, Beeinflusser, Team-Movement
├── docker-compose.yml    # Docker-Konfiguration
└── nginx.conf            # Optional: Nginx Reverse Proxy
```

## Technologien

- **Frontend**: Next.js 16, React 19, TypeScript, Tailwind CSS
- **Backend**: Next.js API Routes, PostgreSQL
- **Agenten**: LangGraph (Python), FastAPI (geplant)
- **Observability**: Langfuse
- **Datenbank**: PostgreSQL (lokal/Docker oder gehostet)
- **Visualisierung**: Leaflet (Karten), vis-timeline (Timeline)

## Features

- **Simulation**: Vergleich zwischen Regelprozess und Agentic AI
- **Timeline-Visualisierung**: Parallele Darstellung beider Prozesse
- **Dispatch-Karte**: Teams und Geräte auf interaktiver Karte
- **KPI-Dashboard**: Key Performance Indicators
- **Incident-Management**: Verwaltung von Wartungsvorfällen
- **Approval-Workflow**: Genehmigung von Wartungsvorschlägen

---

## Repository auf GitHub hochladen

Das Projekt ist git-ready (Branch `main`, initialer Commit). Neues GitHub-Repo anlegen und pushen:

1. **Auf GitHub**: [New repository](https://github.com/new) → Name z. B. `maintenance-copilot` (privat oder öffentlich) → **Create repository** (ohne README/ .gitignore).

2. **Im Projektordner** (einmalig Remote setzen und pushen):

   ```bash
   git remote add origin https://github.com/DEIN_USERNAME/maintenance-copilot.git
   git push -u origin main
   ```

   Oder mit SSH: `git@github.com:DEIN_USERNAME/maintenance-copilot.git`

3. **Optional** – Git-Identität für dieses Repo anpassen:

   ```bash
   git config user.name "Dein Name"
   git config user.email "deine@email.de"
   ```

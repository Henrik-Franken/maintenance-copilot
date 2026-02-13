# Agentic AI Maintenance Copilot

Interaktiver Showcase für Predictive Maintenance (Energie, Telekommunikation). Nutzt **Next.js**-Frontend, **PostgreSQL** und einen **LangGraph-basierten Agenten-Layer** (Python); Observability mit **Langfuse**.

**Produktion mit Docker:** Siehe **[DEPLOY.md](DEPLOY.md)** – vollständige Anleitung, damit auf einer **anderen Maschine** mit minimalem Aufwand alles läuft (nur Docker nötig).

---

## Auf anderer Maschine zum Laufen bringen (minimal)

1. **Projekt klonen oder Ordner kopieren**, dann in den Projektordner wechseln.
2. **Umgebung anlegen:** `cp .env.example .env` (für Produktion ggf. `POSTGRES_PASSWORD` in `.env` anpassen).
3. **Alles starten:** `docker compose up -d --build`
4. **Im Browser:** http://localhost:6715/settings → **„Migrationen ausführen“** klicken, optional **„Demo-Daten einfügen“**.

**Alternativ ein Skript:** `node scripts/setup-production.js` legt bei Bedarf `.env` an und startet alle Container; danach die angezeigten Schritte im Browser ausführen.

Details und Sicherheitshinweise: **[DEPLOY.md](DEPLOY.md)**.

---

## Schnellstart zum Testen (lokale Entwicklung)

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
   - **http://localhost:6715/settings** → Datenbank-Status, Migrationen, **Langfuse** öffnen (Port 3002)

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
     - **Langfuse** öffnen (Observability für Agenten-Traces): http://localhost:3002  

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
docker compose up -d --build
```

- **App**: http://localhost:6715  
- **PostgreSQL**: Port 5434 (vom Host erreichbar)
- **Langfuse**: http://localhost:3002  
- **Agents**, **Simulation-Worker**, **Team-Movement**: laufen intern

Nach dem ersten Start: **http://localhost:6715/settings** → Migrationen ausführen. Ausführliche Anleitung: **[DEPLOY.md](DEPLOY.md)**.

---

## Weitere Dokumentation

- **[DEPLOY.md](./DEPLOY.md)** – Produktion mit Docker, Auf neuer Maschine in wenigen Schritten
- **[DOCUMENTATION.md](./DOCUMENTATION.md)** – Was das Tool kann, Aktivitätslog, KI-Aktivität, Karte, Industrien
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

## Repository hochladen (z. B. GitHub)

1. **Auf GitHub**: [New repository](https://github.com/new) anlegen (z. B. `maintenance-copilot`), ohne README/.gitignore.

2. **Im Projektordner** (falls noch kein Git-Repo):
   ```bash
   git init
   git add .
   git commit -m "Initial commit – Maintenance Copilot"
   git branch -M main
   git remote add origin https://github.com/DEIN_USERNAME/maintenance-copilot.git
   git push -u origin main
   ```
   Oder mit SSH: `git@github.com:DEIN_USERNAME/maintenance-copilot.git`

3. **.env** wird nicht mit hochgeladen (steht in `.gitignore`). Auf der anderen Maschine: `cp .env.example .env` und dann Schritte aus **[DEPLOY.md](DEPLOY.md)**.

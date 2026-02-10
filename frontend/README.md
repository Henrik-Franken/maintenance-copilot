# Predictive Maintenance Agent V2 - Frontend

React/Next.js Frontend für den Predictive Maintenance Showcase.

## Features

- **Landing Screen**: Szenario-Auswahl, Modus-Auswahl (Vergleich vs. Nur Agentic AI)
- **Simulation Screen**: 
  - Timeline-Vergleich (Regelprozess vs. Agentic AI)
  - Dispatch-Karte mit Teams und Turbinen
  - KPI-Panel mit 8 KPIs
  - Incident-Management mit Drawer
  - Approval-Workflow für Maintenance Proposals
- **Design**: Magenta/Schwarz/Weiß Theme mit Logo-Toggle (DTC/TSI)

## Setup

1. Installiere Dependencies:
```bash
npm install
```

2. Erstelle `.env.local` (oder nutze `.env` im Projektroot). Siehe `.env.example` im Projektroot:
```
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/maintenance_copilot
N8N_INTERNAL_URL=http://localhost:5678
NEXT_PUBLIC_REALTIME_ENABLED=false
NEXT_PUBLIC_POLLING_INTERVAL_MS=2000
```
   - Datenbank und n8n zuerst mit `docker compose up -d` (im Projektroot) starten.
   - Unter http://localhost:3000/settings: DB-Status prüfen, Migrationen ausführen, n8n öffnen.

3. Starte Development Server:
```bash
npm run dev
```

Die App läuft dann auf http://localhost:3000

## Projektstruktur

```
frontend/
├── app/                    # Next.js App Router
│   ├── api/               # API-Routen (DB, n8n-Proxy, db/status, db/migrate)
│   ├── page.tsx           # Landing Screen
│   ├── simulation/        # Simulation Screen
│   ├── settings/          # Einstellungen (DB, n8n)
│   └── layout.tsx         # Root Layout
├── components/
│   ├── simulation/       # Simulation-spezifische Komponenten
│   ├── shared/          # Geteilte Komponenten
│   └── ui/              # UI-Komponenten
├── lib/
│   ├── api/             # API-Client (fetch zu Next.js API)
│   ├── db.ts            # PostgreSQL-Zugriff (API-Routen)
│   ├── db/              # Datenbank-Queries (PostgreSQL)
│   ├── n8n/             # n8n Webhooks über /api/n8n
│   └── types/           # TypeScript Types
├── hooks/               # React Hooks
└── public/logos/        # Logo-Dateien
```

## Technologien

- **Next.js 16** mit App Router
- **React 19**
- **TypeScript**
- **Tailwind CSS** (v4)
- **PostgreSQL** (lokal, Docker) für Datenhaltung; Zugriff über Next.js API-Routen
- **n8n** (lokal, Docker) für Workflows; Aufruf über Proxy unter `/api/n8n` und `/n8n` (UI)
- **Leaflet** für Kartenvisualisierung
- **vis-timeline** für Timeline-Visualisierung

## Wichtige Hinweise

- Daten werden über die Next.js-API (`/api/scenarios`, `/api/simulations`, …) aus PostgreSQL geladen.
- Realtime: Polling (kein Supabase Realtime); Intervall über `NEXT_PUBLIC_POLLING_INTERVAL_MS`.
- n8n: Webhooks unter `/api/n8n/webhook/...` (gleicher Port); n8n-UI unter http://localhost:3000/n8n.
- Einstellungen: http://localhost:3000/settings (DB-Status, Migrationen, n8n-Link).
- Logo-Toggle: Klick auf Logo wechselt zwischen DTC und TSI.

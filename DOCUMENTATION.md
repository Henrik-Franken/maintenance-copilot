# Maintenance Copilot – Dokumentation

## Zugriff / URLs

- **App (Frontend):** **http://localhost:6715**  
  Die Anwendung läuft standardmäßig auf Port **6715**, nicht auf 3001.
- **Langfuse (Observability):** http://localhost:3001  
  Optional; nur für Agenten-Traces. Bei „Page isn’t working“ war früher `NEXTAUTH_URL` nicht gesetzt – in `docker-compose.yml` ist jetzt `NEXTAUTH_URL: http://localhost:3001` gesetzt. Langfuse neu starten: `docker-compose up -d langfuse`.
- **Agenten-API:** http://localhost:8000  
  Python-Service für KI-Agenten. Root (/) leitet auf /docs weiter. Bei „Connection refused“ Agenten starten: `docker compose up -d agents`.  
  **Nach Änderungen am Agenten-Code** (z. B. in `agents/src/`) Image neu bauen und Container neu starten: `docker compose build agents && docker compose up -d agents`.

---

## Was ist der Maintenance Copilot?

Der **Maintenance Copilot** ist ein interaktiver Showcase für **Predictive Maintenance** im Energiesektor. Er vergleicht einen regelbasierten Ablauf mit einem **agentenbasierten (KI-)Ansatz** und visualisiert beide in Echtzeit.

---

## Was kann das Tool?

- **Szenarien auswählen und Simulation starten**  
  Auf der Startseite wählen Sie ein Szenario (z. B. Windpark), den Modus (Vergleich Regelprozess vs. Agentic AI oder nur Agentic AI) und starten die Simulation mit optionalen Parametern (Intensität, Tick-Intervall, betroffene Turbinen, Fehlerwahrscheinlichkeiten).

- **Laufende Simulation steuern**  
  Während die Simulation läuft: **Pausieren**, **Fortsetzen** oder **Beenden**. Status und Modus werden oben angezeigt. **Run beenden:** Setzt den Status auf „beendet“ (finished). Der **Simulation-Worker** und der **Team-Movement-Service** verarbeiten nur Runs mit Status `running`. Sobald Sie beenden, wird also nichts mehr für diesen Run berechnet oder bewegt.

- **Aktivitätslog**  
  Zeigt Einträge zu Anomalien, Wartungsfällen, Vorschlägen und starken Änderungen (z. B. Vibration, Temperatur, Leistung). Der Bereich ist **ein- und ausklappbar** (Standard: ausgeklappt). Klick auf einen Eintrag mit Turbine springt zur Karte und zum Turbinen-Dashboard.

- **KI-Aktivität**  
  Zeigt den aktuellen KI-Status (Beobachtet, Bewertet, Handelt, Wartet), aktive Kontexte und aktive Fälle. Ebenfalls **ein- und ausklappbar** (Standard: ausgeklappt).

- **Dispatch-Karte**  
  Karte mit **Turbinen/Geräten** (farbig nach Status: Normal, Wartung, Blockiert) und **Wartungsteams** (Position, Transportmittel). Wenn keine Geräte in der Datenbank sind, erscheint ein Hinweis mit Link zu den Einstellungen.

- **Turbinen-Dashboard**  
  Nach Klick auf eine Turbine auf der Karte: Details, Telemetrie, Anomalien und Kontexte für diese Turbine.

- **Entscheidungsübersicht & Kalender**  
  Unter der Karte: Übersicht über Entscheidungskontexte sowie **Kalenderübersicht** mit **Wochenplan** (7 Tage), **Status der Wartungsteams** (Bereit / Unterwegs / Im Einsatz) und Liste aller Termine.

- **Einstellungen**  
  Unter **/settings**: Datenbank-Status, Migrationen ausführen, **Langfuse-Dashboard** öffnen (Observability für Agenten-Traces, Port 3001), Sprache umschalten, ggf. alle Simulationen löschen.

- **Daten aus Supabase übernehmen**  
  Mit konfigurierter Supabase-URL und Key: Skript `node scripts/sync-and-backup-from-supabase.js` lädt Daten von Supabase in die lokale DB und legt Backups (JSON + SQL) im Ordner `backups/` an.

---

## Wichtige Hinweise

- **Keine Turbinen auf der Karte?**  
  In der Datenbank müssen Geräte (Tabelle `Device`) mit gültigen Koordinaten existieren. Unter **Einstellungen** können Sie Demo-Daten einfügen oder Geräte manuell anlegen.

- **Aktivitätslog leer?**  
  Einträge entstehen, sobald die Simulation Anomalien, Fälle oder Vorschläge erzeugt. Zu Beginn eines Laufs ist „Keine Aktivitäten“ normal.

- **Technologie**  
  Frontend: Next.js 16, React 19, TypeScript, Tailwind. Backend: Next.js API Routes, PostgreSQL. Agenten: LangGraph (Python). Observability: Langfuse. Optional: Supabase als Datenquelle.

Weitere technische Details und Setup: **README.md**.

---

## Alles neu starten

**Wenn du sagst „alles neu starten“, sind damit immer gemeint:**

- **PostgreSQL** (Datenbank)
- **KI-Agenten** (Agenten-Service, Port 8000)
- **Frontend** (Next.js, Port 6715)

**Empfohlener Befehl:**

```bash
node scripts/start-dev.js
```

Das Skript startet Docker-Container für **Postgres** und **Agenten**, übernimmt die `.env` ins Frontend und startet das Frontend auf Port 6715. Kein separates Starten der Agenten nötig.

**Nur Docker-Dienste neu starten (ohne Frontend):**

```bash
docker compose restart postgres agents
```

**Agenten-Code wurde geändert (z. B. Fix in scheduling.py)?** Dann Image neu bauen, sonst läuft weiter der alte Stand:

```bash
docker compose build agents && docker compose up -d agents
```

Danach ggf. Frontend neu starten: `node scripts/start-dev.js` oder `npm run dev` im Ordner `frontend`.

---

## Test starten (Schritte)

1. **PostgreSQL**  
   - Mit Docker: `docker compose up -d postgres` (Port 5434).  
   - Oder lokale PostgreSQL mit Datenbank `maintenance_copilot`.  
   - `.env`: `DATABASE_URL=postgresql://postgres:postgres@localhost:5434/maintenance_copilot`

2. **Migrationen ausführen**  
   ```bash
   node scripts/run-migrate.js
   ```
   Führt alle Schema- und Seed-Migrationen aus (inkl. Multi-Industry, Telco, Demo-Szenarien).

3. **Langfuse-Datenbank (für Observability)**  
   ```bash
   node scripts/ensure-langfuse-db.js
   ```
   Erstellt die DB `langfuse` auf derselben Postgres-Instanz. Nur einmal nötig.

4. **Frontend starten**  
   ```bash
   npm run dev
   ```
   oder `node scripts/start-dev.js`. Dann im Browser: **http://localhost:6715**  
   **Hinweis:** `start-dev.js` startet automatisch Postgres + Agenten (siehe „Alles neu starten“).

5. **Optional: Vollstack mit Docker**  
   ```bash
   docker compose up -d
   ```
   Startet Postgres, Langfuse, Agents (Port 8000), Simulation-Worker, Beeinflusser, Team-Movement. App separat mit `npm run dev` im Frontend (oder App-Container nutzen).

6. **Testablauf**  
   - Startseite: **Branche** (Energy / Telco) wählen, **Szenario** wählen, **Simulation starten**.  
   - Unter **Simulation**: Karte, Asset-Dashboard (Klick auf Gerät), KI-Aktivität, Agent Reasoning (Langfuse-Link).  
   - Einstellungen: **Migrationen ausführen**, **Langfuse öffnen** (Port 3001).

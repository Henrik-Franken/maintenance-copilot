# Maintenance Copilot – Dokumentation

## Übersicht

Der **Maintenance Copilot** ist ein interaktiver Showcase für **Predictive Maintenance** in mehreren Branchen. Er vergleicht einen regelbasierten Ablauf mit einem **agentenbasierten (KI-)Ansatz** und visualisiert beide in Echtzeit.

**Technologie:** Frontend Next.js 16, React 19, TypeScript, Tailwind. Backend: Next.js API Routes, PostgreSQL. Agenten: LangGraph (Python). Observability: Langfuse.

---

## Zugriff / URLs

| Was              | URL / Port | Hinweis |
|------------------|------------|--------|
| **App (Frontend)** | **http://localhost:6715** | Hauptzugang zur Anwendung |
| **Einstellungen**  | http://localhost:6715/settings | DB-Status, Migrationen, Demo-Daten, Langfuse-Link |
| **Langfuse**       | http://localhost:3002 | Observability für Agenten-Traces (optional) |
| **Agenten-API**    | http://localhost:8000 | Python-Service (LangGraph); Root leitet auf /docs |

- **Keine Geräte auf der Karte?** Unter **Einstellungen** zuerst **Migrationen ausführen**, ggf. **Demo-Daten einfügen**.
- **Agenten nicht erreichbar?** Docker starten: `docker compose up -d agents` (oder `node scripts/start-dev.js`).

---

## Produktion mit Docker

**Auf einer anderen Maschine mit minimalem Aufwand starten:** Siehe **[DEPLOY.md](DEPLOY.md)**.

Kurzfassung: Repository klonen → `.env` aus `.env.example` anlegen und ggf. anpassen → `docker compose up -d --build` → im Browser **http://localhost:6715/settings** öffnen und **Migrationen ausführen**. Optional: Skript `node scripts/setup-production.js` nutzen (siehe DEPLOY.md).

---

## Industrien (Branchen)

Die Anwendung unterstützt **Multi-Industry**: Pro Run wird eine Branche gewählt. Szenarien, Geräte und **Wartungsteams** sind der Branche zugeordnet.

### Energy (Energie)

- **Fokus:** Windparks (Onshore/Offshore), optional Solar.
- **Assets:** Windturbinen, Solar (Tabelle `Device`, z. B. „Windturbine Onshore“).
- **Telemetrie:** Leistung, Drehzahl, Vibration, Temperatur, Öldruck, Windgeschwindigkeit.
- **Fehlermodelle:** Getriebedefekt, Überhitzung, Sensor-Drift.
- **Teams (Beispiele):** Wind-Getriebe-Hamburg, Solar-Elektrik-Berlin, Offshore-Helikopter-Nord.
- **Demo-Szenarien:** z. B. „Windpark Nordsee – Getriebedefekt“.

### Telco (Telekommunikation)

- **Fokus:** Mobilfunk-Infrastruktur (Cell Sites, Basisstationen).
- **Assets:** Cell Sites (Typ „Cell Site“), u. a. in Berlin, Hamburg, München (Migrationen 12 + 15).
- **Telemetrie:** VSWR, RSRP, Kabinett-Temperatur, DC-Spannung, Batterie-SOC, PRB-Auslastung.
- **Fehlermodelle:** Connector-Korrosion, HVAC-Kaskade, Stromausfall, Batterie EOL.
- **Teams (Beispiele):** Telco-RRU-Berlin, Telco-VSWR-Hamburg, Telco-Cell-Site-München.
- **Demo-Szenarien:** z. B. „Mobilfunknetz Berlin – Connector-Korrosion“.

Auf der Startseite zuerst **Industrie** wählen, danach erscheinen die passenden Szenarien und (in den erweiterten Einstellungen) die zugehörigen Geräte.

---

## Simulationsparameter (Zeit)

- **Zeit-Geschwindigkeitsmodus:** Schnell (simulierte Zeit z. B. 1 Min pro Tick) / Langsam (z. B. 1 Sek pro Tick).
- **Tick-Intervall (ms):** Echtzeit-Abstand zwischen Ticks (typisch 100–10000 ms).
- **Simulierte Zeit pro Tick:** Wie viel „Spielzeit“ pro Tick vergeht (INTERVAL in der DB).

Diese Parameter steuern, wie schnell Anomalien, Telemetrie und Agenten-Reaktionen erscheinen.

---

## Was kann das Tool?

- **Szenarien & Simulation starten** – Industrie (Energy/Telco), Szenario, Modus (Vergleich vs. nur Agentic AI), optional erweiterte Parameter (Intensität, Tick-Intervall, betroffene Geräte, Fehlerwahrscheinlichkeiten).
- **Laufende Simulation steuern** – Pausieren, Fortsetzen, Beenden.
- **Story-Ansicht** – Links: Karte | Agenten-Netzwerk | Aktivitätslog. Rechts: KI-Agenten-Prozess, Reports & Entscheidungen, Kalender.
- **Dispatch-Karte** – Geräte (Turbinen/Cell Sites) und Wartungsteams; Klick auf Gerät → Asset-Dashboard.
- **Entscheidungsübersicht & Kalender** – Reports, Kalender mit Wochenplan und Team-Status. Bei Terminen aus angenommenen Reports: **Details (Report)** öffnet den Report, angepasst an das Wartungsteam.
- **Einstellungen (/settings)** – Datenbank-Status, Migrationen, Demo-Daten, Langfuse, Sprache.

Weitere technische Details und Projektstruktur: **README.md**.

---

## Alles neu starten (Entwicklung)

```bash
node scripts/start-dev.js
```

Startet Docker (Postgres, Agents, Simulation-Worker, Team-Movement) und das Frontend auf Port 6715. Nur Docker neu starten: `docker compose restart postgres agents`. Nach Agenten-Code-Änderungen: `docker compose build agents && docker compose up -d agents`.

---

## Bekannte Einschränkungen

- Weitere Industrien außer Energy und Telco sind über neues Industry-Setup und Migrationen erweiterbar.
- TTL/Aufräumen alter Runs (z. B. automatisches Löschen sehr alter `scenario_run`-Einträge) ist nicht implementiert.

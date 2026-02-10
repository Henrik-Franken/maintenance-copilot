# Beeinflusser Service

Service zur seed-basierten Fault-Injection in laufende Szenario-Runs.

## Features

- **Seed-basierte Reproduzierbarkeit**: Gleicher Seed = identische Fault-Injection-Zeitpunkte
- **Realistische graduelle Wert-Änderung**: Initialisiert Fault-Modelle mit Startwerten
- **Verschiedene Fault-Typen**: gearbox, overtemp, sensor_drift
- **Wahrscheinlichkeits-basierte Auswahl**: Konfigurierbare Wahrscheinlichkeiten pro Fault-Typ

## Konfiguration

Umgebungsvariablen (`.env`):

```bash
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/maintenance_copilot
BEEINFLUSSER_MIN_INTERVAL_MS=5000
BEEINFLUSSER_MAX_INTERVAL_MS=30000
```

## Installation

```bash
cd services/beeinflusser
npm install
```

## Start

```bash
npm start
```

## Funktionsweise

1. Prüft regelmäßig alle laufenden Runs
2. Entscheidet seed-basiert, ob Fault injiziert wird
3. Wählt seed-basiert Turbine und Fault-Typ
4. Initialisiert Fault-Modell in `turbine_run_state.model_state`
5. Schreibt initiale Messwerte-Änderung in `turbine_measurements`
6. Erstellt `anomaly_event`

Der Simulation Worker entwickelt die Werte dann weiter basierend auf dem Fault-Modell.




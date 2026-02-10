# Simulation Worker Service

Tick-basierter Service zur Generierung von Telemetrie-Daten für laufende Szenario-Runs.

## Features

- **Tick-basierte Telemetrie-Generierung**: Erzeugt kontinuierlich Messwerte für alle Turbinen
- **Seed-basierte Reproduzierbarkeit**: Gleicher Seed = identische Simulation
- **Adaptive Zeit-Geschwindigkeit**: Wechselt automatisch zwischen 'fast' (1 Tick = 1 Minute) und 'slow' (1 Tick = 1 Sekunde)
- **Normal- und Fault-Modelle**: Realistische Messwerte basierend auf Turbinen-Zustand
- **Graduelle Wert-Entwicklung**: Faults entwickeln sich über Zeit, nicht sprunghaft
- **Integrierte Detektion**: Erkennt Anomalien basierend auf Schwellwerten

## Konfiguration

Umgebungsvariablen (`.env`):

```bash
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/maintenance_copilot
SIMULATION_WORKER_TICK_INTERVAL_MS=1000
SIMULATION_WORKER_FAST_MODE_TIME_PER_TICK=1 minute
SIMULATION_WORKER_SLOW_MODE_TIME_PER_TICK=1 second
```

## Installation

```bash
cd services/simulation-worker
npm install
```

## Start

```bash
npm start
```

## Fault-Modelle

- **gearbox**: Vibration steigt graduell, Power fällt graduell
- **overtemp**: Temperatur steigt, bei Schwellwert wird Power gedrosselt
- **sensor_drift**: Messwerte weichen langsam ab




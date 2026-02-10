# Team Movement Service

Kalender-basierter Service zur Verwaltung von Team-Bewegungen entlang Routen.

## Features

- **Kalender-basierte Bewegung**: Teams starten Bewegung nur wenn `Calendar.start <= current_time`
- **Realistische Routen-Berechnung**: Haversine-Formel für Entfernungsberechnung
- **Verschiedene Transportmittel**: Auto (80 km/h), Helikopter (200 km/h), Boot (30 km/h)
- **Automatische Status-Updates**: in_transit → working → idle
- **Position-Interpolation**: Smooth Bewegung entlang Route basierend auf Fortschritt

## Konfiguration

Umgebungsvariablen (`.env`):

```bash
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/maintenance_copilot
TEAM_MOVEMENT_TICK_INTERVAL_MS=1000
```

## Installation

```bash
cd services/team-movement
npm install
```

## Start

```bash
npm start
```

## Funktionsweise

1. Prüft Calendar Einträge mit `start <= current_time`
2. Startet Team-Bewegung wenn noch keine aktive `team_position` existiert
3. Bestimmt Transportmittel basierend auf Entfernung und Standort
4. Aktualisiert `team_position` kontinuierlich entlang Route
5. Setzt Status auf 'working' wenn Team ankommt
6. Setzt Status auf 'idle' wenn Wartung abgeschlossen ist




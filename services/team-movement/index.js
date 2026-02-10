import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

const TICK_INTERVAL_MS = parseInt(process.env.TEAM_MOVEMENT_TICK_INTERVAL_MS || '1000', 10);

// Transportmittel-Geschwindigkeiten (km/h)
const transportSpeeds = {
  car: 80,
  helicopter: 200,
  boat: 30,
};

// Haversine-Formel für Entfernungsberechnung (km)
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Erdradius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Interpoliert Position entlang Route basierend auf Fortschritt
function interpolatePosition(startLat, startLon, endLat, endLon, progress) {
  return {
    lat: startLat + (endLat - startLat) * progress,
    lon: startLon + (endLon - startLon) * progress,
  };
}

// Hauptfunktion: Verarbeite Team-Bewegungen
async function processTeamMovements() {
  try {
    // Nur laufende Runs – beendete werden nicht mehr bewegt
    const runs = await pool.query(`
      SELECT run_id, "current_time", simulated_time_per_tick
      FROM scenario_run
      WHERE status = 'running'
    `);

    for (const run of runs.rows) {
      const currentTime = new Date(run["current_time"]);
      const simulatedTimePerTick = run.simulated_time_per_tick;

      // 1. Kalender-basierte Bewegung: Prüfe Calendar Einträge
      const calendarEntries = await pool.query(`
        SELECT c.id, c.team_id, c.start, c."end", c.maintenance_plan_id,
               mp.id as plan_id, mp.incident_id,
               d.id as device_id, d.latitude, d."Longitude"
        FROM "Calendar" c
        JOIN "Maintenance Plan" mp ON mp.id = c.maintenance_plan_id
        LEFT JOIN "Incident" i ON i.id = mp.incident_id
        LEFT JOIN "Device" d ON d.id = i."Device ID"
        WHERE c.run_id = $1 
        AND c.start <= $2
        AND NOT EXISTS (
          SELECT 1 FROM team_position tp 
          WHERE tp.run_id = $1 AND tp.team_id = c.team_id AND tp.transport_mode != 'none'
        )
      `, [run.run_id, currentTime]);

      for (const calendarEntry of calendarEntries.rows) {
        if (!calendarEntry.device_id || !calendarEntry.latitude || !calendarEntry.Longitude) {
          continue; // Kein Ziel gefunden
        }

        // Hole Team-Position
        const team = await pool.query(`
          SELECT lat, lon FROM "Maintenance Team" WHERE id = $1
        `, [calendarEntry.team_id]);

        if (team.rows.length === 0) continue;

        const teamLat = team.rows[0].lat;
        const teamLon = team.rows[0].lon;
        const deviceLat = parseFloat(calendarEntry.latitude);
        const deviceLon = parseFloat(calendarEntry.Longitude);

        // Bestimme Transportmittel (vereinfacht: basierend auf Entfernung)
        const distance = calculateDistance(teamLat, teamLon, deviceLat, deviceLon);
        let transportMode = 'car';
        if (distance > 100) {
          transportMode = 'helicopter'; // Langstrecke
        } else if (calendarEntry.latitude && calendarEntry.latitude.includes('54.') && parseFloat(calendarEntry.latitude) > 54.0) {
          transportMode = 'boat'; // Offshore
        }

        const speedKmh = transportSpeeds[transportMode] || 80;

        // Berechne geschätzte Ankunft
        const travelTimeHours = distance / speedKmh;
        const estimatedArrival = new Date(currentTime.getTime() + travelTimeHours * 60 * 60 * 1000);

        // Erstelle team_position Eintrag
        await pool.query(`
          INSERT INTO team_position (
            run_id, team_id, maintenance_plan_id,
            current_lat, current_lon,
            route_start_lat, route_start_lon,
            route_end_lat, route_end_lon,
            route_progress, transport_mode, speed_kmh,
            departed_at, estimated_arrival
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
          ON CONFLICT (run_id, team_id)
          DO UPDATE SET
            maintenance_plan_id = $3,
            route_start_lat = $6,
            route_start_lon = $7,
            route_end_lat = $8,
            route_end_lon = $9,
            transport_mode = $11,
            speed_kmh = $12,
            departed_at = $13,
            estimated_arrival = $14
        `, [
          run.run_id,
          calendarEntry.team_id,
          calendarEntry.maintenance_plan_id,
          teamLat,
          teamLon,
          teamLat,
          teamLon,
          deviceLat,
          deviceLon,
          0.0,
          transportMode,
          speedKmh,
          currentTime,
          estimatedArrival,
        ]);

        // Setze Team-Status auf 'in_transit'
        await pool.query(`
          UPDATE "Maintenance Team"
          SET status = 'in_transit', current_assignment_id = $1
          WHERE id = $2
        `, [calendarEntry.maintenance_plan_id, calendarEntry.team_id]);

        // Setze Plan-Status auf 'in_transit'
        await pool.query(`
          UPDATE "Maintenance Plan"
          SET status = 'in_transit'
          WHERE id = $1
        `, [calendarEntry.maintenance_plan_id]);
      }

      // 2. Aktualisiere Positionen von Teams in Bewegung
      const activePositions = await pool.query(`
        SELECT tp.*, sr."current_time", sr.simulated_time_per_tick
        FROM team_position tp
        JOIN scenario_run sr ON sr.run_id = tp.run_id
        WHERE tp.run_id = $1
        AND tp.transport_mode != 'none'
        AND tp.route_progress < 1.0
      `, [run.run_id]);

      for (const position of activePositions.rows) {
        const departedAt = new Date(position.departed_at);
        const currentTime = new Date(position["current_time"]);
        const simulatedTimePerTick = position.simulated_time_per_tick;

        // Berechne verstrichene simulierte Zeit seit Abfahrt
        const elapsedSimulatedMs = currentTime - departedAt;
        const elapsedSimulatedHours = elapsedSimulatedMs / (1000 * 60 * 60);

        // Berechne Entfernung
        const distance = calculateDistance(
          position.route_start_lat,
          position.route_start_lon,
          position.route_end_lat,
          position.route_end_lon
        );

        // Berechne Fortschritt basierend auf Zeit und Geschwindigkeit
        const travelTimeHours = distance / position.speed_kmh;
        const progress = Math.min(elapsedSimulatedHours / travelTimeHours, 1.0);

        // Berechne aktuelle Position
        const currentPos = interpolatePosition(
          position.route_start_lat,
          position.route_start_lon,
          position.route_end_lat,
          position.route_end_lon,
          progress
        );

        // Aktualisiere Position
        await pool.query(`
          UPDATE team_position
          SET current_lat = $1, current_lon = $2, route_progress = $3, updated_at = now()
          WHERE id = $4
        `, [currentPos.lat, currentPos.lon, progress, position.id]);

        // Wenn Team angekommen ist
        if (progress >= 1.0) {
          await pool.query(`
            UPDATE team_position
            SET transport_mode = 'none', route_progress = 1.0
            WHERE id = $1
          `, [position.id]);

          await pool.query(`
            UPDATE "Maintenance Plan"
            SET status = 'working', actual_start = $1
            WHERE id = $2
          `, [currentTime, position.maintenance_plan_id]);

          await pool.query(`
            UPDATE "Maintenance Team"
            SET status = 'working'
            WHERE id = $1
          `, [position.team_id]);
        }
      }

      // 3. Prüfe Wartungsende (Calendar.end <= current_time)
      const completedCalendars = await pool.query(`
        SELECT c.id, c.team_id, c.maintenance_plan_id, mp.incident_id
        FROM "Calendar" c
        JOIN "Maintenance Plan" mp ON mp.id = c.maintenance_plan_id
        WHERE c.run_id = $1
        AND c."end" <= $2
        AND mp.status = 'working'
      `, [run.run_id, currentTime]);

      for (const completed of completedCalendars.rows) {
        await pool.query(`
          UPDATE "Maintenance Plan"
          SET status = 'completed', actual_end = $1
          WHERE id = $2
        `, [currentTime, completed.maintenance_plan_id]);

        await pool.query(`
          UPDATE "Maintenance Team"
          SET status = 'idle', current_assignment_id = NULL
          WHERE id = $1
        `, [completed.team_id]);

        // Setze repair_status auf 'done' falls vorhanden
        if (completed.incident_id) {
          await pool.query(`
            UPDATE turbine_run_state
            SET repair_status = 'done', mode = 'normal', fault_mode = 'none'
            WHERE run_id = $1 AND device_id IN (
              SELECT "Device ID" FROM "Incident" WHERE id = $2
            )
          `, [run.run_id, completed.incident_id]);
        }

        // Deaktiviere team_position
        await pool.query(`
          UPDATE team_position
          SET transport_mode = 'none'
          WHERE run_id = $1 AND team_id = $2
        `, [run.run_id, completed.team_id]);
      }
    }
  } catch (error) {
    console.error('Error processing team movements:', error);
  }
}

// Hauptschleife
console.log('Team Movement Service gestartet');
console.log(`Tick-Intervall: ${TICK_INTERVAL_MS}ms`);

setInterval(processTeamMovements, TICK_INTERVAL_MS);

// Erste Ausführung sofort
processTeamMovements();

// Graceful Shutdown
process.on('SIGTERM', () => {
  console.log('Team Movement Service wird beendet...');
  pool.end();
  process.exit(0);
});


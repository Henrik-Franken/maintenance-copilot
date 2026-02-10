import pg from 'pg';
import seedrandom from 'seedrandom';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

const MIN_INTERVAL_MS = parseInt(process.env.BEEINFLUSSER_MIN_INTERVAL_MS || '5000', 10);
const MAX_INTERVAL_MS = parseInt(process.env.BEEINFLUSSER_MAX_INTERVAL_MS || '30000', 10);
const WARMUP_PERIOD_SECONDS = 30;

/** Lädt verfügbare Fehlermodelle (codes) für die Industrie des Runs aus der DB. */
async function getFaultModelsForRun(runId, industryId) {
  if (industryId == null) return ['gearbox', 'overtemp', 'sensor_drift'];
  const res = await pool.query(`
    SELECT fm.code
    FROM fault_model fm
    JOIN asset_type at ON at.id = fm.asset_type_id
    WHERE at.industry_id = $1
  `, [industryId]);
  if (res.rows.length > 0) return res.rows.map((r) => r.code);
  return ['gearbox', 'overtemp', 'sensor_drift'];
}

function calculateInterval(seed, runId, tick) {
  const rng = seedrandom(seed + '-fault-' + runId + '-interval-' + tick);
  return MIN_INTERVAL_MS + Math.floor(rng() * (MAX_INTERVAL_MS - MIN_INTERVAL_MS));
}

function selectFaultType(faultCodes, faultProbs, rng) {
  if (!faultCodes.length) return 'gearbox';
  const total = faultCodes.reduce((sum, code) => sum + (faultProbs[code] ?? 0.2), 0) || 1;
  let cumulative = 0;
  const rand = rng();
  for (const code of faultCodes) {
    cumulative += (faultProbs[code] ?? 0.2) / total;
    if (rand <= cumulative) return code;
  }
  return faultCodes[0];
}

const faultEventNames = {
  gearbox: 'Gearbox Degradation',
  overtemp: 'Oil Temperature Spike',
  sensor_drift: 'Sensor Drift',
  connector_corrosion: 'Connector Corrosion',
  hvac_cascade: 'HVAC Cascade',
  power_failure_storm: 'Power Failure',
  battery_eol: 'Battery End of Life',
};

async function checkAndInjectFaults() {
  try {
    const runs = await pool.query(`
      SELECT run_id, seed, "current_time", fault_probabilities, affected_turbines, created_at, start_time, industry_id
      FROM scenario_run
      WHERE status = 'running'
    `);

    for (const run of runs.rows) {
      const currentTime = run["current_time"] ? new Date(run["current_time"]) : new Date();
      if (isNaN(currentTime.getTime())) continue;
      const simulationStartTime = run.created_at ? new Date(run.created_at) : new Date();
      const elapsedSeconds = (currentTime - simulationStartTime) / 1000;
      if (elapsedSeconds < WARMUP_PERIOD_SECONDS) continue;

      const faultCodes = await getFaultModelsForRun(run.run_id, run.industry_id);
      const tick = Math.floor((currentTime - new Date(run.start_time || run.created_at)) / 60000);
      const rng = seedrandom(run.seed + '-fault-' + run.run_id + '-' + tick);

      const faultProbs = run.fault_probabilities && typeof run.fault_probabilities === 'object'
        ? run.fault_probabilities
        : { gearbox: 0.3, overtemp: 0.2, sensor_drift: 0.1 };

      const shouldInject = rng() < 0.1;
      if (!shouldInject) continue;

      const faultType = selectFaultType(faultCodes, faultProbs, rng);

      let affectedTurbines = Array.isArray(run.affected_turbines) ? [...run.affected_turbines] : [];
      if (affectedTurbines.length === 0) {
        const allDevices = await pool.query('SELECT id FROM "Device"');
        affectedTurbines = allDevices.rows.map((r) => r.id);
      }
      if (affectedTurbines.length === 0) continue;

      const selectedTurbineId = affectedTurbines[Math.floor(rng() * affectedTurbines.length)];

      const existingFault = await pool.query(`
        SELECT device_id FROM turbine_run_state
        WHERE run_id = $1 AND device_id = $2
        AND mode = 'fault' AND fault_mode != 'none' AND repair_status != 'done'
      `, [run.run_id, selectedTurbineId]);

      if (existingFault.rows.length > 0) continue;

      const lastMeasurement = await pool.query(`
        SELECT power, rpm, vibration, temperature, oil_pressure, wind_speed, measurements
        FROM turbine_measurements
        WHERE run_id = $1 AND device_id = $2
        ORDER BY tick DESC
        LIMIT 1
      `, [run.run_id, selectedTurbineId]);

      const row0 = lastMeasurement.rows[0];
      const initialValues = row0
        ? { ...row0, ...(row0.measurements || {}) }
        : {
            power: 1000.0, rpm: 1500.0, vibration: 5.0, temperature: 60.0,
            oil_pressure: 50.0, wind_speed: 10.0,
          };

      const modelState = {
        fault_start_time: currentTime.toISOString(),
        fault_progress: 0.0,
        initial_values: initialValues,
      };

      await pool.query(`
        INSERT INTO turbine_run_state (run_id, device_id, mode, fault_mode, repair_status, model_state)
        VALUES ($1, $2, 'fault', $3, 'none', $4)
        ON CONFLICT (run_id, device_id)
        DO UPDATE SET
          mode = 'fault',
          fault_mode = $3,
          repair_status = 'none',
          model_state = $4,
          updated_at = now()
      `, [run.run_id, selectedTurbineId, faultType, JSON.stringify(modelState)]);

      const lastTick = await pool.query(`
        SELECT COALESCE(MAX(tick), 0) as last_tick
        FROM turbine_measurements
        WHERE run_id = $1 AND device_id = $2
      `, [run.run_id, selectedTurbineId]);
      const nextTick = (lastTick.rows[0]?.last_tick || 0) + 1;

      const severity = faultType === 'gearbox' || faultType === 'connector_corrosion' ? 'high' :
                      faultType === 'overtemp' || faultType === 'hvac_cascade' ? 'medium' : 'low';
      const eventName = faultEventNames[faultType] || faultType;

      const measurementsJson = row0?.measurements ? JSON.stringify(row0.measurements) : null;
      await pool.query(`
        INSERT INTO turbine_measurements (
          run_id, device_id, tick, timestamp,
          power, rpm, vibration, temperature, oil_pressure, wind_speed, measurements
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      `, [
        run.run_id,
        selectedTurbineId,
        nextTick,
        currentTime,
        initialValues.power ?? 0,
        initialValues.rpm ?? 0,
        initialValues.vibration ?? 0,
        initialValues.temperature ?? 0,
        initialValues.oil_pressure ?? 0,
        initialValues.wind_speed ?? 0,
        measurementsJson,
      ]);

      await pool.query(`
        INSERT INTO anomaly_event (
          run_id, device_id, event_type, severity, detected_at, params, resolved
        )
        VALUES ($1, $2, $3, $4, $5, $6, false)
      `, [
        run.run_id,
        selectedTurbineId,
        eventName,
        severity,
        currentTime,
        JSON.stringify({ fault_mode: faultType, injected: true }),
      ]);

      console.log(`Fault ${faultType} injected for device ${selectedTurbineId} run ${run.run_id}`);
    }
  } catch (error) {
    console.error('Error checking and injecting faults:', error);
  }
}

let intervalTimer = null;

function scheduleNextCheck() {
  const seed = 'beeinflusser-interval';
  const tick = Math.floor(Date.now() / 1000);
  const currentInterval = calculateInterval(seed, 0, tick);
  if (intervalTimer) clearTimeout(intervalTimer);
  intervalTimer = setTimeout(() => {
    checkAndInjectFaults();
    scheduleNextCheck();
  }, currentInterval);
}

console.log('Beeinflusser Service gestartet (Fehlermodelle aus DB)');
console.log(`Intervall: ${MIN_INTERVAL_MS}-${MAX_INTERVAL_MS}ms (seed-basiert)`);

checkAndInjectFaults();
scheduleNextCheck();

process.on('SIGTERM', () => {
  console.log('Beeinflusser Service wird beendet...');
  if (intervalTimer) clearTimeout(intervalTimer);
  pool.end();
  process.exit(0);
});

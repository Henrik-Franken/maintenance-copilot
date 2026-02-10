import pg from 'pg';
import seedrandom from 'seedrandom';
import dotenv from 'dotenv';
import { getPlugin } from './industries/registry.js';

dotenv.config();

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

const TICK_INTERVAL_MS = parseInt(process.env.SIMULATION_WORKER_TICK_INTERVAL_MS || '1000', 10);
const FAST_MODE_TIME_PER_TICK = process.env.SIMULATION_WORKER_FAST_MODE_TIME_PER_TICK || '1 minute';
const SLOW_MODE_TIME_PER_TICK = process.env.SIMULATION_WORKER_SLOW_MODE_TIME_PER_TICK || '1 second';
const WARMUP_PERIOD_SECONDS = 12;

async function getIndustryCodeForRun(runId) {
  const res = await pool.query(
    `SELECT i.code FROM scenario_run sr
     LEFT JOIN industry i ON i.id = sr.industry_id
     WHERE sr.run_id = $1`,
    [runId]
  );
  const code = res.rows[0]?.code || 'energy';
  return code;
}

async function checkTimeSpeedMode(runId) {
  const result = await pool.query(`
    SELECT 
      (SELECT COUNT(*) FROM "case" WHERE run_id = $1 AND status IN ('open', 'analyzing', 'proposed')) > 0
      OR
      (SELECT COUNT(*) FROM anomaly_event WHERE run_id = $1 AND resolved = false) > 0
    AS has_active_cases
  `, [runId]);

  const hasActiveCases = result.rows[0]?.has_active_cases || false;

  if (hasActiveCases) {
    await pool.query(`
      UPDATE scenario_run 
      SET time_speed_mode = 'slow', simulated_time_per_tick = $1::INTERVAL
      WHERE run_id = $2
    `, [SLOW_MODE_TIME_PER_TICK, runId]);
  } else {
    await pool.query(`
      UPDATE scenario_run 
      SET time_speed_mode = 'fast', simulated_time_per_tick = $1::INTERVAL
      WHERE run_id = $2
    `, [FAST_MODE_TIME_PER_TICK, runId]);
  }
}

function parseInterval(intervalStr) {
  if (!intervalStr || typeof intervalStr !== 'string') return 60000;
  if (intervalStr.includes('minute')) {
    const minutes = parseInt(intervalStr.match(/\d+/)?.[0] || '1', 10);
    return minutes * 60 * 1000;
  }
  if (intervalStr.includes('second')) {
    const seconds = parseInt(intervalStr.match(/\d+/)?.[0] || '1', 10);
    return seconds * 1000;
  }
  return 60000;
}

async function processTick() {
  try {
    const runs = await pool.query(`
      SELECT run_id, seed, "current_time", simulated_time_per_tick, 
             affected_turbines, intensity, params, created_at, industry_id
      FROM scenario_run
      WHERE status = 'running'
    `);

    for (const run of runs.rows) {
      await checkTimeSpeedMode(run.run_id);

      const industryCode = await getIndustryCodeForRun(run.run_id);
      const plugin = getPlugin(industryCode);
      const faultModels = plugin.getFaultModels();

      const rng = seedrandom(run.seed + '-' + run.run_id);

      const currentTimeResult = await pool.query(`
        SELECT "current_time", simulated_time_per_tick::text as simulated_time_per_tick_str
        FROM scenario_run
        WHERE run_id = $1
      `, [run.run_id]);

      const currentTime = new Date(currentTimeResult.rows[0]["current_time"]);
      const simulatedTimePerTick = currentTimeResult.rows[0].simulated_time_per_tick_str;

      const turbineStates = await pool.query(`
        SELECT device_id, mode, fault_mode, repair_status, model_state
        FROM turbine_run_state
        WHERE run_id = $1
      `, [run.run_id]);

      const lastTicks = await pool.query(`
        SELECT device_id, MAX(tick) as last_tick
        FROM turbine_measurements
        WHERE run_id = $1
        GROUP BY device_id
      `, [run.run_id]);

      const lastTickMap = new Map();
      lastTicks.rows.forEach(row => lastTickMap.set(row.device_id, row.last_tick || 0));

      for (const state of turbineStates.rows) {
        const deviceId = state.device_id;
        const lastTick = lastTickMap.get(deviceId) || 0;
        const nextTick = Math.max(0, Math.min(Number(lastTick) + 1, Number.MAX_SAFE_INTEGER));

        const lastMeasurement = await pool.query(`
          SELECT power, rpm, vibration, temperature, oil_pressure, wind_speed, measurements
          FROM turbine_measurements
          WHERE run_id = $1 AND device_id = $2
          ORDER BY tick DESC
          LIMIT 1
        `, [run.run_id, deviceId]);

        const row0 = lastMeasurement.rows[0];
        const initialValues = row0
          ? { ...row0, ...(row0.measurements || {}) }
          : {
              power: 1000.0, rpm: 1500.0, vibration: 5.0, temperature: 60.0,
              oil_pressure: 50.0, wind_speed: 10.0,
            };

        let newValues;
        let modelState = state.model_state || {};

        if (state.mode === 'normal' || state.fault_mode === 'none' || state.repair_status === 'done') {
          newValues = plugin.calculateNormal(initialValues, rng);
        } else {
          const faultModel = faultModels[state.fault_mode];
          if (faultModel) {
            const faultStartTime = modelState.fault_start_time
              ? new Date(modelState.fault_start_time)
              : currentTime;
            const elapsedMinutes = (currentTime - faultStartTime) / (1000 * 60);
            const progress = Math.min(elapsedMinutes / 60, 1.0);
            modelState.fault_progress = progress;
            modelState.initial_values = modelState.initial_values || initialValues;
            newValues = faultModel.calculate(nextTick, progress, modelState.initial_values, rng);
          } else {
            newValues = plugin.calculateNormal(initialValues, rng);
          }
        }

        const newTimestamp = new Date(currentTime.getTime() + parseInterval(simulatedTimePerTick));
        const measurementsJson = newValues.measurements
          ? JSON.stringify(newValues.measurements)
          : null;

        await pool.query(`
          INSERT INTO turbine_measurements (
            run_id, device_id, tick, timestamp,
            power, rpm, vibration, temperature, oil_pressure, wind_speed, measurements
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        `, [
          run.run_id,
          deviceId,
          nextTick,
          newTimestamp,
          Number(newValues.power) ?? 0,
          Number(newValues.rpm) ?? 0,
          Number(newValues.vibration) ?? 0,
          Number(newValues.temperature) ?? 0,
          Number(newValues.oil_pressure ?? initialValues.oil_pressure) ?? 0,
          Number(newValues.wind_speed ?? initialValues.wind_speed) ?? 0,
          measurementsJson,
        ]);

        await pool.query(`
          UPDATE turbine_run_state
          SET model_state = $1, updated_at = now()
          WHERE run_id = $2 AND device_id = $3
        `, [JSON.stringify(modelState), run.run_id, deviceId]);

        const simulationStartTime = new Date(run.created_at);
        const elapsedSeconds = (currentTime - simulationStartTime) / 1000;

        if (elapsedSeconds >= WARMUP_PERIOD_SECONDS && plugin.checkAnomaly) {
          const anomaly = plugin.checkAnomaly(newValues);
          if (anomaly) {
            const existingAnomaly = await pool.query(`
              SELECT id FROM anomaly_event
              WHERE run_id = $1 AND device_id = $2 AND resolved = false
              LIMIT 1
            `, [run.run_id, deviceId]);

            if (existingAnomaly.rows.length === 0) {
              await pool.query(`
                INSERT INTO anomaly_event (
                  run_id, device_id, event_type, severity, detected_at, params, resolved
                )
                VALUES ($1, $2, $3, $4, $5, $6, false)
              `, [
                run.run_id,
                deviceId,
                anomaly.event_type,
                anomaly.severity,
                newTimestamp,
                JSON.stringify({ values: newValues }),
              ]);
            }
          }
        }
      }

      const newCurrentTime = new Date(currentTime.getTime() + parseInterval(simulatedTimePerTick));
      await pool.query(`
        UPDATE scenario_run
        SET "current_time" = $1
        WHERE run_id = $2
      `, [newCurrentTime, run.run_id]);
    }
  } catch (error) {
    console.error('Error processing tick:', error);
  }
}

console.log('Simulation Worker gestartet (Plugin-System: energy, telco)');
console.log(`Tick-Intervall: ${TICK_INTERVAL_MS}ms`);

setInterval(processTick, TICK_INTERVAL_MS);
processTick();

process.on('SIGTERM', () => {
  console.log('Simulation Worker wird beendet...');
  pool.end();
  process.exit(0);
});

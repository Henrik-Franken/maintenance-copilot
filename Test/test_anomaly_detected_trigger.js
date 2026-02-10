/**
 * Test für Anomaly Detected Trigger Workflow
 * 
 * Testet ob:
 * 1. Neue Anomalien erkannt werden
 * 2. Decision Contexts korrekt erstellt werden
 * 3. Time Speed Mode auf 'slow' gesetzt wird
 */

const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5433/maintenance_copilot',
});

async function testAnomalyDetection() {
  console.log('🧪 Test: Anomaly Detected Trigger\n');

  try {
    // 1. Erstelle Test-Anomalie
    console.log('1. Erstelle Test-Anomalie...');
    const runResult = await pool.query(`
      SELECT run_id FROM scenario_run WHERE status = 'running' LIMIT 1
    `);
    
    if (runResult.rows.length === 0) {
      console.log('❌ Kein laufender Run gefunden. Bitte starte eine Simulation.');
      return;
    }
    
    const runId = runResult.rows[0].run_id;
    const deviceId = 1; // Test-Device
    
    // Erstelle Test-Anomalie
    const anomalyResult = await pool.query(`
      INSERT INTO anomaly_event (
        run_id, device_id, event_type, severity, detected_at, params, resolved
      )
      VALUES ($1, $2, $3, $4, NOW(), $5, false)
      RETURNING *
    `, [runId, deviceId, 'Test Anomaly', 'medium', JSON.stringify({ test: true })]);
    
    const anomalyId = anomalyResult.rows[0].id;
    console.log(`✅ Anomalie erstellt: ID ${anomalyId}\n`);

    // 2. Prüfe ob Decision Context erstellt wurde (nach Workflow-Ausführung)
    console.log('2. Warte 5 Sekunden auf Workflow-Ausführung...');
    await new Promise(resolve => setTimeout(resolve, 5000));
    
    const contextResult = await pool.query(`
      SELECT * FROM decision_context 
      WHERE run_id = $1 AND device_id = $2
    `, [runId, deviceId]);
    
    if (contextResult.rows.length > 0) {
      console.log('✅ Decision Context gefunden:');
      console.log(`   - Status: ${contextResult.rows[0].decision_status}`);
      console.log(`   - Technical Criticality: ${contextResult.rows[0].technical_criticality}`);
    } else {
      console.log('⚠️  Kein Decision Context gefunden. Workflow wurde möglicherweise nicht ausgeführt.');
    }

    // 3. Prüfe Time Speed Mode
    const runCheck = await pool.query(`
      SELECT time_speed_mode FROM scenario_run WHERE run_id = $1
    `, [runId]);
    
    if (runCheck.rows[0].time_speed_mode === 'slow') {
      console.log('✅ Time Speed Mode wurde auf "slow" gesetzt\n');
    } else {
      console.log(`⚠️  Time Speed Mode ist noch "${runCheck.rows[0].time_speed_mode}"\n`);
    }

    // Cleanup
    await pool.query('DELETE FROM anomaly_event WHERE id = $1', [anomalyId]);
    console.log('🧹 Test-Anomalie gelöscht\n');

    console.log('✅ Test abgeschlossen\n');
  } catch (error) {
    console.error('❌ Test fehlgeschlagen:', error.message);
  } finally {
    await pool.end();
  }
}

// Ausführung
if (require.main === module) {
  testAnomalyDetection();
}

module.exports = { testAnomalyDetection };

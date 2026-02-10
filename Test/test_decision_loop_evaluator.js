/**
 * Test für Decision Loop Evaluator Workflow
 * 
 * Testet ob:
 * 1. Decision Contexts korrekt evaluiert werden
 * 2. Cases erstellt werden wenn nötig
 * 3. Decision Status korrekt aktualisiert wird
 */

const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5433/maintenance_copilot',
});

async function testDecisionLoopEvaluator() {
  console.log('🧪 Test: Decision Loop Evaluator\n');

  try {
    // 1. Erstelle Test Decision Context
    console.log('1. Erstelle Test Decision Context...');
    const runResult = await pool.query(`
      SELECT run_id FROM scenario_run WHERE status = 'running' LIMIT 1
    `);
    
    if (runResult.rows.length === 0) {
      console.log('❌ Kein laufender Run gefunden.');
      return;
    }
    
    const runId = runResult.rows[0].run_id;
    const deviceId = 2;
    
    // Erstelle Anomalie
    const anomalyResult = await pool.query(`
      INSERT INTO anomaly_event (
        run_id, device_id, event_type, severity, detected_at, params, resolved
      )
      VALUES ($1, $2, $3, $4, NOW(), $5, false)
      RETURNING *
    `, [runId, deviceId, 'Test Decision Anomaly', 'high', JSON.stringify({ test: true })]);
    
    const anomalyId = anomalyResult.rows[0].id;
    
    // Erstelle Decision Context
    const contextResult = await pool.query(`
      INSERT INTO decision_context (
        run_id, device_id, anomaly_event_id, decision_status,
        current_state, observed_anomalies, technical_criticality,
        created_at, updated_at
      )
      VALUES ($1, $2, $3, 'observing', $4::JSONB, $5::JSONB, $6, NOW(), NOW())
      RETURNING *
    `, [
      runId,
      deviceId,
      anomalyId,
      JSON.stringify({ mode: 'fault', fault_mode: 'gearbox' }),
      JSON.stringify([{ id: anomalyId, event_type: 'Test', severity: 'high' }]),
      'high'
    ]);
    
    const contextId = contextResult.rows[0].id;
    console.log(`✅ Decision Context erstellt: ID ${contextId}\n`);

    // 2. Prüfe ob Case erstellt wurde (nach Workflow-Ausführung)
    console.log('2. Warte 5 Sekunden auf Workflow-Ausführung...');
    await new Promise(resolve => setTimeout(resolve, 5000));
    
    const caseResult = await pool.query(`
      SELECT * FROM "case" 
      WHERE run_id = $1 AND anomaly_event_id = $2
    `, [runId, anomalyId]);
    
    if (caseResult.rows.length > 0) {
      console.log('✅ Case gefunden:');
      console.log(`   - Status: ${caseResult.rows[0].status}`);
      console.log(`   - Priority: ${caseResult.rows[0].priority}`);
    } else {
      console.log('⚠️  Kein Case gefunden. Workflow wurde möglicherweise nicht ausgeführt.');
    }

    // 3. Prüfe Decision Status Update
    const updatedContext = await pool.query(`
      SELECT decision_status, decision_action FROM decision_context WHERE id = $1
    `, [contextId]);
    
    if (updatedContext.rows.length > 0) {
      const ctx = updatedContext.rows[0];
      console.log(`✅ Decision Context Status: ${ctx.decision_status}`);
      if (ctx.decision_action) {
        console.log(`   - Action: ${ctx.decision_action}`);
      }
    }

    // Cleanup
    await pool.query('DELETE FROM "case" WHERE run_id = $1 AND anomaly_event_id = $2', [runId, anomalyId]);
    await pool.query('DELETE FROM decision_context WHERE id = $1', [contextId]);
    await pool.query('DELETE FROM anomaly_event WHERE id = $1', [anomalyId]);
    console.log('\n🧹 Test-Daten gelöscht\n');

    console.log('✅ Test abgeschlossen\n');
  } catch (error) {
    console.error('❌ Test fehlgeschlagen:', error.message);
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  testDecisionLoopEvaluator();
}

module.exports = { testDecisionLoopEvaluator };

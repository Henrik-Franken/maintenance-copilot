/**
 * Führt alle Workflow-Tests aus
 */

const { testAnomalyDetection } = require('./test_anomaly_detected_trigger');
const { testDecisionLoopEvaluator } = require('./test_decision_loop_evaluator');

async function runAllTests() {
  console.log('🚀 Starte alle Workflow-Tests\n');
  console.log('='.repeat(50) + '\n');

  try {
    await testAnomalyDetection();
    console.log('='.repeat(50) + '\n');
    
    await testDecisionLoopEvaluator();
    console.log('='.repeat(50) + '\n');

    console.log('✅ Alle Tests abgeschlossen\n');
  } catch (error) {
    console.error('❌ Fehler beim Ausführen der Tests:', error);
    process.exit(1);
  }
}

if (require.main === module) {
  runAllTests();
}

module.exports = { runAllTests };

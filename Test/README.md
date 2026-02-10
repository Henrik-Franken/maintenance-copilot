# Workflow Tests

Dieser Ordner enthält Tests für die verschiedenen n8n-Workflows des Maintenance Copilot Systems.

## Test-Struktur

- `test_anomaly_detected_trigger.js` - Test für Anomaly Detection Workflow
- `test_decision_loop_evaluator.js` - Test für Decision Loop Evaluator Workflow
- `test_case_analysis_proposal.js` - Test für Case Analysis & Proposal Workflow
- `test_proposal_approval_handler.js` - Test für Proposal Approval Handler Workflow
- `test_repair_completion_handler.js` - Test für Repair Completion Handler Workflow

## Ausführung

```bash
# Alle Tests ausführen
node Test/run_all_tests.js

# Einzelnen Test ausführen
node Test/test_anomaly_detected_trigger.js
```

## Voraussetzungen

- PostgreSQL Datenbank läuft
- n8n läuft (optional, für Workflow-Tests)
- Node.js installiert

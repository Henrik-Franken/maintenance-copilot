import { NextResponse } from 'next/server';
import { query, isDbConfigured } from '@/lib/db';

export async function POST() {
  if (!isDbConfigured()) {
    return NextResponse.json(
      { error: 'Datenbank nicht konfiguriert' },
      { status: 503 }
    );
  }

  try {
    // Lösche alle Simulationen (CASCADE löscht automatisch alle abhängigen Daten)
    const deleteRunsResult = await query(
      'DELETE FROM scenario_run RETURNING run_id'
    );
    const deletedRuns = deleteRunsResult.rows.length;

    // Lösche verwaiste Daten in abhängigen Tabellen (falls CASCADE nicht funktioniert hat)
    const deleteStateResult = await query('DELETE FROM turbine_run_state');
    const deleteMeasurementsResult = await query('DELETE FROM turbine_measurements');
    const deleteAnomaliesResult = await query('DELETE FROM anomaly_event');
    const deleteContextsResult = await query('DELETE FROM decision_context');
    const deleteCasesResult = await query('DELETE FROM "case"');
    const deleteTeamPositionsResult = await query('DELETE FROM team_position');
    const deleteCalendarResult = await query('DELETE FROM "Calendar" WHERE run_id IS NOT NULL');

    // Prüfe ob alles gelöscht wurde
    const checkResult = await query<{
      runs: string;
      states: string;
      measurements: string;
      anomalies: string;
      contexts: string;
      cases: string;
      team_positions: string;
    }>(`
      SELECT 
        (SELECT COUNT(*) FROM scenario_run) as runs,
        (SELECT COUNT(*) FROM turbine_run_state) as states,
        (SELECT COUNT(*) FROM turbine_measurements) as measurements,
        (SELECT COUNT(*) FROM anomaly_event) as anomalies,
        (SELECT COUNT(*) FROM decision_context) as contexts,
        (SELECT COUNT(*) FROM "case") as cases,
        (SELECT COUNT(*) FROM team_position) as team_positions
    `);

    const counts = checkResult.rows[0];

    return NextResponse.json({
      success: true,
      deleted: {
        runs: deletedRuns,
        states: deleteStateResult.rowCount || 0,
        measurements: deleteMeasurementsResult.rowCount || 0,
        anomalies: deleteAnomaliesResult.rowCount || 0,
        contexts: deleteContextsResult.rowCount || 0,
        cases: deleteCasesResult.rowCount || 0,
        team_positions: deleteTeamPositionsResult.rowCount || 0,
        calendar_entries: deleteCalendarResult.rowCount || 0,
      },
      remaining: {
        runs: parseInt(counts.runs as string, 10),
        states: parseInt(counts.states as string, 10),
        measurements: parseInt(counts.measurements as string, 10),
        anomalies: parseInt(counts.anomalies as string, 10),
        contexts: parseInt(counts.contexts as string, 10),
        cases: parseInt(counts.cases as string, 10),
        team_positions: parseInt(counts.team_positions as string, 10),
      },
    });
  } catch (err) {
    console.error('Fehler beim Löschen der Simulationen:', err);
    return NextResponse.json(
      { 
        error: err instanceof Error ? err.message : 'Unknown error',
        success: false 
      },
      { status: 500 }
    );
  }
}

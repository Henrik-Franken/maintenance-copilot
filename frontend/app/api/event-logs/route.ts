import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const runId = searchParams.get('runId');
  const simulationId = searchParams.get('simulationId');
  const incidentId = searchParams.get('incidentId');
  if (runId) {
    try {
      const { rows } = await query(
        'SELECT * FROM "Event Log" WHERE run_id = $1 ORDER BY timestamp ASC',
        [runId]
      );
      return NextResponse.json(rows);
    } catch (err) {
      console.error('Fehler beim Laden der Event Logs:', err);
      return NextResponse.json(
        { error: err instanceof Error ? err.message : 'Unknown error' },
        { status: 500 }
      );
    }
  }
  if (simulationId) {
    try {
      const { rows } = await query(
        'SELECT * FROM "Event Log" WHERE simulation_id = $1 ORDER BY timestamp ASC',
        [simulationId]
      );
      return NextResponse.json(rows);
    } catch (err) {
      console.error('Fehler beim Laden der Event Logs:', err);
      return NextResponse.json(
        { error: err instanceof Error ? err.message : 'Unknown error' },
        { status: 500 }
      );
    }
  }
  if (incidentId) {
    try {
      const { rows } = await query(
        'SELECT * FROM "Event Log" WHERE incident_id = $1 ORDER BY timestamp ASC',
        [incidentId]
      );
      return NextResponse.json(rows);
    } catch (err) {
      console.error('Fehler beim Laden der Event Logs:', err);
      return NextResponse.json(
        { error: err instanceof Error ? err.message : 'Unknown error' },
        { status: 500 }
      );
    }
  }
  return NextResponse.json(
    { error: 'runId, simulationId or incidentId query parameter required' },
    { status: 400 }
  );
}

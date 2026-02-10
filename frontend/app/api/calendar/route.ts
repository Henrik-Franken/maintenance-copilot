import { NextResponse } from 'next/server';
import { query, isDbConfigured } from '@/lib/db';
import { getCalendarByRun, getCalendarBySimulation } from '@/lib/db/queries';

export async function GET(request: Request) {
  if (!isDbConfigured()) {
    return NextResponse.json(
      { error: 'Datenbank nicht konfiguriert' },
      { status: 503 }
    );
  }
  try {
    const { searchParams } = new URL(request.url);
    const runId = searchParams.get('runId');
    const simulationId = searchParams.get('simulationId');
    const teamId = searchParams.get('teamId');

    if (runId) {
      // Neue run_id-basierte Abfrage
      const calendar = await getCalendarByRun(parseInt(runId, 10), teamId || undefined);
      return NextResponse.json(calendar);
    } else if (simulationId) {
      // Legacy: simulation_id-basierte Abfrage
      const calendar = await getCalendarBySimulation(parseInt(simulationId, 10));
      return NextResponse.json(calendar);
    } else {
      return NextResponse.json(
        { error: 'runId oder simulationId query parameter erforderlich' },
        { status: 400 }
      );
    }
  } catch (err) {
    console.error('Fehler beim Laden des Kalenders:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

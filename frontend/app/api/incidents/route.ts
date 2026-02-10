import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const simulationId = searchParams.get('simulationId');
  if (!simulationId) {
    return NextResponse.json(
      { error: 'simulationId query parameter required' },
      { status: 400 }
    );
  }
  try {
    const { rows } = await query(
      'SELECT * FROM "Incident" WHERE simulation_id = $1 ORDER BY detected_at DESC NULLS LAST, created_at DESC',
      [simulationId]
    );
    return NextResponse.json(rows);
  } catch (err) {
    console.error('Fehler beim Laden der Incidents:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

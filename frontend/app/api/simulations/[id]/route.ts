import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    // DEPRECATED: Diese Route verwendet noch die alte "Simulation" Tabelle
    // Die Tabelle wurde zu "scenario_run" migriert (Migration 05)
    // Für neue Implementierungen: /api/scenario-runs/[id] verwenden
    const { rows } = await query('SELECT * FROM scenario_run WHERE run_id = $1', [
      id,
    ]);
    if (rows.length === 0) {
      return NextResponse.json(null, { status: 404 });
    }
    return NextResponse.json(rows[0]);
  } catch (err) {
    console.error('Fehler beim Laden der Simulation:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

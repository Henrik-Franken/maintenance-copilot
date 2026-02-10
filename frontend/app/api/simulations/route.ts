import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

// DEPRECATED: Diese Route verwendet noch die alte "Simulation" Tabelle
// Die Tabelle wurde zu "scenario_run" migriert (Migration 05)
// Für neue Implementierungen: /api/scenario-runs verwenden
export async function GET() {
  try {
    const { rows } = await query(
      'SELECT * FROM scenario_run ORDER BY created_at DESC'
    );
    return NextResponse.json(rows);
  } catch (err) {
    console.error('Fehler beim Laden der Simulationen:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

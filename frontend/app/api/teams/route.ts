import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const runId = searchParams.get('run_id');
    let rows: unknown[];
    if (runId != null && runId !== '') {
      const runIdNum = Number(runId);
      if (!Number.isFinite(runIdNum)) {
        return NextResponse.json({ error: 'run_id ungültig' }, { status: 400 });
      }
      const result = await query(
        `SELECT mt.* FROM "Maintenance Team" mt
         JOIN scenario_run sr ON sr.industry_id = mt.industry_id
         WHERE sr.run_id = $1
         ORDER BY mt.id`,
        [runIdNum]
      );
      rows = result.rows;
    } else {
      const result = await query(
        'SELECT * FROM "Maintenance Team" ORDER BY id'
      );
      rows = result.rows;
    }
    return NextResponse.json(rows);
  } catch (err) {
    console.error('Fehler beim Laden der Teams:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

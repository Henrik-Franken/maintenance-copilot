import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const { rows } = await query(
      'SELECT * FROM "Scenario" WHERE "Scenario id" = $1',
      [id]
    );
    if (rows.length === 0) {
      return NextResponse.json(null, { status: 404 });
    }
    return NextResponse.json(rows[0]);
  } catch (err) {
    console.error('Fehler beim Laden des Szenarios:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

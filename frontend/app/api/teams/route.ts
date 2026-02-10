import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function GET() {
  try {
    const { rows } = await query(
      'SELECT * FROM "Maintenance Team" ORDER BY id'
    );
    return NextResponse.json(rows);
  } catch (err) {
    console.error('Fehler beim Laden der Teams:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

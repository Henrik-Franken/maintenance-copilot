import { NextResponse } from 'next/server';
import { getIndustries } from '@/lib/db/queries';
import { isDbConfigured } from '@/lib/db';

export async function GET() {
  if (!isDbConfigured()) {
    return NextResponse.json(
      { error: 'Datenbank nicht konfiguriert.' },
      { status: 503 }
    );
  }
  try {
    const rows = await getIndustries();
    return NextResponse.json(rows);
  } catch (err) {
    console.error('Fehler beim Laden der Industries:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

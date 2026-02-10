import { NextResponse } from 'next/server';
import { isDbConfigured } from '@/lib/db';
import { getCases } from '@/lib/db/queries';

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
    const status = searchParams.get('status');

    if (!runId) {
      return NextResponse.json(
        { error: 'runId query parameter erforderlich' },
        { status: 400 }
      );
    }

    const cases = await getCases(parseInt(runId, 10), status || undefined);
    return NextResponse.json(cases);
  } catch (err) {
    console.error('Fehler beim Laden der Cases:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unknown error' },
      { status: 500 }
    );
  }
}




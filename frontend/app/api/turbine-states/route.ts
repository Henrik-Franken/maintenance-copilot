import { NextResponse } from 'next/server';
import { isDbConfigured } from '@/lib/db';
import { getTurbineStates } from '@/lib/db/queries';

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

    if (!runId) {
      return NextResponse.json(
        { error: 'runId query parameter erforderlich' },
        { status: 400 }
      );
    }

    const states = await getTurbineStates(parseInt(runId, 10));
    return NextResponse.json(states);
  } catch (err) {
    console.error('Fehler beim Laden der Turbinen-Zustände:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unknown error' },
      { status: 500 }
    );
  }
}




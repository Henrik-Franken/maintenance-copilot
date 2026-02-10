import { NextResponse } from 'next/server';
import { isDbConfigured } from '@/lib/db';
import { getDecisionContexts } from '@/lib/db/queries';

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
    const deviceId = searchParams.get('deviceId');

    if (!runId) {
      return NextResponse.json(
        { error: 'runId query parameter erforderlich' },
        { status: 400 }
      );
    }

    const contexts = await getDecisionContexts(
      parseInt(runId, 10),
      deviceId ? parseInt(deviceId, 10) : undefined
    );
    return NextResponse.json(contexts);
  } catch (err) {
    console.error('Fehler beim Laden der Decision Contexts:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unknown error' },
      { status: 500 }
    );
  }
}




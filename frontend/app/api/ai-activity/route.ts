import { NextResponse } from 'next/server';
import { isDbConfigured } from '@/lib/db';
import { getAIActivityLog } from '@/lib/db/queries';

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

    const activityLog = await getAIActivityLog(parseInt(runId, 10));
    return NextResponse.json(activityLog);
  } catch (err) {
    console.error('Fehler beim Laden des KI-Aktivitäts-Logs:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unknown error' },
      { status: 500 }
    );
  }
}




import { NextResponse } from 'next/server';
import { isDbConfigured } from '@/lib/db';
import { getAnomalyEvents } from '@/lib/db/queries';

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

    const events = await getAnomalyEvents(
      parseInt(runId, 10),
      deviceId ? parseInt(deviceId, 10) : undefined
    );
    return NextResponse.json(events);
  } catch (err) {
    console.error('Fehler beim Laden der Anomaly Events:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unknown error' },
      { status: 500 }
    );
  }
}




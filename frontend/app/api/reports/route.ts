import { NextResponse } from 'next/server';
import { isDbConfigured } from '@/lib/db';
import { getMaintenanceReportsByRun } from '@/lib/db/queries';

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

    const reports = await getMaintenanceReportsByRun(parseInt(runId, 10), status || undefined);
    return NextResponse.json(reports);
  } catch (err) {
    console.error('Fehler beim Laden der Reports:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

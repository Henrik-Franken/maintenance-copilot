import { NextResponse } from 'next/server';
import { isDbConfigured } from '@/lib/db';
import { getTelemetry } from '@/lib/db/queries';
import { telemetryQuerySchema } from '@/lib/validation/schemas';

export async function GET(request: Request) {
  if (!isDbConfigured()) {
    return NextResponse.json(
      { error: 'Datenbank nicht konfiguriert' },
      { status: 503 }
    );
  }
  try {
    const { searchParams } = new URL(request.url);
    
    // Input-Validierung mit Zod
    const queryParams = {
      runId: searchParams.get('runId') || undefined,
      deviceId: searchParams.get('deviceId') || undefined,
      start: searchParams.get('start') || undefined,
      end: searchParams.get('end') || undefined,
      limit: searchParams.get('limit') || undefined,
    };

    const validationResult = telemetryQuerySchema.safeParse(queryParams);
    if (!validationResult.success) {
      const issues = validationResult.error?.issues || [];
      return NextResponse.json(
        { 
          error: 'Ungültige Query-Parameter',
          details: Array.isArray(issues) ? issues.map(issue => ({
            path: Array.isArray(issue.path) ? issue.path.join('.') : String(issue.path || ''),
            message: issue.message || 'Unbekannter Validierungsfehler',
          })) : [],
        },
        { status: 400 }
      );
    }

    const { runId, deviceId, start, end, limit } = validationResult.data;

    const timeRange = start || end ? { start, end } : undefined;
    const measurements = await getTelemetry(
      runId,
      deviceId,
      timeRange,
      limit
    );

    return NextResponse.json(measurements);
  } catch (err) {
    console.error('Fehler beim Laden der Telemetrie:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unknown error' },
      { status: 500 }
    );
  }
}




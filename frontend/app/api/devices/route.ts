import { NextResponse } from 'next/server';
import { isDbConfigured } from '@/lib/db';
import { getDevices } from '@/lib/db/queries';

export async function GET(request: Request) {
  if (!isDbConfigured()) {
    console.error('DATABASE_URL nicht konfiguriert:', process.env.DATABASE_URL ? 'SET but invalid' : 'NOT SET');
    return NextResponse.json(
      { error: 'Datenbank nicht konfiguriert (DATABASE_URL fehlt). Unter /settings prüfen.' },
      { status: 503 }
    );
  }
  try {
    const { searchParams } = new URL(request.url);
    const industryIdParam = searchParams.get('industry_id');
    const industryCode = searchParams.get('industry_code') ?? undefined;
    const industryId = industryIdParam != null && industryIdParam !== '' ? parseInt(industryIdParam, 10) : undefined;
    const options =
      industryId != null && !Number.isNaN(industryId)
        ? { industry_id: industryId }
        : industryCode
          ? { industry_code: industryCode }
          : undefined;
    const rows = await getDevices(options);
    return NextResponse.json(rows);
  } catch (err) {
    console.error('Fehler beim Laden der Devices:', err);
    const errorMessage = err instanceof Error ? err.message : 'Unknown error';
    console.error('Error details:', {
      message: errorMessage,
      stack: err instanceof Error ? err.stack : undefined,
    });
    return NextResponse.json(
      { 
        error: errorMessage.includes('ECONNREFUSED') || errorMessage.includes('ECONNRESET')
          ? 'Datenbankverbindung fehlgeschlagen. Ist PostgreSQL gestartet? (z. B. docker compose up postgres)'
          : errorMessage,
        details: process.env.NODE_ENV === 'development' ? errorMessage : undefined,
      },
      { status: 500 }
    );
  }
}

import { NextResponse } from 'next/server';
import { query, isDbConfigured } from '@/lib/db';

export async function GET() {
  if (!isDbConfigured()) {
    console.error('DATABASE_URL nicht konfiguriert:', process.env.DATABASE_URL ? 'SET but invalid' : 'NOT SET');
    return NextResponse.json(
      { error: 'Datenbank nicht konfiguriert (DATABASE_URL fehlt). Unter /settings prüfen.' },
      { status: 503 }
    );
  }
  try {
    // Performance: Explizite Spaltenauswahl statt SELECT *
    const { rows } = await query(
      `SELECT 
        "Scenario id", "Scenario Name", "Scenario Description", 
        "Industry", "Machine Type", "Industry ID", industry_id, created_at
      FROM "Scenario" ORDER BY "Scenario Name"`
    );
    return NextResponse.json(rows);
  } catch (err) {
    console.error('Fehler beim Laden der Szenarien:', err);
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

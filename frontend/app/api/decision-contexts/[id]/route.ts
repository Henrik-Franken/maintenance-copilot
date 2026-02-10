import { NextResponse } from 'next/server';
import { isDbConfigured } from '@/lib/db';
import { getDecisionContextById } from '@/lib/db/queries';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isDbConfigured()) {
    return NextResponse.json(
      { error: 'Datenbank nicht konfiguriert' },
      { status: 503 }
    );
  }
  try {
    const { id } = await params;
    const contextId = parseInt(id, 10);
    if (isNaN(contextId)) {
      return NextResponse.json({ error: 'Ungültige id' }, { status: 400 });
    }
    const context = await getDecisionContextById(contextId);
    if (!context) {
      return NextResponse.json({ error: 'Decision Context nicht gefunden' }, { status: 404 });
    }
    return NextResponse.json(context);
  } catch (err) {
    console.error('Fehler beim Laden des Decision Contexts:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unknown error' },
      { status: 500 }
    );
  }
}




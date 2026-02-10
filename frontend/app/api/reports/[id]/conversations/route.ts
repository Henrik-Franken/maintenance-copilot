import { NextResponse } from 'next/server';
import { isDbConfigured } from '@/lib/db';
import { getAgentConversationsByReport } from '@/lib/db/queries';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isDbConfigured()) {
    return NextResponse.json({ error: 'Datenbank nicht konfiguriert' }, { status: 503 });
  }
  try {
    const reportId = parseInt((await params).id, 10);
    if (isNaN(reportId)) {
      return NextResponse.json({ error: 'Ungültige Report-ID' }, { status: 400 });
    }
    const conversations = await getAgentConversationsByReport(reportId);
    return NextResponse.json(conversations);
  } catch (err) {
    console.error('Fehler beim Laden der Konversationen:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

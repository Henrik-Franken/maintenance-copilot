import { NextResponse } from 'next/server';
import { query, isDbConfigured } from '@/lib/db';

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isDbConfigured()) {
    return NextResponse.json(
      { error: 'Datenbank nicht konfiguriert' },
      { status: 503 }
    );
  }

  const { id } = await params;
  const proposalId = parseInt(id, 10);
  if (Number.isNaN(proposalId) || proposalId < 1) {
    return NextResponse.json(
      { error: 'Ungültige proposal id' },
      { status: 400 }
    );
  }

  let body: { approval_status?: string; question?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Ungültiger JSON-Body' },
      { status: 400 }
    );
  }

  const status = body.approval_status;
  if (status === 'approved' || status === 'denied') {
    const { rowCount } = await query(
      'UPDATE "Maintenance Proposal" SET approval_status = $1 WHERE id = $2',
      [status, proposalId]
    );
    if (rowCount === 0) {
      return NextResponse.json(
        { error: 'Proposal nicht gefunden' },
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true, approval_status: status });
  }

  // proposalQA: optional, aktuell nur Platzhalter (kein Backend für QA)
  if (body.question != null) {
    return NextResponse.json({ ok: true, message: 'QA nicht implementiert' });
  }

  return NextResponse.json(
    { error: 'approval_status (approved|denied) oder question erwartet' },
    { status: 400 }
  );
}

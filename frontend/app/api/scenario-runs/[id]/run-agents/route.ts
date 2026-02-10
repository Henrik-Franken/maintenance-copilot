import { NextResponse } from 'next/server';
import { isDbConfigured } from '@/lib/db';
import { getScenarioRunById } from '@/lib/db/queries';

const AGENTS_URL = process.env.AGENTS_URL || 'http://127.0.0.1:8000';
const AGENTS_TIMEOUT_MS = 60000;

/**
 * POST /api/scenario-runs/[id]/run-agents
 * Startet einen weiteren Agenten-Lauf für den Run (z. B. periodisch während der Simulation),
 * damit nach Anomalien ein direkter Report und zuvor ein vorausschauender Report entstehen.
 */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isDbConfigured()) {
    return NextResponse.json({ error: 'Datenbank nicht konfiguriert' }, { status: 503 });
  }
  try {
    const { id } = await params;
    const runId = parseInt(id, 10);
    if (isNaN(runId)) {
      return NextResponse.json({ error: 'Ungültige run_id' }, { status: 400 });
    }
    const run = await getScenarioRunById(runId);
    if (!run) {
      return NextResponse.json({ error: 'Run nicht gefunden' }, { status: 404 });
    }
    if (run.status !== 'running' && run.status !== 'paused') {
      return NextResponse.json(
        { error: 'Agenten-Lauf nur bei laufender oder pausierter Simulation' },
        { status: 400 }
      );
    }
    let language: string = 'de';
    try {
      const body = await _request.json().catch(() => ({}));
      if (body && typeof body.language === 'string' && (body.language === 'en' || body.language === 'de')) {
        language = body.language;
      } else {
        const runWithLang = run as { language?: string };
        if (runWithLang.language === 'en' || runWithLang.language === 'de') language = runWithLang.language;
      }
    } catch {
      const runWithLang = run as { language?: string };
      if (runWithLang.language === 'en' || runWithLang.language === 'de') language = runWithLang.language;
    }
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), AGENTS_TIMEOUT_MS);
    const res = await fetch(`${AGENTS_URL}/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ run_id: runId, language }),
      signal: controller.signal,
    });
    clearTimeout(timeoutId);
    if (!res.ok) {
      const text = await res.text();
      console.error('[run-agents] Agenten /run Fehler:', res.status, text.slice(0, 300));
      return NextResponse.json(
        { error: 'Agenten-Service Fehler', detail: text.slice(0, 200) },
        { status: res.status >= 400 ? res.status : 502 }
      );
    }
    const data = await res.json().catch(() => ({}));
    return NextResponse.json({ ok: true, state: data });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return NextResponse.json(
        { error: 'Agenten-Service Timeout' },
        { status: 504 }
      );
    }
    console.error('Fehler run-agents:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unbekannter Fehler' },
      { status: 500 }
    );
  }
}

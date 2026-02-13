import { NextResponse } from 'next/server';
import { isDbConfigured } from '@/lib/db';
import { getMaintenanceReportById, getCalendarByRun, getMaintenanceTeams } from '@/lib/db/queries';

const AGENTS_URL = process.env.AGENTS_URL || 'http://localhost:8000';
const AGENTS_TIMEOUT_MS = 15000;

export async function POST(
  request: Request,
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
    const report = await getMaintenanceReportById(reportId);
    if (!report) {
      return NextResponse.json({ error: 'Report nicht gefunden' }, { status: 404 });
    }
    const body = await request.json();
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    if (!message) {
      return NextResponse.json({ error: 'message erforderlich' }, { status: 400 });
    }
    const language = body.language === 'en' || body.language === 'de' ? body.language : 'de';
    const [calendarSlots, teams] = report.run_id
      ? await Promise.all([
          getCalendarByRun(report.run_id).then((cal) => (Array.isArray(cal) ? cal.slice(0, 10) : [])),
          getMaintenanceTeams(report.run_id ?? undefined).then((t) => (Array.isArray(t) ? t : [])),
        ])
      : [[], []];
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), AGENTS_TIMEOUT_MS);
    const res = await fetch(`${AGENTS_URL}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        report_id: reportId,
        message,
        run_id: report.run_id,
        language,
        calendar_slots: calendarSlots.map((e) => ({ id: e.id, team_id: e.team_id, start: e.start, end: e.end, title: e.title })),
        teams: teams.map((t) => ({ id: t.id, lat: t.lat, lon: t.lon })),
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) {
      const errText = await res.text();
      let errorMessage = res.statusText;
      try {
        const errJson = JSON.parse(errText) as { detail?: string; error?: string };
        errorMessage = (errJson.detail ?? errJson.error ?? errText) || errorMessage;
      } catch {
        if (errText) errorMessage = errText;
      }
      console.error('Report-Chat Agent response not ok:', res.status, errorMessage);
      return NextResponse.json(
        { error: errorMessage },
        { status: res.status >= 400 ? res.status : 502 }
      );
    }
    const data = await res.json();
    return NextResponse.json(data);
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      console.error('Report-Chat timeout to', AGENTS_URL);
      return NextResponse.json(
        { error: 'Agenten-Service antwortet nicht (Timeout). Ist der Agenten-Service (Port 8000) gestartet?' },
        { status: 504 }
      );
    }
    console.error('Fehler Report-Chat:', err);
    const message = err instanceof Error ? err.message : 'Unbekannter Fehler';
    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}

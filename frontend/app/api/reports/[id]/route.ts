import { NextResponse } from 'next/server';
import { isDbConfigured } from '@/lib/db';
import { getMaintenanceReportById, updateMaintenanceReportStatus, createPlanAndCalendarForReport } from '@/lib/db/queries';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isDbConfigured()) {
    return NextResponse.json({ error: 'Datenbank nicht konfiguriert' }, { status: 503 });
  }
  try {
    const id = parseInt((await params).id, 10);
    if (isNaN(id)) {
      return NextResponse.json({ error: 'Ungültige Report-ID' }, { status: 400 });
    }
    const report = await getMaintenanceReportById(id);
    if (!report) {
      return NextResponse.json(null, { status: 404 });
    }
    return NextResponse.json(report);
  } catch (err) {
    console.error('Fehler beim Laden des Reports:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!isDbConfigured()) {
    return NextResponse.json({ error: 'Datenbank nicht konfiguriert' }, { status: 503 });
  }
  try {
    const id = parseInt((await params).id, 10);
    if (isNaN(id)) {
      return NextResponse.json({ error: 'Ungültige Report-ID' }, { status: 400 });
    }
    const body = await request.json();
    const status = body.status as string | undefined;
    if (!status || !['pending', 'accepted', 'modified', 'resolved'].includes(status)) {
      return NextResponse.json({ error: 'status muss einer von: pending, accepted, modified, resolved sein' }, { status: 400 });
    }
    const report = await updateMaintenanceReportStatus(id, status as 'pending' | 'accepted' | 'modified' | 'resolved');
    if (!report) {
      return NextResponse.json(null, { status: 404 });
    }
    if (status === 'accepted') {
      try {
        const created = await createPlanAndCalendarForReport(report);
        return NextResponse.json({ ...report, plan_id: created?.planId, calendar_id: created?.calendarId });
      } catch (err) {
        console.error('Plan/Kalender für Report anlegen:', err);
      }
    }
    return NextResponse.json(report);
  } catch (err) {
    console.error('Fehler beim Aktualisieren des Reports:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

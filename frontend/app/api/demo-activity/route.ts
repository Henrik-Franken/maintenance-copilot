import { NextResponse } from 'next/server';
import { query, isDbConfigured } from '@/lib/db';

/**
 * POST /api/demo-activity?runId=...
 * Legt Demo-Einträge für Aktivitätslog und KI-Aktivität an, wenn der Run läuft und noch keine Daten da sind.
 * So ist auch ohne Simulation-Worker/Agenten etwas sichtbar.
 */
export async function POST(request: Request) {
  if (!isDbConfigured()) {
    return NextResponse.json({ error: 'Datenbank nicht konfiguriert' }, { status: 503 });
  }
  const runIdParam = new URL(request.url).searchParams.get('runId');
  if (!runIdParam) {
    return NextResponse.json({ error: 'runId erforderlich' }, { status: 400 });
  }
  const runId = parseInt(runIdParam, 10);
  if (!Number.isFinite(runId)) {
    return NextResponse.json({ error: 'Ungültige runId' }, { status: 400 });
  }

  try {
    const runRows = await query(
      'SELECT run_id, status FROM scenario_run WHERE run_id = $1',
      [runId]
    );
    if (runRows.rows.length === 0) {
      return NextResponse.json({ error: 'Run nicht gefunden' }, { status: 404 });
    }
    const row = runRows.rows[0] as { status: string };
    if (row.status !== 'running' && row.status !== 'paused') {
      return NextResponse.json({ ok: true, message: 'Run nicht aktiv, keine Demo-Daten' });
    }

    const eventLogCount = await query(
      'SELECT 1 FROM "Event Log" WHERE run_id = $1 LIMIT 1',
      [runId]
    );
    if (eventLogCount.rows.length === 0) {
      const entries = [
        { type: 'Anomalie erkannt', source: 'rule', phase: 'detect' },
        { type: 'Bewertung: erhöhte Vibration', source: 'agent', phase: 'diagnose' },
        { type: 'Wartungsvorschlag erstellt', source: 'agent', phase: 'plan' },
      ];
      for (const e of entries) {
        // 1. Vollständig (wie Seed): run_id + simulation_id + phase + payload
        try {
          await query(
            `INSERT INTO "Event Log" (run_id, simulation_id, incident_id, timestamp, type, payload, source, phase)
             VALUES ($1, $1, NULL, now(), $2, '{}'::jsonb, $3, $4)`,
            [runId, e.type, e.source, e.phase]
          );
          continue;
        } catch {
          // 2. Nur run_id (wenn simulation_id nullable oder Spalte fehlt)
        }
        try {
          await query(
            `INSERT INTO "Event Log" (run_id, type, source, timestamp)
             VALUES ($1, $2, $3, now())`,
            [runId, e.type, e.source]
          );
        } catch {
          try {
            await query(
              `INSERT INTO "Event Log" (run_id, type, source, timestamp, phase)
               VALUES ($1, $2, $3, now(), $4)`,
              [runId, e.type, e.source, e.phase]
            );
          } catch {
            // Schema abweichend – Eintrag überspringen
          }
        }
      }
    }

    const ctxCount = await query(
      'SELECT 1 FROM decision_context WHERE run_id = $1 LIMIT 1',
      [runId]
    );
    if (ctxCount.rows.length === 0) {
      const devices = await query(
        'SELECT id FROM "Device" ORDER BY id LIMIT 3'
      );
      const agents: { status: string; action: string; reason: string }[] = [
        { status: 'observing', action: 'observe', reason: 'Sensorwerte im Normbereich' },
        { status: 'evaluating', action: 'observe', reason: 'Leichte Vibration – wird überwacht' },
        { status: 'acting', action: 'suggest_dispatch', reason: 'Anomalie erkannt – Wartung vorgeschlagen' },
      ];
      for (let i = 0; i < devices.rows.length; i++) {
        const deviceId = (devices.rows[i] as { id: number }).id;
        const a = agents[i % agents.length];
        await query(
          `INSERT INTO decision_context (run_id, device_id, decision_status, decision_action, decision_reason)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (run_id, device_id) DO NOTHING`,
          [runId, deviceId, a.status, a.action, a.reason]
        );
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Demo-Activity Fehler:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Fehler' },
      { status: 500 }
    );
  }
}

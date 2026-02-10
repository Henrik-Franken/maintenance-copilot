import { NextResponse } from 'next/server';
import { query, isDbConfigured } from '@/lib/db';
import { getScenarioRunById } from '@/lib/db/queries';
import { scenarioRunUpdateSchema } from '@/lib/validation/schemas';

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
    const runId = parseInt(id, 10);
    if (isNaN(runId)) {
      return NextResponse.json({ error: 'Ungültige run_id' }, { status: 400 });
    }
    const run = await getScenarioRunById(runId);
    if (!run) {
      return NextResponse.json({ error: 'Run nicht gefunden' }, { status: 404 });
    }
    return NextResponse.json(run);
  } catch (err) {
    console.error('Fehler beim Laden des Scenario Runs:', err);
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
    return NextResponse.json(
      { error: 'Datenbank nicht konfiguriert' },
      { status: 503 }
    );
  }
  try {
    const { id } = await params;
    const runId = parseInt(id, 10);
    if (isNaN(runId)) {
      return NextResponse.json({ error: 'Ungültige run_id' }, { status: 400 });
    }

    const body = await request.json();
    
    // Input-Validierung mit Zod
    const validationResult = scenarioRunUpdateSchema.safeParse(body);
    if (!validationResult.success) {
      const issues = validationResult.error?.issues || [];
      return NextResponse.json(
        { 
          error: 'Ungültige Eingabedaten',
          details: Array.isArray(issues) ? issues.map(issue => ({
            path: Array.isArray(issue.path) ? issue.path.join('.') : String(issue.path || ''),
            message: issue.message || 'Unbekannter Validierungsfehler',
          })) : [],
        },
        { status: 400 }
      );
    }

    const validatedBody = validationResult.data;
    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (validatedBody.status !== undefined) {
      updates.push(`status = $${paramIndex}`);
      values.push(validatedBody.status);
      paramIndex++;
    }
    if (validatedBody.intensity !== undefined) {
      updates.push(`intensity = $${paramIndex}`);
      values.push(validatedBody.intensity);
      paramIndex++;
    }
    if (validatedBody.simulated_time_per_tick !== undefined) {
      updates.push(`simulated_time_per_tick = $${paramIndex}::INTERVAL`);
      values.push(validatedBody.simulated_time_per_tick);
      paramIndex++;
    }
    if (validatedBody.time_speed_mode !== undefined) {
      updates.push(`time_speed_mode = $${paramIndex}`);
      values.push(validatedBody.time_speed_mode);
      paramIndex++;
    }
    if (validatedBody.current_time !== undefined) {
      updates.push(`"current_time" = $${paramIndex}::TIMESTAMP WITH TIME ZONE`);
      values.push(validatedBody.current_time);
      paramIndex++;
    }

    if (updates.length === 0) {
      return NextResponse.json({ error: 'Keine Updates angegeben' }, { status: 400 });
    }

    values.push(runId);
    const { rows } = await query(
      `UPDATE scenario_run SET ${updates.join(', ')} WHERE run_id = $${paramIndex} RETURNING *`,
      values
    );

    return NextResponse.json(rows[0]);
  } catch (err) {
    console.error('Fehler beim Aktualisieren des Scenario Runs:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

export async function DELETE(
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
    const runId = parseInt(id, 10);
    if (isNaN(runId)) {
      return NextResponse.json({ error: 'Ungültige run_id' }, { status: 400 });
    }

    await query('DELETE FROM scenario_run WHERE run_id = $1', [runId]);
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Fehler beim Löschen des Scenario Runs:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unknown error' },
      { status: 500 }
    );
  }
}




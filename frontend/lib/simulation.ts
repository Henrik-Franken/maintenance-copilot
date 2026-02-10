/**
 * Simulation-Steuerung (Ersatz für ehemalige n8n-Webhooks).
 * Erwartet run_id (nicht simulation_id); Pause/Resume/Restart nutzen die scenario_run API.
 */

const API_BASE = typeof window !== 'undefined' ? '' : 'http://localhost:6715';

async function patchRun(runId: string, body: { status: string }) {
  const url = `${API_BASE}/api/scenario-runs/${encodeURIComponent(runId)}`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || res.statusText);
  }
  return res.json();
}

/** Pausiert den Run (id = run_id). */
export async function pauseSimulation(id: string) {
  return patchRun(id, { status: 'paused' });
}

/** Setzt den Run fort (id = run_id). */
export async function resumeSimulation(id: string) {
  return patchRun(id, { status: 'running' });
}

/** Beendet den Run (id = run_id). */
export async function restartSimulation(id: string) {
  return patchRun(id, { status: 'finished' });
}

/** Stub: Ereignis-Auslösung (kein Backend). */
export async function injectIncident(_params: {
  deviceId: string;
  eventType: string;
  severity: string;
  params?: Record<string, unknown>;
  simulationId: string;
}): Promise<void> {
  throw new Error('Ereignis-Auslösung ist derzeit nicht implementiert.');
}

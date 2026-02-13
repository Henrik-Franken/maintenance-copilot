import type {
  Scenario,
  Simulation,
  ScenarioRun,
  TurbineRunState,
  TurbineMeasurement,
  AnomalyEvent,
  Case,
  DecisionContext,
  TeamPosition,
  Incident,
  MaintenanceProposal,
  MaintenancePlan,
  MaintenanceReport,
  EventLog,
  Device,
  MaintenanceTeam,
  Spares,
  Calendar,
} from '@/lib/types';

const API_BASE = '';
const FETCH_TIMEOUT_MS = 15000;

// #region agent log
const _debugLog = (loc: string, msg: string, d: Record<string, unknown>) => {
  fetch('http://127.0.0.1:7242/ingest/40c58b51-00e7-4136-9732-6c4224469587', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ location: loc, message: msg, data: d, timestamp: Date.now(), hypothesisId: 'E' }) }).catch(() => {});
};
// #endregion
async function request<T>(path: string, params?: Record<string, string>): Promise<T> {
  const url = new URL(
    path,
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:6715'
  );
  if (params) {
    Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  }
  // #region agent log
  if (typeof window !== 'undefined' && (path.includes('/api/cases') || path.includes('/api/decision-contexts') || path.includes('/api/reports'))) {
    _debugLog('client.ts:request', 'activity API URL', { path, hasRunId: !!params?.runId, runIdVal: params?.runId, url: url.toString() });
  }
  // #endregion
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(url.toString(), { signal: controller.signal });
  } catch (e) {
    clearTimeout(timeoutId);
    if ((e as Error).name === 'AbortError') {
      throw new Error('Anfrage Zeitüberschreitung. Ist die Datenbank erreichbar? Unter /settings prüfen.');
    }
    throw e;
  }
  clearTimeout(timeoutId);
  if (res.status === 404) return null as T;
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || res.statusText);
  }
  const data = await res.json();
  // Sicherstellen, dass Arrays nie null/undefined sind
  if (Array.isArray(data)) {
    return data as T;
  }
  return data;
}

export type HealthStatus = { ok: boolean; db: boolean; agents: boolean; message?: string };

export async function getHealth(): Promise<HealthStatus> {
  const result = await request<HealthStatus>(`${API_BASE}/api/health`);
  return result ?? { ok: false, db: false, agents: false };
}

export async function getScenarios(): Promise<Scenario[]> {
  const result = await request<Scenario[]>(`${API_BASE}/api/scenarios`);
  return Array.isArray(result) ? result : [];
}

export async function getScenarioById(id: number): Promise<Scenario | null> {
  return request<Scenario | null>(`${API_BASE}/api/scenarios/${id}`);
}

export async function getSimulationById(id: number): Promise<Simulation | null> {
  return request<Simulation | null>(`${API_BASE}/api/simulations/${id}`);
}

export async function getSimulations(): Promise<Simulation[]> {
  return request<Simulation[]>(`${API_BASE}/api/simulations`);
}

export async function getIncidentsBySimulation(simulationId: number): Promise<Incident[]> {
  return request<Incident[]>(`${API_BASE}/api/incidents`, { simulationId: String(simulationId) });
}

export async function getIncidentById(id: number): Promise<Incident | null> {
  return request<Incident | null>(`${API_BASE}/api/incidents/${id}`);
}

export async function getProposalsByIncident(incidentId: number): Promise<MaintenanceProposal[]> {
  return request<MaintenanceProposal[]>(`${API_BASE}/api/proposals`, { incidentId: String(incidentId) });
}

export async function getProposalsBySimulation(simulationId: number): Promise<MaintenanceProposal[]> {
  return request<MaintenanceProposal[]>(`${API_BASE}/api/proposals`, { simulationId: String(simulationId) });
}

export async function getPlansBySimulation(simulationId: number): Promise<MaintenancePlan[]> {
  return request<MaintenancePlan[]>(`${API_BASE}/api/plans`, { simulationId: String(simulationId) });
}

export async function getEventLogsBySimulation(simulationId: number): Promise<EventLog[]> {
  return request<EventLog[]>(`${API_BASE}/api/event-logs`, { simulationId: String(simulationId) });
}

export async function getEventLogsByIncident(incidentId: number): Promise<EventLog[]> {
  return request<EventLog[]>(`${API_BASE}/api/event-logs`, { incidentId: String(incidentId) });
}

export async function getDevices(industryCode?: string | null): Promise<Device[]> {
  const params: Record<string, string> =
    industryCode != null && industryCode !== '' ? { industry_code: industryCode } : {};
  const result = await request<Device[]>(
    `${API_BASE}/api/devices`,
    Object.keys(params).length > 0 ? params : undefined
  );
  return Array.isArray(result) ? result : [];
}

export async function getDeviceById(deviceId: number, industryCode?: string | null): Promise<Device | null> {
  const devices = await getDevices(industryCode);
  return devices.find(d => d.id === deviceId) || null;
}

export async function getMaintenanceTeams(runId?: number | null): Promise<MaintenanceTeam[]> {
  const url = runId != null && Number.isFinite(runId)
    ? `${API_BASE}/api/teams?run_id=${runId}`
    : `${API_BASE}/api/teams`;
  const result = await request<MaintenanceTeam[]>(url);
  return Array.isArray(result) ? result : [];
}

export async function getCalendarBySimulation(simulationId: number): Promise<Calendar[]> {
  return request<Calendar[]>(`${API_BASE}/api/calendar`, { simulationId: String(simulationId) });
}

export async function getSpares(): Promise<Spares[]> {
  return request<Spares[]>(`${API_BASE}/api/spares`);
}

export async function getSparesByProposal(proposalId: number): Promise<Spares | null> {
  return request<Spares | null>(`${API_BASE}/api/spares`, { proposalId: String(proposalId) });
}

// Neue API-Funktionen für scenario_run System

export async function getScenarioRuns(): Promise<ScenarioRun[]> {
  return request<ScenarioRun[]>(`${API_BASE}/api/scenario-runs`);
}

export async function getIndustries(): Promise<{ id: number; code: string; name: string; description?: string }[]> {
  return request(`${API_BASE}/api/industries`);
}

export async function getScenarioRunById(runId: number): Promise<ScenarioRun | null> {
  return request<ScenarioRun | null>(`${API_BASE}/api/scenario-runs/${runId}`);
}

export async function createScenarioRun(params: {
  scenario_id: number;
  industry_id?: number | null;
  mode?: 'comparison' | 'agentic_only';
  seed?: string;
  intensity?: number;
  tick_interval_ms?: number;
  simulated_time_per_tick?: string;
  time_speed_mode?: 'fast' | 'slow';
  affected_turbines?: number[];
  fault_probabilities?: Record<string, number>;
  params?: Record<string, any>;
  /** Sprache für KI-Agenten (z. B. 'de' | 'en') */
  language?: string;
}): Promise<ScenarioRun> {
  const res = await fetch(`${API_BASE}/api/scenario-runs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (res.status === 409) {
    const data = await res.json().catch(() => ({}));
    throw new Error((data as { error?: string }).error || 'Ein Run läuft bereits. Bitte zuerst die laufende Simulation öffnen oder beenden.');
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const errorMessage = (err as { error?: string }).error || res.statusText;
    const errorDetails = (err as { details?: Array<{ path: string; message: string }> }).details;
    if (errorDetails && Array.isArray(errorDetails) && errorDetails.length > 0) {
      const detailsText = errorDetails.map(d => `${d.path}: ${d.message}`).join(', ');
      throw new Error(`${errorMessage}: ${detailsText}`);
    }
    throw new Error(errorMessage);
  }
  return res.json();
}

export async function updateScenarioRun(
  runId: number,
  updates: Partial<ScenarioRun>
): Promise<ScenarioRun> {
  const res = await fetch(`${API_BASE}/api/scenario-runs/${runId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || res.statusText);
  }
  return res.json();
}

export async function deleteScenarioRun(runId: number): Promise<void> {
  const res = await fetch(`${API_BASE}/api/scenario-runs/${runId}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || res.statusText);
  }
}

/** Startet einen weiteren Agenten-Lauf für den Run (periodisch während der Simulation). language = Oberflächensprache für KI-Ausgaben (de/en). */
export async function triggerRunAgents(runId: number, language?: string): Promise<{ ok: boolean }> {
  const body = language === 'en' || language === 'de' ? { language } : {};
  const res = await fetch(`${API_BASE}/api/scenario-runs/${runId}/run-agents`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: Object.keys(body).length > 0 ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || res.statusText);
  }
  return res.json();
}

export async function pauseScenarioRun(runId: number): Promise<ScenarioRun> {
  return updateScenarioRun(runId, { status: 'paused' });
}

export async function resumeScenarioRun(runId: number): Promise<ScenarioRun> {
  return updateScenarioRun(runId, { status: 'running' });
}

export async function stopScenarioRun(runId: number): Promise<ScenarioRun> {
  return updateScenarioRun(runId, { status: 'finished' });
}

export async function getTurbineStates(runId: number): Promise<TurbineRunState[]> {
  const result = await request<TurbineRunState[]>(`${API_BASE}/api/turbine-states`, { runId: String(runId) });
  return Array.isArray(result) ? result : [];
}

export async function getTelemetry(
  runId: number,
  deviceId?: number,
  timeRange?: { start?: string; end?: string },
  limit?: number
): Promise<TurbineMeasurement[]> {
  const params: Record<string, string> = { runId: String(runId) };
  if (deviceId) params.deviceId = String(deviceId);
  if (timeRange?.start) params.start = timeRange.start;
  if (timeRange?.end) params.end = timeRange.end;
  if (limit) params.limit = String(limit);
  const result = await request<TurbineMeasurement[]>(`${API_BASE}/api/telemetry`, params);
  return Array.isArray(result) ? result : [];
}

export async function getAnomalyEvents(runId: number, deviceId?: number): Promise<AnomalyEvent[]> {
  const params: Record<string, string> = { runId: String(runId) };
  if (deviceId) params.deviceId = String(deviceId);
  const result = await request<AnomalyEvent[]>(`${API_BASE}/api/anomaly-events`, params);
  return Array.isArray(result) ? result : [];
}

export async function getCases(runId: number, status?: string): Promise<Case[]> {
  const params: Record<string, string> = { runId: String(runId) };
  if (status) params.status = status;
  const result = await request<Case[]>(`${API_BASE}/api/cases`, params);
  return Array.isArray(result) ? result : [];
}

export async function getMaintenanceReports(runId: number, status?: string): Promise<MaintenanceReport[]> {
  const params: Record<string, string> = { runId: String(runId) };
  if (status) params.status = status;
  const result = await request<MaintenanceReport[]>(`${API_BASE}/api/reports`, params);
  return Array.isArray(result) ? result : [];
}

export async function getMaintenanceReportById(id: number): Promise<MaintenanceReport | null> {
  return request<MaintenanceReport | null>(`${API_BASE}/api/reports/${id}`);
}

export async function getReportConversations(reportId: number): Promise<import('@/lib/types').AgentConversation[]> {
  const result = await request<import('@/lib/types').AgentConversation[]>(`${API_BASE}/api/reports/${reportId}/conversations`);
  return Array.isArray(result) ? result : [];
}

export async function updateReportStatus(
  reportId: number,
  status: 'pending' | 'accepted' | 'modified' | 'resolved'
): Promise<MaintenanceReport> {
  const base = typeof window !== 'undefined' ? '' : 'http://localhost:6715';
  const res = await fetch(`${base}/api/reports/${reportId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || res.statusText);
  }
  return res.json();
}

export async function sendReportChat(
  reportId: number,
  message: string,
  options?: { language?: string }
): Promise<{ reply: string }> {
  const base = typeof window !== 'undefined' ? '' : 'http://localhost:6715';
  const res = await fetch(`${base}/api/reports/${reportId}/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, language: options?.language }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || res.statusText);
  }
  return res.json();
}

export async function getDecisionContexts(runId: number, deviceId?: number): Promise<DecisionContext[]> {
  const params: Record<string, string> = { runId: String(runId) };
  if (deviceId) params.deviceId = String(deviceId);
  return request<DecisionContext[]>(`${API_BASE}/api/decision-contexts`, params);
}

export async function getDecisionContextById(id: number): Promise<DecisionContext | null> {
  return request<DecisionContext | null>(`${API_BASE}/api/decision-contexts/${id}`);
}

export async function getTeamPositions(runId: number): Promise<TeamPosition[]> {
  const result = await request<TeamPosition[]>(`${API_BASE}/api/team-positions`, { runId: String(runId) });
  return Array.isArray(result) ? result : [];
}

export async function getCalendarByRun(runId: number, teamId?: string): Promise<Calendar[]> {
  const params: Record<string, string> = { runId: String(runId) };
  if (teamId) params.teamId = teamId;
  const result = await request<Calendar[]>(`${API_BASE}/api/calendar`, params);
  return Array.isArray(result) ? result : [];
}

export async function getProposalsByRun(runId: number, approvalStatus?: string): Promise<MaintenanceProposal[]> {
  const params: Record<string, string> = { runId: String(runId) };
  if (approvalStatus) params.approvalStatus = approvalStatus;
  const result = await request<MaintenanceProposal[]>(`${API_BASE}/api/proposals`, params);
  return Array.isArray(result) ? result : [];
}

export async function getAIActivityLog(runId: number): Promise<{
  anomaly_events: AnomalyEvent[];
  cases: Case[];
  proposals: MaintenanceProposal[];
  decision_contexts: DecisionContext[];
}> {
  return request(`${API_BASE}/api/ai-activity`, { runId: String(runId) });
}

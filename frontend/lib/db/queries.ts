import { query } from '@/lib/db';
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
  EventLog,
  Device,
  MaintenanceTeam,
  Spares,
  Calendar,
  Industry,
  AssetType,
  MaintenanceReport,
  AgentConversation,
} from '@/lib/types';

export async function getScenarios(): Promise<Scenario[]> {
  // Performance: Explizite Spaltenauswahl statt SELECT *
  const { rows } = await query<Scenario>(
    `SELECT 
      "Scenario id", "Scenario Name", "Scenario Description", 
      "Industry", "Machine Type", "Industry ID", industry_id, created_at
    FROM "Scenario" ORDER BY "Scenario Name"`
  );
  return rows;
}

export async function getScenarioById(id: number): Promise<Scenario | null> {
  const { rows } = await query<Scenario>(
    'SELECT * FROM "Scenario" WHERE "Scenario id" = $1',
    [id]
  );
  return rows[0] || null;
}

// DEPRECATED: Verwende getScenarioRunById() statt getSimulationById()
// Die "Simulation" Tabelle wurde zu "scenario_run" migriert (Migration 05)
export async function getSimulationById(id: number): Promise<Simulation | null> {
  const { rows } = await query<Simulation>(
    'SELECT * FROM scenario_run WHERE run_id = $1',
    [id]
  );
  return rows[0] || null;
}

// DEPRECATED: Verwende getScenarioRuns() statt getSimulations()
// Die "Simulation" Tabelle wurde zu "scenario_run" migriert (Migration 05)
export async function getSimulations(): Promise<Simulation[]> {
  const { rows } = await query<Simulation>(
    'SELECT * FROM scenario_run ORDER BY created_at DESC'
  );
  return rows;
}

export async function getIncidentsBySimulation(simulationId: number): Promise<Incident[]> {
  const { rows } = await query<Incident>(
    'SELECT * FROM "Incident" WHERE simulation_id = $1 ORDER BY created_at',
    [simulationId]
  );
  return rows;
}

export async function getIncidentById(id: number): Promise<Incident | null> {
  const { rows } = await query<Incident>(
    'SELECT * FROM "Incident" WHERE id = $1',
    [id]
  );
  return rows[0] || null;
}

export async function getProposalsByIncident(incidentId: number): Promise<MaintenanceProposal[]> {
  const { rows } = await query<MaintenanceProposal>(
    'SELECT * FROM "Maintenance Proposal" WHERE "Incident_ID" = $1 ORDER BY created_at',
    [incidentId]
  );
  return rows;
}

export async function getProposalsBySimulation(simulationId: number): Promise<MaintenanceProposal[]> {
  const { rows } = await query<MaintenanceProposal>(
    'SELECT * FROM "Maintenance Proposal" WHERE simulation_id = $1 ORDER BY created_at',
    [simulationId]
  );
  return rows;
}

export async function getPlansBySimulation(simulationId: number): Promise<MaintenancePlan[]> {
  const { rows } = await query<MaintenancePlan>(
    'SELECT * FROM "Maintenance Plan" WHERE simulation_id = $1 ORDER BY created_at',
    [simulationId]
  );
  return rows;
}

export async function getEventLogsBySimulation(simulationId: number): Promise<EventLog[]> {
  const { rows } = await query<EventLog>(
    'SELECT * FROM "Event Log" WHERE simulation_id = $1 ORDER BY timestamp',
    [simulationId]
  );
  return rows;
}

export async function getEventLogsByIncident(incidentId: number): Promise<EventLog[]> {
  const { rows } = await query<EventLog>(
    'SELECT * FROM "Event Log" WHERE incident_id = $1 ORDER BY timestamp',
    [incidentId]
  );
  return rows;
}

export type GetDevicesOptions = { industry_id?: number; industry_code?: string };

export async function getDevices(options?: GetDevicesOptions): Promise<Device[]> {
  const industryId = options?.industry_id;
  const industryCode = options?.industry_code;
  let industryIdResolved: number | null = null;
  if (industryId != null && Number.isFinite(industryId)) {
    industryIdResolved = industryId;
  } else if (industryCode) {
    const { rows: indRows } = await query<{ id: number }>(
      'SELECT id FROM industry WHERE code = $1 LIMIT 1',
      [industryCode]
    );
    industryIdResolved = indRows[0]?.id ?? null;
  }
  const baseCols = `
    id, name, Name, description, Description, "Device Type",
    latitude, Latitude, "Longitude", region, Region,
    country, Country, "Position Description",
    is_mobile, movement_scope, created_at, industry_id
  `;
  if (industryIdResolved != null) {
    const { rows } = await query<Device>(
      `SELECT ${baseCols} FROM "Device" WHERE industry_id = $1 ORDER BY id`,
      [industryIdResolved]
    );
    return rows;
  }
  const { rows } = await query<Device>(
    `SELECT ${baseCols} FROM "Device" ORDER BY id`
  );
  return rows;
}

export async function getMaintenanceTeams(runId?: number | null): Promise<MaintenanceTeam[]> {
  if (runId != null && Number.isFinite(runId)) {
    const { rows } = await query<MaintenanceTeam>(
      `SELECT mt.* FROM "Maintenance Team" mt
       JOIN scenario_run sr ON sr.industry_id = mt.industry_id
       WHERE sr.run_id = $1
       ORDER BY mt.id`,
      [runId]
    );
    return rows;
  }
  const { rows } = await query<MaintenanceTeam>(
    'SELECT * FROM "Maintenance Team" ORDER BY id'
  );
  return rows;
}

export async function getCalendarBySimulation(simulationId: number): Promise<Calendar[]> {
  const { rows } = await query<Calendar>(
    'SELECT * FROM "Calendar" WHERE simulation_id = $1 ORDER BY start',
    [simulationId]
  );
  return rows;
}

export async function getSpares(): Promise<Spares[]> {
  const { rows } = await query<Spares>(
    'SELECT * FROM "Spares" ORDER BY id'
  );
  return rows;
}

export async function getSparesByProposal(proposalId: number): Promise<Spares | null> {
  const { rows: proposalRows } = await query<{ 'Proposed Spare Part': number }>(
    'SELECT "Proposed Spare Part" FROM "Maintenance Proposal" WHERE id = $1',
    [proposalId]
  );
  const sparePartId = proposalRows[0]?.['Proposed Spare Part'];
  if (!sparePartId) return null;
  
  const { rows } = await query<Spares>(
    'SELECT * FROM "Spares" WHERE id = $1',
    [sparePartId]
  );
  return rows[0] || null;
}

// Neue Queries für scenario_run System

export async function getScenarioRuns(): Promise<ScenarioRun[]> {
  // Performance: Explizite Spaltenauswahl statt SELECT *
  const { rows } = await query<ScenarioRun>(
    `SELECT 
      run_id, scenario_id, industry_id, status, mode, seed, start_time, "current_time",
      intensity, tick_interval_ms, simulated_time_per_tick, time_speed_mode,
      affected_turbines, fault_probabilities, params, created_at
    FROM scenario_run ORDER BY created_at DESC`
  );
  return rows;
}

export async function getScenarioRunById(runId: number): Promise<ScenarioRun | null> {
  const { rows } = await query<ScenarioRun>(
    `SELECT 
      run_id, scenario_id, industry_id, status, mode, seed, start_time, "current_time",
      intensity, tick_interval_ms, simulated_time_per_tick, time_speed_mode,
      affected_turbines, fault_probabilities, params, created_at
    FROM scenario_run WHERE run_id = $1`,
    [runId]
  );
  return rows[0] || null;
}

/** Prüft ob bereits ein Run mit status = 'running' existiert (max 1 Run gleichzeitig). */
export async function getRunningRunId(): Promise<number | null> {
  const { rows } = await query<{ run_id: number }>(
    'SELECT run_id FROM scenario_run WHERE status = $1 LIMIT 1',
    ['running']
  );
  return rows[0]?.run_id ?? null;
}

export async function getIndustries(): Promise<Industry[]> {
  const { rows } = await query<Industry>(
    'SELECT id, code, name, description, created_at FROM industry ORDER BY code'
  );
  return rows;
}

export async function getAssetTypesByIndustry(industryId: number): Promise<AssetType[]> {
  const { rows } = await query<AssetType>(
    'SELECT id, industry_id, code, name, description, created_at FROM asset_type WHERE industry_id = $1 ORDER BY code',
    [industryId]
  );
  return rows;
}

export async function getMaintenanceReportsByRun(runId: number, status?: string): Promise<MaintenanceReport[]> {
  let sql = 'SELECT * FROM maintenance_report WHERE run_id = $1';
  const params: (number | string)[] = [runId];
  if (status) {
    sql += ' AND status = $2';
    params.push(status);
  }
  sql += ' ORDER BY created_at DESC';
  const { rows } = await query<MaintenanceReport>(sql, params);
  return rows;
}

export async function getMaintenanceReportById(id: number): Promise<MaintenanceReport | null> {
  const { rows } = await query<MaintenanceReport>(
    'SELECT * FROM maintenance_report WHERE id = $1',
    [id]
  );
  return rows[0] || null;
}

export async function getAgentConversationsByReport(reportId: number): Promise<AgentConversation[]> {
  const { rows } = await query<AgentConversation>(
    'SELECT id, report_id, role, message, created_at FROM agent_conversation WHERE report_id = $1 ORDER BY created_at',
    [reportId]
  );
  return rows;
}

export async function updateMaintenanceReportStatus(
  id: number,
  status: MaintenanceReport['status']
): Promise<MaintenanceReport | null> {
  const { rows } = await query<MaintenanceReport>(
    'UPDATE maintenance_report SET status = $1, updated_at = now() WHERE id = $2 RETURNING *',
    [status, id]
  );
  return rows[0] || null;
}

/**
 * Erstellt einen Wartungsplan und Kalendereintrag für einen angenommenen Report,
 * damit der Termin in der Kalenderübersicht der Wartungsteams erscheint.
 */
export async function createPlanAndCalendarForReport(report: MaintenanceReport): Promise<{ planId: number; calendarId: string } | null> {
  const runId = report.run_id;
  const title = (report.summary || `Wartung Report #${report.id}`).slice(0, 200);
  const teams = await query<{ id: string }>(
    'SELECT mt.id FROM "Maintenance Team" mt JOIN scenario_run sr ON sr.industry_id = mt.industry_id WHERE sr.run_id = $1 LIMIT 1',
    [runId]
  );
  const teamId = teams.rows[0]?.id;
  if (!teamId) return null;

  const start = new Date();
  start.setHours(start.getHours() + 1, 0, 0, 0);
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);

  const planResult = await query<{ id: number }>(
    `INSERT INTO "Maintenance Plan" (run_id, "maintenance_team_id", "scheduled_start", "scheduled_end", "instruction_for_team", status)
     VALUES ($1, $2, $3, $4, $5, 'planned')
     RETURNING id`,
    [runId, teamId, start.toISOString(), end.toISOString(), title]
  );
  const planId = planResult.rows[0]?.id;
  if (planId == null) return null;

  const calendarId = `cal-report-${report.id}-${planId}-${Date.now()}`;
  await query(
    `INSERT INTO "Calendar" (id, team_id, start, "end", title, kind, run_id, maintenance_plan_id)
     VALUES ($1, $2, $3, $4, $5, 'maintenance', $6, $7)
     ON CONFLICT (id) DO NOTHING`,
    [calendarId, teamId, start.toISOString(), end.toISOString(), title, runId, planId]
  );
  return { planId, calendarId };
}

export async function getTurbineStates(runId: number): Promise<TurbineRunState[]> {
  const { rows } = await query<TurbineRunState>(
    'SELECT * FROM turbine_run_state WHERE run_id = $1 ORDER BY device_id',
    [runId]
  );
  return rows;
}

export async function getTurbineStateByDevice(runId: number, deviceId: number): Promise<TurbineRunState | null> {
  const { rows } = await query<TurbineRunState>(
    'SELECT * FROM turbine_run_state WHERE run_id = $1 AND device_id = $2',
    [runId, deviceId]
  );
  return rows[0] || null;
}

export async function getTelemetry(
  runId: number,
  deviceId?: number,
  timeRange?: { start?: string; end?: string },
  limit?: number
): Promise<TurbineMeasurement[]> {
  // Performance: Explizite Spaltenauswahl statt SELECT *
  let sql = `SELECT 
    id, run_id, device_id, tick, timestamp, 
    power, rpm, vibration, temperature, 
    oil_pressure, bearing_temp, wind_speed, measurements
    FROM turbine_measurements WHERE run_id = $1`;
  const params: any[] = [runId];
  let paramIndex = 2;
  
  if (deviceId) {
    sql += ` AND device_id = $${paramIndex}`;
    params.push(deviceId);
    paramIndex++;
  }

  if (timeRange?.start) {
    sql += ` AND timestamp >= $${paramIndex}`;
    params.push(timeRange.start);
    paramIndex++;
  }

  if (timeRange?.end) {
    sql += ` AND timestamp <= $${paramIndex}`;
    params.push(timeRange.end);
    paramIndex++;
  }

  sql += ' ORDER BY timestamp DESC';

  if (limit) {
    sql += ` LIMIT $${paramIndex}`;
    params.push(limit);
  }

  const { rows } = await query<TurbineMeasurement>(sql, params);
  return rows;
}

export async function getAnomalyEvents(runId: number, deviceId?: number): Promise<AnomalyEvent[]> {
  let sql = 'SELECT * FROM anomaly_event WHERE run_id = $1';
  const params: any[] = [runId];

  if (deviceId) {
    sql += ' AND device_id = $2';
    params.push(deviceId);
  }

  sql += ' ORDER BY detected_at DESC';

  const { rows } = await query<AnomalyEvent>(sql, params);
  return rows;
}

export async function getCases(runId: number, status?: string): Promise<Case[]> {
  let sql = 'SELECT * FROM "case" WHERE run_id = $1';
  const params: any[] = [runId];

  if (status) {
    sql += ' AND status = $2';
    params.push(status);
  }

  sql += ' ORDER BY created_at DESC';

  const { rows } = await query<Case>(sql, params);
  return rows;
}

export async function getCaseById(id: number): Promise<Case | null> {
  const { rows } = await query<Case>(
    'SELECT * FROM "case" WHERE id = $1',
    [id]
  );
  return rows[0] || null;
}

export async function getDecisionContexts(runId: number, deviceId?: number): Promise<DecisionContext[]> {
  let sql = 'SELECT * FROM decision_context WHERE run_id = $1';
  const params: any[] = [runId];

  if (deviceId) {
    sql += ' AND device_id = $2';
    params.push(deviceId);
  }

  sql += ' ORDER BY updated_at DESC';

  const { rows } = await query<DecisionContext>(sql, params);
  return rows;
}

export async function getDecisionContextById(id: number): Promise<DecisionContext | null> {
  const { rows } = await query<DecisionContext>(
    'SELECT * FROM decision_context WHERE id = $1',
    [id]
  );
  return rows[0] || null;
}

export async function getTeamPositions(runId: number): Promise<TeamPosition[]> {
  const { rows } = await query<TeamPosition>(
    'SELECT * FROM team_position WHERE run_id = $1 ORDER BY updated_at DESC',
    [runId]
  );
  return rows;
}

export async function getCalendarByRun(runId: number, teamId?: string): Promise<Calendar[]> {
  let sql = 'SELECT * FROM "Calendar" WHERE (run_id = $1 OR (run_id IS NULL AND simulation_id = $1))';
  const params: any[] = [runId];

  if (teamId) {
    sql += ' AND team_id = $2';
    params.push(teamId);
  }

  sql += ' ORDER BY start';

  const { rows } = await query<Calendar>(sql, params);
  return rows;
}

export async function getProposalsByRun(runId: number, approvalStatus?: string): Promise<MaintenanceProposal[]> {
  let sql = 'SELECT * FROM "Maintenance Proposal" WHERE run_id = $1';
  const params: any[] = [runId];

  if (approvalStatus) {
    sql += ' AND approval_status = $2';
    params.push(approvalStatus);
  }

  sql += ' ORDER BY created_at DESC';

  const { rows } = await query<MaintenanceProposal>(sql, params);
  return rows;
}

export async function getPlansByRun(runId: number): Promise<MaintenancePlan[]> {
  const { rows } = await query<MaintenancePlan>(
    'SELECT * FROM "Maintenance Plan" WHERE run_id = $1 ORDER BY created_at DESC',
    [runId]
  );
  return rows;
}

export async function getAIActivityLog(runId: number): Promise<{
  anomaly_events: AnomalyEvent[];
  cases: Case[];
  proposals: MaintenanceProposal[];
  decision_contexts: DecisionContext[];
}> {
  const [anomaly_events, cases, proposals, decision_contexts] = await Promise.all([
    getAnomalyEvents(runId),
    getCases(runId),
    getProposalsByRun(runId),
    getDecisionContexts(runId),
  ]);

  return {
    anomaly_events,
    cases,
    proposals,
    decision_contexts,
  };
}

// TypeScript Types für Frontend (PostgreSQL Schema)

// Multi-Industry: Branche und Asset-Typen
export interface Industry {
  id: number;
  code: string;
  name: string;
  description?: string;
  created_at: string;
}

export interface AssetType {
  id: number;
  industry_id: number;
  code: string;
  name: string;
  description?: string;
  created_at: string;
}

export interface TelemetryParameter {
  id: number;
  asset_type_id: number;
  code: string;
  unit?: string;
  normal_min?: number;
  normal_max?: number;
  warning_min?: number;
  warning_max?: number;
  critical_min?: number;
  critical_max?: number;
  created_at: string;
}

export interface FaultModel {
  id: number;
  asset_type_id: number;
  code: string;
  name: string;
  description?: string;
  parameters?: Record<string, unknown>;
  created_at: string;
}

export interface MaintenanceReport {
  id: number;
  run_id: number;
  device_id?: number;
  asset_id?: number;
  status: 'pending' | 'accepted' | 'modified' | 'resolved';
  severity?: 'low' | 'medium' | 'high' | 'critical';
  confidence?: number;
  content?: Record<string, unknown>;
  summary?: string;
  recommended_parts?: unknown[];
  created_at: string;
  updated_at: string;
}

export interface AgentConversation {
  id: number;
  report_id: number;
  role: 'user' | 'agent';
  message: string;
  created_at: string;
}

export interface Scenario {
  "Scenario id": number;
  "Scenario Name": string;
  "Scenario Description": string;
  "Industry": string;
  "Machine Type": string;
  "Industry ID": number;
  industry_id?: number | null;
  default_seed?: string;
  parameters?: Record<string, any>;
  created_at: string;
}

export interface ScenarioRun {
  run_id: number;
  scenario_id: number;
  industry_id?: number | null;
  status: 'running' | 'paused' | 'finished';
  mode: 'comparison' | 'agentic_only';
  seed: string;
  start_time: string;
  current_time: string;
  intensity?: number;
  tick_interval_ms?: number;
  simulated_time_per_tick?: string;
  time_speed_mode?: 'fast' | 'slow';
  affected_turbines?: number[];
  fault_probabilities?: Record<string, number>;
  params?: Record<string, any>;
  created_at: string;
}

export interface TurbineRunState {
  id: number;
  run_id: number;
  device_id: number;
  mode: 'normal' | 'fault';
  fault_mode: string | null;
  repair_status: 'none' | 'in_progress' | 'done';
  model_state?: Record<string, any>;
  updated_at: string;
}

export interface TurbineMeasurement {
  id: number;
  run_id: number;
  device_id: number;
  tick: number;
  timestamp: string;
  power: number;
  rpm: number;
  vibration: number;
  temperature: number;
  oil_pressure?: number;
  bearing_temp?: number;
  wind_speed?: number;
  measurements?: Record<string, any>;
}

export interface AnomalyEvent {
  id: number;
  run_id: number;
  device_id: number;
  event_type: string;
  severity: 'low' | 'medium' | 'high';
  detected_at: string;
  params?: Record<string, any>;
  resolved: boolean;
}

export interface Case {
  id: number;
  run_id: number;
  anomaly_event_id?: number;
  incident_id?: number;
  status: 'open' | 'analyzing' | 'proposed' | 'approved' | 'in_progress' | 'resolved';
  priority: 'low' | 'medium' | 'high' | 'critical';
  analysis?: string;
  created_at: string;
  updated_at: string;
}

export interface DecisionContext {
  id: number;
  run_id: number;
  device_id: number;
  anomaly_event_id?: number;
  case_id?: number;
  decision_status: 'observing' | 'evaluating' | 'acting' | 'waiting';
  current_state?: Record<string, any>;
  observed_anomalies?: Array<{ id: number; detected_at: string; event_type: string }>;
  trend_summary?: string;
  technical_criticality?: 'low' | 'medium' | 'high' | 'critical';
  time_factor?: { duration: string; trend: 'worse' | 'stable' | 'better'; similar_cases_count: number };
  operational_constraints?: Record<string, any>;
  decision_reason?: string;
  decision_action?: 'observe' | 'prepare_ticket' | 'suggest_dispatch' | 'escalate' | 'none';
  next_review_at?: string;
  review_trigger?: string;
  created_at: string;
  updated_at: string;
}

export interface TeamPosition {
  id: number;
  run_id: number;
  team_id: string;
  maintenance_plan_id?: number;
  current_lat: number;
  current_lon: number;
  route_start_lat?: number;
  route_start_lon?: number;
  route_end_lat?: number;
  route_end_lon?: number;
  route_progress: number;
  transport_mode: 'car' | 'helicopter' | 'boat' | 'none';
  speed_kmh?: number;
  departed_at?: string;
  estimated_arrival?: string;
  updated_at: string;
}

export interface Simulation {
  id: number;
  status: 'running' | 'paused' | 'finished';
  scenario_id: number;
  mode: 'comparison' | 'agentic_only';
  seed?: string;
  start_time: string;
  current_time: string;
  created_at: string;
}

export interface Incident {
  id: number;
  "Device ID": number;
  "Scenario_ID": number;
  simulation_id?: number;
  run_id?: number;
  Description: string;
  is_relevant: boolean;
  relevance_reason?: string;
  event_type?: string;
  severity?: 'low' | 'medium' | 'high';
  params?: Record<string, any>;
  detected_at?: string;
  created_at: string;
}

export interface MaintenanceProposal {
  id: number;
  "Incident_ID": number;
  simulation_id?: number;
  run_id?: number;
  "problem description": string;
  "Proposed Activities": string;
  "Proposed Team": string;
  "Proposed Start": string;
  "Proposed Duration": number;
  "Proposed Spare Part": number;
  Approved: boolean;
  source?: 'rule' | 'agent';
  confidence?: number;
  risk_score?: number;
  spare_parts_class?: 'small' | 'medium' | 'large';
  approval_status?: 'pending' | 'approved' | 'denied';
  approver?: string;
  approval_comment?: string;
  approved_at?: string;
  created_at: string;
}

export interface MaintenancePlan {
  id: number;
  "Maintenance Proposal ID": number;
  simulation_id?: number;
  run_id?: number;
  incident_id?: number;
  "scheduled_start": string;
  "scheduled_end": string;
  "maintenance_team_id": string;
  "instruction_for_team"?: string;
  "spare_part_id"?: number;
  status: 'planned' | 'assigned' | 'in_transit' | 'working' | 'completed';
  route_start_lat?: number;
  route_start_lon?: number;
  route_end_lat?: number;
  route_end_lon?: number;
  eta?: string;
  actual_start?: string;
  actual_end?: string;
  completed_at?: string;
  created_at: string;
}

export interface EventLog {
  id: number;
  simulation_id: number;
  run_id?: number;
  incident_id?: number;
  timestamp: string;
  type: string;
  payload?: Record<string, any>;
  source: 'rule' | 'agent';
  phase?: 'detect' | 'diagnose' | 'decide' | 'plan' | 'execute';
  created_at: string;
}

export interface Device {
  id: number;
  name: string; // In DB: name (kleingeschrieben)
  Name?: string; // Legacy: Name (für Kompatibilität)
  Description?: string;
  description?: string; // In DB: description (kleingeschrieben)
  "Device Type": string;
  Latitude?: string;
  latitude?: string; // In DB: latitude (kleingeschrieben)
  Longitude: string; // In DB: Longitude (großgeschrieben)
  Region?: Record<string, any>;
  region?: Record<string, any>; // In DB: region (kleingeschrieben)
  Country?: string;
  country?: string; // In DB: country (kleingeschrieben)
  "Position Description"?: string;
  is_mobile?: boolean;
  movement_scope?: string;
  created_at: string;
  industry_id?: number | null;
}

export interface MaintenanceTeam {
  id: string;
  lat: number;
  lon: number;
  "Skill 1"?: string;
  "Skill 2"?: string;
  "Skill 3"?: string;
  "Skill 4"?: string;
  "Skill 5"?: string;
  "Mobility 1"?: string;
  "Mobility 2"?: string;
  "Mobility 3"?: string;
  status?: 'idle' | 'assigned' | 'in_transit' | 'working';
  current_assignment_id?: number;
}

export interface Spares {
  id: number;
  "Part Type": string;
  Quantity: number;
  Available: boolean;
  "Available at"?: string;
  "Size type"?: 'small' | 'medium' | 'large';
  status?: 'required' | 'ordered' | 'in_transit' | 'available';
  order_date?: string;
  estimated_arrival?: string;
  created_at: string;
}

export interface Calendar {
  id: string;
  team_id?: string;
  start: string;
  end: string;
  title?: string;
  kind?: string;
  location?: string;
  skills?: string;
  modes?: string;
  simulation_id?: number;
  run_id?: number;
  maintenance_plan_id?: number;
}

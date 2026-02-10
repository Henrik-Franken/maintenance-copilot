-- Simulation und Event Log (referenzieren Scenario, Simulation, Incident)

CREATE TABLE IF NOT EXISTS "Simulation" (
  id BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
  status TEXT CHECK (status IN ('running', 'paused', 'finished')) DEFAULT 'running',
  scenario_id BIGINT REFERENCES "Scenario"("Scenario id"),
  mode TEXT CHECK (mode IN ('comparison', 'agentic_only')) DEFAULT 'comparison',
  seed TEXT,
  start_time TIMESTAMP WITH TIME ZONE DEFAULT now(),
  "current_time" TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_simulation_status ON "Simulation"(status);
CREATE INDEX IF NOT EXISTS idx_simulation_scenario ON "Simulation"(scenario_id);

CREATE TABLE IF NOT EXISTS "Event Log" (
  id BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
  simulation_id BIGINT REFERENCES "Simulation"(id) NOT NULL,
  incident_id BIGINT REFERENCES "Incident"(id),
  timestamp TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
  type TEXT NOT NULL,
  payload JSONB,
  source TEXT CHECK (source IN ('rule', 'agent')) NOT NULL,
  phase TEXT CHECK (phase IN ('detect', 'diagnose', 'decide', 'plan', 'execute'))
);

CREATE INDEX IF NOT EXISTS idx_event_log_simulation ON "Event Log"(simulation_id);
CREATE INDEX IF NOT EXISTS idx_event_log_incident ON "Event Log"(incident_id);
CREATE INDEX IF NOT EXISTS idx_event_log_timestamp ON "Event Log"(timestamp);
CREATE INDEX IF NOT EXISTS idx_event_log_source ON "Event Log"(source);

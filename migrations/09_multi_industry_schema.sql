-- Multi-Industry Schema: Branchen, Asset-Typen, Telemetrie-Parameter, Fehlermodelle, Reports, Chat
-- Erweitert das bestehende Schema um branchenunabhängige Definitionen.
-- Device/turbine_measurements/turbine_run_state bleiben vorerst unverändert (Migration in 10).

-- 1. Industry (Branchendefinition)
CREATE TABLE IF NOT EXISTS industry (
  id BIGSERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL
);

-- 2. Asset-Type (Gerätetyp pro Branche)
CREATE TABLE IF NOT EXISTS asset_type (
  id BIGSERIAL PRIMARY KEY,
  industry_id BIGINT NOT NULL REFERENCES industry(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
  UNIQUE(industry_id, code)
);
CREATE INDEX IF NOT EXISTS idx_asset_type_industry ON asset_type(industry_id);

-- 3. Telemetry-Parameter (Messwerte pro Asset-Typ inkl. Schwellwerte)
CREATE TABLE IF NOT EXISTS telemetry_parameter (
  id BIGSERIAL PRIMARY KEY,
  asset_type_id BIGINT NOT NULL REFERENCES asset_type(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  unit TEXT,
  normal_min NUMERIC,
  normal_max NUMERIC,
  warning_min NUMERIC,
  warning_max NUMERIC,
  critical_min NUMERIC,
  critical_max NUMERIC,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
  UNIQUE(asset_type_id, code)
);
CREATE INDEX IF NOT EXISTS idx_telemetry_parameter_asset_type ON telemetry_parameter(asset_type_id);

-- 4. Fault-Model (Fehlermodell pro Asset-Typ)
CREATE TABLE IF NOT EXISTS fault_model (
  id BIGSERIAL PRIMARY KEY,
  asset_type_id BIGINT NOT NULL REFERENCES asset_type(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  parameters JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
  UNIQUE(asset_type_id, code)
);
CREATE INDEX IF NOT EXISTS idx_fault_model_asset_type ON fault_model(asset_type_id);

-- 5. Maintenance Report (vom Watchdog-Agent)
CREATE TABLE IF NOT EXISTS maintenance_report (
  id BIGSERIAL PRIMARY KEY,
  run_id BIGINT NOT NULL REFERENCES scenario_run(run_id) ON DELETE CASCADE,
  device_id BIGINT REFERENCES "Device"(id) ON DELETE SET NULL,
  asset_id BIGINT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'modified', 'resolved')),
  severity TEXT CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  confidence NUMERIC CHECK (confidence IS NULL OR (confidence >= 0 AND confidence <= 1)),
  content JSONB,
  summary TEXT,
  recommended_parts JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_maintenance_report_run ON maintenance_report(run_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_report_device ON maintenance_report(device_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_report_status ON maintenance_report(status);

-- 6. Agent Conversation (Chat pro Report)
CREATE TABLE IF NOT EXISTS agent_conversation (
  id BIGSERIAL PRIMARY KEY,
  report_id BIGINT NOT NULL REFERENCES maintenance_report(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'agent')),
  message TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_agent_conversation_report ON agent_conversation(report_id);

-- 7. scenario_run: industry_id hinzufügen (1 Run = 1 Industrie)
ALTER TABLE scenario_run ADD COLUMN IF NOT EXISTS industry_id BIGINT REFERENCES industry(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_scenario_run_industry ON scenario_run(industry_id);

-- 8. Scenario: Verknüpfung mit Industry
ALTER TABLE "Scenario" ADD COLUMN IF NOT EXISTS industry_id BIGINT REFERENCES industry(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_scenario_industry_id ON "Scenario"(industry_id);

-- 9. Maximal 1 Run gleichzeitig (Partial Unique Index)
-- Vorher: ggf. mehrere Runs mit status 'running' auf 'finished' setzen, damit der Index erstellt werden kann
UPDATE scenario_run SET status = 'finished' WHERE status = 'running';
DROP INDEX IF EXISTS idx_single_running_run;
CREATE UNIQUE INDEX idx_single_running_run ON scenario_run ((true)) WHERE status = 'running';

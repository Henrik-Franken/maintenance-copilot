-- Migration 05: scenario_run Overlay Modell
-- Simulation → scenario_run umbenennen und erweitern
-- Neue Tabellen für Run-spezifische Daten

-- 1. Simulation → scenario_run umbenennen (nur wenn scenario_run noch nicht existiert)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'Simulation')
     AND NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'scenario_run') THEN
    ALTER TABLE "Simulation" RENAME TO scenario_run;
  END IF;
END $$;

-- 2. scenario_run erweitern
ALTER TABLE scenario_run
  ADD COLUMN IF NOT EXISTS run_id BIGSERIAL,
  ADD COLUMN IF NOT EXISTS intensity NUMERIC DEFAULT 1.0,
  ADD COLUMN IF NOT EXISTS tick_interval_ms INTEGER DEFAULT 1000,
  ADD COLUMN IF NOT EXISTS simulated_time_per_tick INTERVAL DEFAULT '1 minute',
  ADD COLUMN IF NOT EXISTS time_speed_mode TEXT DEFAULT 'fast',
  ADD COLUMN IF NOT EXISTS affected_turbines BIGINT[],
  ADD COLUMN IF NOT EXISTS fault_probabilities JSONB,
  ADD COLUMN IF NOT EXISTS params JSONB;

-- Setze run_id = id für bestehende Einträge
UPDATE scenario_run SET run_id = id WHERE run_id IS NULL;

-- Mache run_id zur Primary Key (wenn noch nicht vorhanden)
DO $$
DECLARE
  pk_name TEXT;
BEGIN
  -- Prüfe ob bereits Primary Key auf run_id existiert
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints tc
    JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
    WHERE tc.table_schema = 'public' AND tc.table_name = 'scenario_run'
    AND tc.constraint_type = 'PRIMARY KEY'
    AND kcu.column_name = 'run_id'
  ) THEN
    RETURN;
  END IF;

  -- Finde den Namen des bestehenden Primary-Key-Constraints (id oder run_id)
  SELECT tc.constraint_name INTO pk_name
  FROM information_schema.table_constraints tc
  JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
  WHERE tc.table_schema = 'public' AND tc.table_name = 'scenario_run'
  AND tc.constraint_type = 'PRIMARY KEY'
  LIMIT 1;

  IF pk_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE scenario_run DROP CONSTRAINT IF EXISTS %I CASCADE', pk_name);
  END IF;

  ALTER TABLE scenario_run ADD PRIMARY KEY (run_id);
EXCEPTION
  WHEN OTHERS THEN
    -- Falls run_id bereits PK ist (z. B. durch vorherigen Lauf), ignorieren
    IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name
      WHERE tc.table_schema = 'public' AND tc.table_name = 'scenario_run'
      AND tc.constraint_type = 'PRIMARY KEY' AND kcu.column_name = 'run_id') THEN
      RAISE;
    END IF;
END $$;

-- Seed muss NOT NULL sein
ALTER TABLE scenario_run ALTER COLUMN seed SET NOT NULL;
ALTER TABLE scenario_run ALTER COLUMN seed SET DEFAULT gen_random_uuid()::TEXT;

-- Constraints für time_speed_mode
ALTER TABLE scenario_run DROP CONSTRAINT IF EXISTS scenario_run_time_speed_mode_check;
ALTER TABLE scenario_run ADD CONSTRAINT scenario_run_time_speed_mode_check 
  CHECK (time_speed_mode IN ('fast', 'slow'));

-- Indexe
CREATE INDEX IF NOT EXISTS idx_scenario_run_status ON scenario_run(status);
CREATE INDEX IF NOT EXISTS idx_scenario_run_scenario ON scenario_run(scenario_id);
CREATE INDEX IF NOT EXISTS idx_scenario_run_time_speed ON scenario_run(time_speed_mode);

-- 3. Neue Tabellen für Run-spezifische Daten
-- WICHTIG: Tabellen werden zuerst ohne Foreign Keys erstellt, dann werden Foreign Keys hinzugefügt

-- turbine_run_state
CREATE TABLE IF NOT EXISTS turbine_run_state (
  id BIGSERIAL PRIMARY KEY,
  run_id BIGINT NOT NULL,
  device_id BIGINT NOT NULL REFERENCES "Device"(id),
  mode TEXT CHECK (mode IN ('normal', 'fault')) DEFAULT 'normal',
  fault_mode TEXT DEFAULT 'none',
  repair_status TEXT CHECK (repair_status IN ('none', 'in_progress', 'done')) DEFAULT 'none',
  model_state JSONB,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
  UNIQUE(run_id, device_id)
);

CREATE INDEX IF NOT EXISTS idx_turbine_run_state_run ON turbine_run_state(run_id);
CREATE INDEX IF NOT EXISTS idx_turbine_run_state_device ON turbine_run_state(device_id);
CREATE INDEX IF NOT EXISTS idx_turbine_run_state_mode ON turbine_run_state(mode);
CREATE INDEX IF NOT EXISTS idx_turbine_run_state_fault ON turbine_run_state(fault_mode);

-- turbine_measurements
CREATE TABLE IF NOT EXISTS turbine_measurements (
  id BIGSERIAL PRIMARY KEY,
  run_id BIGINT NOT NULL,
  device_id BIGINT NOT NULL REFERENCES "Device"(id),
  tick BIGINT NOT NULL,
  timestamp TIMESTAMP WITH TIME ZONE NOT NULL,
  power NUMERIC,
  rpm NUMERIC,
  vibration NUMERIC,
  temperature NUMERIC,
  oil_pressure NUMERIC,
  bearing_temp NUMERIC,
  wind_speed NUMERIC,
  measurements JSONB,
  UNIQUE(run_id, device_id, tick)
);

CREATE INDEX IF NOT EXISTS idx_turbine_measurements_run_device_tick ON turbine_measurements(run_id, device_id, tick);
CREATE INDEX IF NOT EXISTS idx_turbine_measurements_run_timestamp ON turbine_measurements(run_id, timestamp);
CREATE INDEX IF NOT EXISTS idx_turbine_measurements_device ON turbine_measurements(device_id);

-- anomaly_event
CREATE TABLE IF NOT EXISTS anomaly_event (
  id BIGSERIAL PRIMARY KEY,
  run_id BIGINT NOT NULL,
  device_id BIGINT NOT NULL REFERENCES "Device"(id),
  event_type TEXT NOT NULL,
  severity TEXT CHECK (severity IN ('low', 'medium', 'high')) NOT NULL,
  detected_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
  params JSONB,
  resolved BOOLEAN DEFAULT false
);

CREATE INDEX IF NOT EXISTS idx_anomaly_event_run ON anomaly_event(run_id);
CREATE INDEX IF NOT EXISTS idx_anomaly_event_device ON anomaly_event(device_id);
CREATE INDEX IF NOT EXISTS idx_anomaly_event_detected ON anomaly_event(detected_at);
CREATE INDEX IF NOT EXISTS idx_anomaly_event_resolved ON anomaly_event(resolved);

-- case (reserviertes Wort, daher in Anführungszeichen)
CREATE TABLE IF NOT EXISTS "case" (
  id BIGSERIAL PRIMARY KEY,
  run_id BIGINT NOT NULL,
  anomaly_event_id BIGINT,
  incident_id BIGINT REFERENCES "Incident"(id),
  status TEXT CHECK (status IN ('open', 'analyzing', 'proposed', 'approved', 'in_progress', 'resolved')) DEFAULT 'open',
  priority TEXT CHECK (priority IN ('low', 'medium', 'high', 'critical')) DEFAULT 'medium',
  analysis TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_case_run ON "case"(run_id);
CREATE INDEX IF NOT EXISTS idx_case_status ON "case"(status);
CREATE INDEX IF NOT EXISTS idx_case_anomaly ON "case"(anomaly_event_id);
CREATE INDEX IF NOT EXISTS idx_case_incident ON "case"(incident_id);

-- decision_context
CREATE TABLE IF NOT EXISTS decision_context (
  id BIGSERIAL PRIMARY KEY,
  run_id BIGINT NOT NULL,
  device_id BIGINT NOT NULL REFERENCES "Device"(id),
  anomaly_event_id BIGINT,
  case_id BIGINT,
  decision_status TEXT CHECK (decision_status IN ('observing', 'evaluating', 'acting', 'waiting')) DEFAULT 'observing',
  current_state JSONB,
  observed_anomalies JSONB,
  trend_summary TEXT,
  technical_criticality TEXT CHECK (technical_criticality IN ('low', 'medium', 'high', 'critical')),
  time_factor JSONB,
  operational_constraints JSONB,
  decision_reason TEXT,
  decision_action TEXT CHECK (decision_action IN ('observe', 'prepare_ticket', 'suggest_dispatch', 'escalate', 'none')),
  next_review_at TIMESTAMP WITH TIME ZONE,
  review_trigger TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
  UNIQUE(run_id, device_id)
);

CREATE INDEX IF NOT EXISTS idx_decision_context_run ON decision_context(run_id);
CREATE INDEX IF NOT EXISTS idx_decision_context_device ON decision_context(device_id);
CREATE INDEX IF NOT EXISTS idx_decision_context_status ON decision_context(decision_status);
CREATE INDEX IF NOT EXISTS idx_decision_context_review ON decision_context(next_review_at);

-- team_position
CREATE TABLE IF NOT EXISTS team_position (
  id BIGSERIAL PRIMARY KEY,
  run_id BIGINT NOT NULL,
  team_id TEXT NOT NULL REFERENCES "Maintenance Team"(id),
  maintenance_plan_id BIGINT,
  current_lat DOUBLE PRECISION NOT NULL,
  current_lon DOUBLE PRECISION NOT NULL,
  route_start_lat DOUBLE PRECISION,
  route_start_lon DOUBLE PRECISION,
  route_end_lat DOUBLE PRECISION,
  route_end_lon DOUBLE PRECISION,
  route_progress NUMERIC DEFAULT 0 CHECK (route_progress >= 0 AND route_progress <= 1),
  transport_mode TEXT CHECK (transport_mode IN ('car', 'helicopter', 'boat', 'none')) DEFAULT 'car',
  speed_kmh NUMERIC,
  departed_at TIMESTAMP WITH TIME ZONE,
  estimated_arrival TIMESTAMP WITH TIME ZONE,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
  UNIQUE(run_id, team_id)
);

CREATE INDEX IF NOT EXISTS idx_team_position_run ON team_position(run_id);
CREATE INDEX IF NOT EXISTS idx_team_position_team ON team_position(team_id);
CREATE INDEX IF NOT EXISTS idx_team_position_plan ON team_position(maintenance_plan_id);

-- 3b. Foreign Keys hinzufügen (idempotent: nur wenn noch nicht vorhanden)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_turbine_run_state_run') THEN
    ALTER TABLE turbine_run_state ADD CONSTRAINT fk_turbine_run_state_run FOREIGN KEY (run_id) REFERENCES scenario_run(run_id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_turbine_measurements_run') THEN
    ALTER TABLE turbine_measurements ADD CONSTRAINT fk_turbine_measurements_run FOREIGN KEY (run_id) REFERENCES scenario_run(run_id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_anomaly_event_run') THEN
    ALTER TABLE anomaly_event ADD CONSTRAINT fk_anomaly_event_run FOREIGN KEY (run_id) REFERENCES scenario_run(run_id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_anomaly_event_device') THEN
    ALTER TABLE anomaly_event ADD CONSTRAINT fk_anomaly_event_device FOREIGN KEY (device_id) REFERENCES "Device"(id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_case_run') THEN
    ALTER TABLE "case" ADD CONSTRAINT fk_case_run FOREIGN KEY (run_id) REFERENCES scenario_run(run_id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_case_anomaly') THEN
    ALTER TABLE "case" ADD CONSTRAINT fk_case_anomaly FOREIGN KEY (anomaly_event_id) REFERENCES anomaly_event(id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_case_incident') THEN
    ALTER TABLE "case" ADD CONSTRAINT fk_case_incident FOREIGN KEY (incident_id) REFERENCES "Incident"(id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_decision_context_run') THEN
    ALTER TABLE decision_context ADD CONSTRAINT fk_decision_context_run FOREIGN KEY (run_id) REFERENCES scenario_run(run_id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_decision_context_device') THEN
    ALTER TABLE decision_context ADD CONSTRAINT fk_decision_context_device FOREIGN KEY (device_id) REFERENCES "Device"(id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_decision_context_anomaly') THEN
    ALTER TABLE decision_context ADD CONSTRAINT fk_decision_context_anomaly FOREIGN KEY (anomaly_event_id) REFERENCES anomaly_event(id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_decision_context_case') THEN
    ALTER TABLE decision_context ADD CONSTRAINT fk_decision_context_case FOREIGN KEY (case_id) REFERENCES "case"(id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_team_position_run') THEN
    ALTER TABLE team_position ADD CONSTRAINT fk_team_position_run FOREIGN KEY (run_id) REFERENCES scenario_run(run_id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_team_position_team') THEN
    ALTER TABLE team_position ADD CONSTRAINT fk_team_position_team FOREIGN KEY (team_id) REFERENCES "Maintenance Team"(id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_team_position_plan') THEN
    ALTER TABLE team_position ADD CONSTRAINT fk_team_position_plan FOREIGN KEY (maintenance_plan_id) REFERENCES "Maintenance Plan"(id);
  END IF;
END $$;

-- 4. Bestehende Tabellen erweitern mit run_id

-- Incident: run_id hinzufügen (zusätzlich zu simulation_id für Migration)
ALTER TABLE "Incident"
  ADD COLUMN IF NOT EXISTS run_id BIGINT REFERENCES scenario_run(run_id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_incident_run ON "Incident"(run_id);

-- Maintenance Proposal: run_id hinzufügen
ALTER TABLE "Maintenance Proposal"
  ADD COLUMN IF NOT EXISTS run_id BIGINT REFERENCES scenario_run(run_id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_proposal_run ON "Maintenance Proposal"(run_id);

-- Maintenance Plan: run_id hinzufügen
ALTER TABLE "Maintenance Plan"
  ADD COLUMN IF NOT EXISTS run_id BIGINT REFERENCES scenario_run(run_id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_plan_run ON "Maintenance Plan"(run_id);

-- Event Log: run_id hinzufügen (zusätzlich zu simulation_id für Migration)
ALTER TABLE "Event Log"
  ADD COLUMN IF NOT EXISTS run_id BIGINT REFERENCES scenario_run(run_id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_event_log_run ON "Event Log"(run_id);

-- Calendar: run_id hinzufügen
ALTER TABLE "Calendar"
  ADD COLUMN IF NOT EXISTS run_id BIGINT REFERENCES scenario_run(run_id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_calendar_run ON "Calendar"(run_id);

-- 5. Migriere bestehende Daten (falls vorhanden)
-- Kopiere simulation_id zu run_id für bestehende Einträge (nachdem run_id Spalten hinzugefügt wurden)
-- Diese Updates werden nach dem Hinzufügen der Spalten ausgeführt

-- 6. Foreign Keys aktualisieren (Event Log, etc. die noch auf Simulation verweisen)
DO $$
BEGIN
  -- Event Log: simulation_id → run_id
  IF EXISTS (SELECT 1 FROM information_schema.columns 
             WHERE table_name = 'Event Log' AND column_name = 'simulation_id') THEN
    -- Erstelle temporäre Spalte für Migration
    ALTER TABLE "Event Log" 
      ADD COLUMN IF NOT EXISTS simulation_id_new BIGINT REFERENCES scenario_run(run_id);
    UPDATE "Event Log" SET simulation_id_new = run_id WHERE run_id IS NOT NULL;
    -- Alte Spalte bleibt für Kompatibilität, kann später entfernt werden
  END IF;
END $$;


-- Erweiterungen bestehender Tabellen (SUPABASE_N8N_TODOS)

-- Incident
ALTER TABLE "Incident"
  ADD COLUMN IF NOT EXISTS simulation_id BIGINT REFERENCES "Simulation"(id),
  ADD COLUMN IF NOT EXISTS event_type TEXT,
  ADD COLUMN IF NOT EXISTS severity TEXT,
  ADD COLUMN IF NOT EXISTS params JSONB,
  ADD COLUMN IF NOT EXISTS detected_at TIMESTAMP WITH TIME ZONE DEFAULT now();
ALTER TABLE "Incident" DROP CONSTRAINT IF EXISTS incident_severity_check;
ALTER TABLE "Incident" ADD CONSTRAINT incident_severity_check CHECK (severity IS NULL OR severity IN ('low', 'medium', 'high'));
CREATE INDEX IF NOT EXISTS idx_incident_simulation ON "Incident"(simulation_id);
CREATE INDEX IF NOT EXISTS idx_incident_event_type ON "Incident"(event_type);

-- Maintenance Proposal
ALTER TABLE "Maintenance Proposal"
  ADD COLUMN IF NOT EXISTS simulation_id BIGINT REFERENCES "Simulation"(id),
  ADD COLUMN IF NOT EXISTS source TEXT DEFAULT 'agent',
  ADD COLUMN IF NOT EXISTS confidence NUMERIC,
  ADD COLUMN IF NOT EXISTS risk_score NUMERIC,
  ADD COLUMN IF NOT EXISTS approval_status TEXT DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS spare_parts_class TEXT,
  ADD COLUMN IF NOT EXISTS approver TEXT,
  ADD COLUMN IF NOT EXISTS approval_comment TEXT,
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE "Maintenance Proposal" DROP CONSTRAINT IF EXISTS proposal_source_check;
ALTER TABLE "Maintenance Proposal" ADD CONSTRAINT proposal_source_check CHECK (source IS NULL OR source IN ('rule', 'agent'));
ALTER TABLE "Maintenance Proposal" DROP CONSTRAINT IF EXISTS proposal_approval_status_check;
ALTER TABLE "Maintenance Proposal" ADD CONSTRAINT proposal_approval_status_check CHECK (approval_status IS NULL OR approval_status IN ('pending', 'approved', 'denied'));
ALTER TABLE "Maintenance Proposal" DROP CONSTRAINT IF EXISTS proposal_spare_parts_class_check;
ALTER TABLE "Maintenance Proposal" ADD CONSTRAINT proposal_spare_parts_class_check CHECK (spare_parts_class IS NULL OR spare_parts_class IN ('small', 'medium', 'large'));
ALTER TABLE "Maintenance Proposal" DROP CONSTRAINT IF EXISTS proposal_confidence_check;
ALTER TABLE "Maintenance Proposal" ADD CONSTRAINT proposal_confidence_check CHECK (confidence IS NULL OR (confidence >= 0 AND confidence <= 1));
ALTER TABLE "Maintenance Proposal" DROP CONSTRAINT IF EXISTS proposal_risk_score_check;
ALTER TABLE "Maintenance Proposal" ADD CONSTRAINT proposal_risk_score_check CHECK (risk_score IS NULL OR risk_score >= 0);
CREATE INDEX IF NOT EXISTS idx_proposal_simulation ON "Maintenance Proposal"(simulation_id);
CREATE INDEX IF NOT EXISTS idx_proposal_source ON "Maintenance Proposal"(source);
CREATE INDEX IF NOT EXISTS idx_proposal_approval_status ON "Maintenance Proposal"(approval_status);

-- Maintenance Plan
ALTER TABLE "Maintenance Plan"
  ADD COLUMN IF NOT EXISTS simulation_id BIGINT REFERENCES "Simulation"(id),
  ADD COLUMN IF NOT EXISTS incident_id BIGINT REFERENCES "Incident"(id),
  ADD COLUMN IF NOT EXISTS route_start_lat DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS route_start_lon DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS route_end_lat DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS route_end_lon DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS eta TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS actual_start TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS actual_end TIMESTAMP WITH TIME ZONE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'Maintenance Plan' AND column_name = 'completed_at' AND data_type = 'boolean') THEN
    ALTER TABLE "Maintenance Plan" ALTER COLUMN completed_at DROP DEFAULT;
    ALTER TABLE "Maintenance Plan" ALTER COLUMN completed_at TYPE TIMESTAMP WITH TIME ZONE USING CASE WHEN completed_at = true THEN now() ELSE NULL END;
  END IF;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;
ALTER TABLE "Maintenance Plan" DROP CONSTRAINT IF EXISTS check_status;
ALTER TABLE "Maintenance Plan" ADD CONSTRAINT check_status CHECK (status IN ('planned', 'assigned', 'in_transit', 'working', 'completed'));
CREATE INDEX IF NOT EXISTS idx_plan_simulation ON "Maintenance Plan"(simulation_id);
CREATE INDEX IF NOT EXISTS idx_plan_incident ON "Maintenance Plan"(incident_id);
CREATE INDEX IF NOT EXISTS idx_plan_status ON "Maintenance Plan"(status);

-- Device: Longtitude -> Longitude
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'Device' AND column_name = 'Longtitude') THEN
    ALTER TABLE "Device" RENAME COLUMN "Longtitude" TO "Longitude";
  END IF;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;
CREATE INDEX IF NOT EXISTS idx_device_coords ON "Device"(latitude, "Longitude");

-- Maintenance Team
ALTER TABLE "Maintenance Team"
  ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'idle',
  ADD COLUMN IF NOT EXISTS current_assignment_id BIGINT REFERENCES "Maintenance Plan"(id);
ALTER TABLE "Maintenance Team" DROP CONSTRAINT IF EXISTS team_status_check;
ALTER TABLE "Maintenance Team" ADD CONSTRAINT team_status_check CHECK (status IS NULL OR status IN ('idle', 'assigned', 'in_transit', 'working'));
CREATE INDEX IF NOT EXISTS idx_team_status ON "Maintenance Team"(status);

-- Spares
ALTER TABLE "Spares"
  ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'available',
  ADD COLUMN IF NOT EXISTS order_date TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS estimated_arrival TIMESTAMP WITH TIME ZONE;
ALTER TABLE "Spares" DROP CONSTRAINT IF EXISTS check_size_type;
ALTER TABLE "Spares" ADD CONSTRAINT check_size_type CHECK ("Size type" IS NULL OR "Size type" IN ('small', 'medium', 'large'));

-- Calendar
ALTER TABLE "Calendar"
  ADD COLUMN IF NOT EXISTS simulation_id BIGINT REFERENCES "Simulation"(id),
  ADD COLUMN IF NOT EXISTS maintenance_plan_id BIGINT REFERENCES "Maintenance Plan"(id);
CREATE INDEX IF NOT EXISTS idx_calendar_simulation ON "Calendar"(simulation_id);

-- Scenario
ALTER TABLE "Scenario"
  ADD COLUMN IF NOT EXISTS default_seed TEXT,
  ADD COLUMN IF NOT EXISTS parameters JSONB;
CREATE INDEX IF NOT EXISTS idx_scenario_industry ON "Scenario"("Industry ID");

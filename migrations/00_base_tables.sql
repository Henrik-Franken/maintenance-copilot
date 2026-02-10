-- Basis-Tabellen für Maintenance Copilot (grüne Wiese)
-- Reihenfolge: keine FK-Abhängigkeiten untereinander zuerst, dann abhängige.

-- Scenario
CREATE TABLE IF NOT EXISTS "Scenario" (
  "Scenario id" BIGSERIAL PRIMARY KEY,
  "Scenario Name" TEXT NOT NULL,
  "Scenario Description" TEXT,
  "Industry" TEXT,
  "Machine Type" TEXT,
  "Industry ID" BIGINT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL
);

-- Device (Longtitude für spätere Umbenennung in Longitude)
CREATE TABLE IF NOT EXISTS "Device" (
  id BIGSERIAL PRIMARY KEY,
  Name TEXT NOT NULL,
  Description TEXT,
  "Device Type" TEXT,
  Latitude TEXT,
  "Longtitude" TEXT,
  Region JSONB,
  Country TEXT,
  "Position Description" TEXT,
  is_mobile BOOLEAN,
  movement_scope TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL
);

-- Maintenance Team
CREATE TABLE IF NOT EXISTS "Maintenance Team" (
  id TEXT PRIMARY KEY,
  lat DOUBLE PRECISION NOT NULL,
  lon DOUBLE PRECISION NOT NULL,
  "Skill 1" TEXT,
  "Skill 2" TEXT,
  "Skill 3" TEXT,
  "Skill 4" TEXT,
  "Skill 5" TEXT,
  "Mobility 1" TEXT,
  "Mobility 2" TEXT,
  "Mobility 3" TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Spares
CREATE TABLE IF NOT EXISTS "Spares" (
  id BIGSERIAL PRIMARY KEY,
  "Part Type" TEXT NOT NULL,
  Quantity INTEGER NOT NULL DEFAULT 0,
  Available BOOLEAN NOT NULL DEFAULT false,
  "Available at" TEXT,
  "Size type" TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL
);

-- Incident (referenziert Scenario)
CREATE TABLE IF NOT EXISTS "Incident" (
  id BIGSERIAL PRIMARY KEY,
  "Device ID" BIGINT NOT NULL,
  "Scenario_ID" BIGINT REFERENCES "Scenario"("Scenario id"),
  Description TEXT,
  is_relevant BOOLEAN NOT NULL DEFAULT false,
  relevance_reason TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL
);

-- Maintenance Proposal (referenziert Incident)
CREATE TABLE IF NOT EXISTS "Maintenance Proposal" (
  id BIGSERIAL PRIMARY KEY,
  "Incident_ID" BIGINT REFERENCES "Incident"(id),
  "problem description" TEXT,
  "Proposed Activities" TEXT,
  "Proposed Team" TEXT,
  "Proposed Start" TEXT,
  "Proposed Duration" INTEGER,
  "Proposed Spare Part" BIGINT,
  Approved BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL
);

-- Maintenance Plan (referenziert Maintenance Proposal, Maintenance Team; completed_at als BOOLEAN für spätere Migration)
CREATE TABLE IF NOT EXISTS "Maintenance Plan" (
  id BIGSERIAL PRIMARY KEY,
  "Maintenance Proposal ID" BIGINT REFERENCES "Maintenance Proposal"(id),
  "scheduled_start" TIMESTAMP WITH TIME ZONE,
  "scheduled_end" TIMESTAMP WITH TIME ZONE,
  "maintenance_team_id" TEXT REFERENCES "Maintenance Team"(id),
  "instruction_for_team" TEXT,
  "spare_part_id" BIGINT,
  status TEXT NOT NULL DEFAULT 'planned',
  completed_at BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL
);

-- Calendar
CREATE TABLE IF NOT EXISTS "Calendar" (
  id TEXT PRIMARY KEY,
  team_id TEXT,
  start TIMESTAMP WITH TIME ZONE NOT NULL,
  "end" TIMESTAMP WITH TIME ZONE NOT NULL,
  title TEXT,
  kind TEXT,
  location TEXT,
  skills TEXT,
  modes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

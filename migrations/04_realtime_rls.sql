-- Realtime und Row Level Security (RLS) Konfiguration
-- Aktiviert Realtime für alle relevanten Tabellen und konfiguriert RLS Policies
--
-- WICHTIG: Diese RLS Policies sind NUR für Entwicklung/Demo-Zwecke konfiguriert!
-- Alle Policies verwenden `USING (true)` / `WITH CHECK (true)`, was bedeutet:
-- - Jeder kann alle Daten lesen
-- - Jeder kann alle Daten schreiben/löschen
--
-- Für Produktion MÜSSEN diese Policies angepasst werden:
-- - Authentifizierung implementieren
-- - Rollen-basierte Zugriffskontrolle (RBAC)
-- - Tenant-Isolation falls Multi-Tenant
-- - Audit-Logging für sensible Operationen
--
-- Siehe: https://www.postgresql.org/docs/current/ddl-rowsecurity.html

-- Realtime für alle relevanten Tabellen aktivieren
-- Hinweis: ALTER PUBLICATION funktioniert nur wenn supabase_realtime Publication existiert
-- Für lokale PostgreSQL ohne Supabase wird dies fehlschlagen, aber das ist OK
DO $$
BEGIN
  -- Versuche Realtime zu aktivieren, ignoriere Fehler wenn Publication nicht existiert
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE "Simulation";
  EXCEPTION WHEN undefined_object THEN
    -- Publication existiert nicht (lokale DB ohne Supabase), das ist OK
    NULL;
  END;
  
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE "Event Log";
  EXCEPTION WHEN undefined_object THEN
    NULL;
  END;
  
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE "Incident";
  EXCEPTION WHEN undefined_object THEN
    NULL;
  END;
  
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE "Maintenance Proposal";
  EXCEPTION WHEN undefined_object THEN
    NULL;
  END;
  
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE "Maintenance Plan";
  EXCEPTION WHEN undefined_object THEN
    NULL;
  END;
  
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE "Calendar";
  EXCEPTION WHEN undefined_object THEN
    NULL;
  END;
  
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE "Maintenance Team";
  EXCEPTION WHEN undefined_object THEN
    NULL;
  END;
  
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE "Spares";
  EXCEPTION WHEN undefined_object THEN
    NULL;
  END;
  
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE "Device";
  EXCEPTION WHEN undefined_object THEN
    NULL;
  END;
  
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE "Scenario";
  EXCEPTION WHEN undefined_object THEN
    NULL;
  END;
END $$;

-- Row Level Security (RLS) aktivieren
-- Für lokale Entwicklung: Alle können lesen, Schreiben über API-Endpunkte
ALTER TABLE "Simulation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Event Log" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Incident" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Maintenance Proposal" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Maintenance Plan" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Calendar" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Maintenance Team" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Spares" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Device" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Scenario" ENABLE ROW LEVEL SECURITY;

-- RLS Policies: Alle können lesen (für Demo-Zwecke)
-- HINWEIS: Diese Policies sind NUR für Entwicklung/Demo konfiguriert!
-- Für Produktion müssen diese Policies durch rollen-basierte Zugriffskontrolle ersetzt werden
DROP POLICY IF EXISTS "Allow read access" ON "Simulation";
CREATE POLICY "Allow read access" ON "Simulation" FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow read access" ON "Event Log";
CREATE POLICY "Allow read access" ON "Event Log" FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow read access" ON "Incident";
CREATE POLICY "Allow read access" ON "Incident" FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow read access" ON "Maintenance Proposal";
CREATE POLICY "Allow read access" ON "Maintenance Proposal" FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow read access" ON "Maintenance Plan";
CREATE POLICY "Allow read access" ON "Maintenance Plan" FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow read access" ON "Calendar";
CREATE POLICY "Allow read access" ON "Calendar" FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow read access" ON "Maintenance Team";
CREATE POLICY "Allow read access" ON "Maintenance Team" FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow read access" ON "Spares";
CREATE POLICY "Allow read access" ON "Spares" FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow read access" ON "Device";
CREATE POLICY "Allow read access" ON "Device" FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow read access" ON "Scenario";
CREATE POLICY "Allow read access" ON "Scenario" FOR SELECT USING (true);

-- Schreib-Policies: Nur Service Role kann schreiben (wird über API-Endpunkte gehandhabt)
-- Für lokale Entwicklung ohne Authentifizierung: Alle können schreiben
-- HINWEIS: In Produktion müssen diese Policies restriktiver sein!
-- Beispiel für Produktion:
--   CREATE POLICY "Allow insert for authenticated users" ON "Simulation" 
--   FOR INSERT WITH CHECK (auth.role() = 'authenticated');
DROP POLICY IF EXISTS "Allow insert access" ON "Simulation";
CREATE POLICY "Allow insert access" ON "Simulation" FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Allow update access" ON "Simulation";
CREATE POLICY "Allow update access" ON "Simulation" FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow delete access" ON "Simulation";
CREATE POLICY "Allow delete access" ON "Simulation" FOR DELETE USING (true);

-- Event Log
DROP POLICY IF EXISTS "Allow insert access" ON "Event Log";
CREATE POLICY "Allow insert access" ON "Event Log" FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Allow update access" ON "Event Log";
CREATE POLICY "Allow update access" ON "Event Log" FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow delete access" ON "Event Log";
CREATE POLICY "Allow delete access" ON "Event Log" FOR DELETE USING (true);

-- Incident
DROP POLICY IF EXISTS "Allow insert access" ON "Incident";
CREATE POLICY "Allow insert access" ON "Incident" FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Allow update access" ON "Incident";
CREATE POLICY "Allow update access" ON "Incident" FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow delete access" ON "Incident";
CREATE POLICY "Allow delete access" ON "Incident" FOR DELETE USING (true);

-- Maintenance Proposal
DROP POLICY IF EXISTS "Allow insert access" ON "Maintenance Proposal";
CREATE POLICY "Allow insert access" ON "Maintenance Proposal" FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Allow update access" ON "Maintenance Proposal";
CREATE POLICY "Allow update access" ON "Maintenance Proposal" FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow delete access" ON "Maintenance Proposal";
CREATE POLICY "Allow delete access" ON "Maintenance Proposal" FOR DELETE USING (true);

-- Maintenance Plan
DROP POLICY IF EXISTS "Allow insert access" ON "Maintenance Plan";
CREATE POLICY "Allow insert access" ON "Maintenance Plan" FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Allow update access" ON "Maintenance Plan";
CREATE POLICY "Allow update access" ON "Maintenance Plan" FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow delete access" ON "Maintenance Plan";
CREATE POLICY "Allow delete access" ON "Maintenance Plan" FOR DELETE USING (true);

-- Calendar
DROP POLICY IF EXISTS "Allow insert access" ON "Calendar";
CREATE POLICY "Allow insert access" ON "Calendar" FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Allow update access" ON "Calendar";
CREATE POLICY "Allow update access" ON "Calendar" FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow delete access" ON "Calendar";
CREATE POLICY "Allow delete access" ON "Calendar" FOR DELETE USING (true);

-- Maintenance Team
DROP POLICY IF EXISTS "Allow insert access" ON "Maintenance Team";
CREATE POLICY "Allow insert access" ON "Maintenance Team" FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Allow update access" ON "Maintenance Team";
CREATE POLICY "Allow update access" ON "Maintenance Team" FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow delete access" ON "Maintenance Team";
CREATE POLICY "Allow delete access" ON "Maintenance Team" FOR DELETE USING (true);

-- Spares
DROP POLICY IF EXISTS "Allow insert access" ON "Spares";
CREATE POLICY "Allow insert access" ON "Spares" FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Allow update access" ON "Spares";
CREATE POLICY "Allow update access" ON "Spares" FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow delete access" ON "Spares";
CREATE POLICY "Allow delete access" ON "Spares" FOR DELETE USING (true);

-- Device
DROP POLICY IF EXISTS "Allow insert access" ON "Device";
CREATE POLICY "Allow insert access" ON "Device" FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Allow update access" ON "Device";
CREATE POLICY "Allow update access" ON "Device" FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow delete access" ON "Device";
CREATE POLICY "Allow delete access" ON "Device" FOR DELETE USING (true);

-- Scenario
DROP POLICY IF EXISTS "Allow insert access" ON "Scenario";
CREATE POLICY "Allow insert access" ON "Scenario" FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Allow update access" ON "Scenario";
CREATE POLICY "Allow update access" ON "Scenario" FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow delete access" ON "Scenario";
CREATE POLICY "Allow delete access" ON "Scenario" FOR DELETE USING (true);

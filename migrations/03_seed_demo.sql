-- Optional: Ein Demo-Szenario zum Testen (nur über "Demo-Daten einfügen" in /settings).
INSERT INTO "Scenario" (
  "Scenario Name",
  "Scenario Description",
  "Industry",
  "Machine Type",
  "Industry ID",
  created_at
) VALUES (
  'Demo Windpark',
  'Demo-Szenario zum Testen der Simulation.',
  'Wind Energy',
  'Wind Turbine',
  1,
  now()
);

-- Demo-Szenarien pro Branche (Energy + Telco) für Multi-Industry-Showcase

INSERT INTO "Scenario" ("Scenario Name", "Scenario Description", "Industry", "Machine Type", "Industry ID", industry_id)
SELECT 'Windpark Nordsee – Getriebedefekt', 'Gradueller Getriebedefekt, 1 Turbine betroffen.', 'Energy', 'Wind Turbine', i.id, i.id
FROM industry i WHERE i.code = 'energy'
AND NOT EXISTS (SELECT 1 FROM "Scenario" WHERE "Scenario Name" = 'Windpark Nordsee – Getriebedefekt');

INSERT INTO "Scenario" ("Scenario Name", "Scenario Description", "Industry", "Machine Type", "Industry ID", industry_id)
SELECT 'Windpark Bayern – Sturmschaden', 'Akut mehrere Turbinen, Sturmschaden.', 'Energy', 'Wind Turbine', i.id, i.id
FROM industry i WHERE i.code = 'energy'
AND NOT EXISTS (SELECT 1 FROM "Scenario" WHERE "Scenario Name" = 'Windpark Bayern – Sturmschaden');

INSERT INTO "Scenario" ("Scenario Name", "Scenario Description", "Industry", "Machine Type", "Industry ID", industry_id)
SELECT 'Mobilfunknetz Berlin – Connector-Korrosion', 'VSWR-Anstieg über Wochen, Connector-Korrosion.', 'Telco', 'Cell Site', i.id, i.id
FROM industry i WHERE i.code = 'telco'
AND NOT EXISTS (SELECT 1 FROM "Scenario" WHERE "Scenario Name" = 'Mobilfunknetz Berlin – Connector-Korrosion');

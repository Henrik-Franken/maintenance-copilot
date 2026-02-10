-- Wartungsteams für Kalenderübersicht und Dispatch (idempotent) – sinnvolle Namen
INSERT INTO "Maintenance Team" (id, lat, lon, "Skill 1", "Skill 2", "Mobility 1", "Mobility 2", "Mobility 3")
SELECT v.id, v.lat, v.lon, v."Skill 1", v."Skill 2", v."Mobility 1", v."Mobility 2", v."Mobility 3"
FROM (VALUES
  ('Wind-Getriebe-Hamburg', 53.5511, 9.9937, 'Windturbine', 'Getriebe', 'Car', NULL, NULL),
  ('Solar-Elektrik-Berlin', 52.5200, 13.4050, 'Solar', 'Elektrik', 'Car', NULL, NULL),
  ('Offshore-Helikopter-Nord', 53.5511, 9.9937, 'Windturbine', 'Offshore', 'Helicopter', NULL, NULL),
  ('Offshore-Helikopter-Ost', 54.5000, 6.5000, 'Windturbine', 'Offshore', 'Helicopter', NULL, NULL),
  ('Offshore-Boot-Nord', 54.5000, 6.5000, 'Windturbine', 'Offshore', 'Boat', NULL, NULL),
  ('Offshore-Boot-Ost', 54.3000, 12.0000, 'Windturbine', 'Offshore', 'Boat', NULL, NULL),
  ('Gas-Allgemein-Koeln', 50.9375, 6.9603, 'Gas-Turbine', 'Allgemein', 'Car', 'Helicopter', NULL),
  ('Wind-Solar-Sued', 48.1351, 11.5820, 'Windturbine', 'Solar', 'Car', NULL, NULL)
) AS v(id, lat, lon, "Skill 1", "Skill 2", "Mobility 1", "Mobility 2", "Mobility 3")
WHERE NOT EXISTS (SELECT 1 FROM "Maintenance Team" LIMIT 1);

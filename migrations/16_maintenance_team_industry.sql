-- Maintenance Team: industry_id für Energy vs. Telco (industriespezifische Teams)

ALTER TABLE "Maintenance Team"
  ADD COLUMN IF NOT EXISTS industry_id BIGINT REFERENCES industry(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_maintenance_team_industry_id ON "Maintenance Team"(industry_id);

-- Bestehende Teams (aus 08) der Energy-Branche zuordnen
UPDATE "Maintenance Team"
SET industry_id = (SELECT id FROM industry WHERE code = 'energy' LIMIT 1)
WHERE industry_id IS NULL;

-- Telco-Teams (idempotent, ON CONFLICT DO UPDATE)
DO $$
DECLARE
  tid BIGINT;
BEGIN
  SELECT id INTO tid FROM industry WHERE code = 'telco' LIMIT 1;
  IF tid IS NOT NULL THEN
    INSERT INTO "Maintenance Team" (id, lat, lon, "Skill 1", "Skill 2", "Mobility 1", "Mobility 2", "Mobility 3", industry_id)
    VALUES
      ('Telco-RRU-Berlin', 52.5200, 13.4050, 'RRU', 'Antenne', 'Car', NULL, NULL, tid),
      ('Telco-VSWR-Hamburg', 53.5511, 9.9937, 'VSWR', 'Connector', 'Car', NULL, NULL, tid),
      ('Telco-Cell-Site-München', 48.1351, 11.5820, 'Cell-Site', 'Batterie', 'Car', NULL, NULL, tid),
      ('Telco-Batterie-Köln', 50.9375, 6.9603, 'Batterie', 'Rectifier', 'Car', NULL, NULL, tid),
      ('Telco-Antennen-Frankfurt', 50.1109, 8.6821, 'Antenne', 'VSWR', 'Car', NULL, NULL, tid),
      ('Telco-Notfall-Düsseldorf', 51.2278, 6.7735, 'Cell-Site', 'RRU', 'Car', NULL, NULL, tid),
      ('Telco-Rectifier-Stuttgart', 48.7758, 9.1829, 'Rectifier', 'DC', 'Car', NULL, NULL, tid),
      ('Telco-Kabel-Team-Leipzig', 51.3397, 12.3731, 'Connector', 'Kabel', 'Car', NULL, NULL, tid)
    ON CONFLICT (id) DO UPDATE SET
      industry_id = EXCLUDED.industry_id,
      lat = EXCLUDED.lat,
      lon = EXCLUDED.lon,
      "Skill 1" = EXCLUDED."Skill 1",
      "Skill 2" = EXCLUDED."Skill 2",
      "Mobility 1" = EXCLUDED."Mobility 1",
      "Mobility 2" = EXCLUDED."Mobility 2",
      "Mobility 3" = EXCLUDED."Mobility 3";
  END IF;
END $$;
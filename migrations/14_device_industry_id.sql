-- Device: industry_id für klare Trennung Energy vs. Telco (Multi-Industry)
-- Bestehende Geräte werden nach "Device Type" zugeordnet; Default = Energy.

ALTER TABLE "Device"
  ADD COLUMN IF NOT EXISTS industry_id BIGINT REFERENCES industry(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_device_industry_id ON "Device"(industry_id);

-- Telco: alle Geräte mit Device Type 'Cell Site'
UPDATE "Device"
SET industry_id = (SELECT id FROM industry WHERE code = 'telco' LIMIT 1)
WHERE "Device Type" = 'Cell Site' AND (industry_id IS NULL OR industry_id != (SELECT id FROM industry WHERE code = 'telco' LIMIT 1));

-- Energy: alle übrigen (Wind Onshore/Offshore, Solar, etc.)
UPDATE "Device"
SET industry_id = (SELECT id FROM industry WHERE code = 'energy' LIMIT 1)
WHERE industry_id IS NULL;

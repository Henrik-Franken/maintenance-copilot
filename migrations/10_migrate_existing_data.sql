-- Datenmigration: Energy-Branche anlegen und bestehende Szenarien/Runs verknüpfen
-- Setzt industry_id auf bestehende Scenario- und scenario_run-Einträge (Energy).

-- 1. Energy-Branche anlegen
INSERT INTO industry (code, name, description)
SELECT 'energy', 'Energy', 'Wind, Solar, konventionelle Erzeugung'
WHERE NOT EXISTS (SELECT 1 FROM industry WHERE code = 'energy');

-- 2. Asset-Type "Wind Turbine" für Energy
INSERT INTO asset_type (industry_id, code, name, description)
SELECT i.id, 'wind_turbine', 'Wind Turbine', 'Windturbine Onshore/Offshore'
FROM industry i WHERE i.code = 'energy'
ON CONFLICT (industry_id, code) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description;

-- 3. Telemetrie-Parameter für Wind Turbine (Energy)
DO $$
DECLARE
  at_id BIGINT;
BEGIN
  SELECT id INTO at_id FROM asset_type WHERE code = 'wind_turbine' AND industry_id = (SELECT id FROM industry WHERE code = 'energy') LIMIT 1;
  IF at_id IS NOT NULL THEN
    INSERT INTO telemetry_parameter (asset_type_id, code, unit, normal_min, normal_max, warning_min, warning_max, critical_min, critical_max)
    VALUES
      (at_id, 'power', 'kW', 800, 1200, 500, 800, NULL, 500),
      (at_id, 'rpm', 'rpm', 1400, 1600, 1200, 1400, NULL, 1200),
      (at_id, 'vibration', 'mm/s', 0, 7, 7, 10, 10, NULL),
      (at_id, 'temperature', 'C', 40, 70, 70, 80, 80, NULL),
      (at_id, 'oil_pressure', 'bar', 40, 60, 30, 40, NULL, 30),
      (at_id, 'wind_speed', 'm/s', 3, 25, 0, 3, NULL, 0)
    ON CONFLICT (asset_type_id, code) DO NOTHING;
  END IF;
END $$;

-- 4. Fehlermodelle für Wind Turbine (Energy)
DO $$
DECLARE
  at_id BIGINT;
BEGIN
  SELECT id INTO at_id FROM asset_type WHERE code = 'wind_turbine' AND industry_id = (SELECT id FROM industry WHERE code = 'energy') LIMIT 1;
  IF at_id IS NOT NULL THEN
    INSERT INTO fault_model (asset_type_id, code, name, description, parameters)
    VALUES
      (at_id, 'gearbox', 'Getriebedefekt', 'Graduelle Verschlechterung: Vibration steigt, Leistung fällt', '{"progress_factor": 0.05}'::JSONB),
      (at_id, 'overtemp', 'Überhitzung', 'Temperaturanstieg, Leistungsdrosselung ab 80°C', '{"temp_increase_per_progress": 20}'::JSONB),
      (at_id, 'sensor_drift', 'Sensor-Drift', 'Linearer Drift der Messwerte', '{"drift_per_progress": 0.1}'::JSONB)
    ON CONFLICT (asset_type_id, code) DO NOTHING;
  END IF;
END $$;

-- 5. Bestehende Szenarien auf Energy setzen
UPDATE "Scenario" SET industry_id = (SELECT id FROM industry WHERE code = 'energy' LIMIT 1) WHERE industry_id IS NULL;

-- 6. Bestehende Runs auf Energy setzen (über scenario_id)
UPDATE scenario_run sr
SET industry_id = (SELECT industry_id FROM "Scenario" s WHERE s."Scenario id" = sr.scenario_id LIMIT 1)
WHERE sr.industry_id IS NULL AND sr.scenario_id IS NOT NULL;

-- Falls Runs ohne Scenario existieren: Energy als Default
UPDATE scenario_run SET industry_id = (SELECT id FROM industry WHERE code = 'energy' LIMIT 1) WHERE industry_id IS NULL;

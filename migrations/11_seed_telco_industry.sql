-- Telco-Branche: Industry, Asset-Type, Telemetrie-Parameter, Fehlermodelle

INSERT INTO industry (code, name, description)
SELECT 'telco', 'Telco', 'Mobilfunk, Festnetz, Infrastruktur'
WHERE NOT EXISTS (SELECT 1 FROM industry WHERE code = 'telco');

INSERT INTO asset_type (industry_id, code, name, description)
SELECT i.id, 'cell_site', 'Cell Site', 'Mobilfunk-Basisstation (Site, Sektor, RRU)'
FROM industry i WHERE i.code = 'telco'
ON CONFLICT (industry_id, code) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description;

DO $$
DECLARE
  at_id BIGINT;
BEGIN
  SELECT id INTO at_id FROM asset_type WHERE code = 'cell_site' AND industry_id = (SELECT id FROM industry WHERE code = 'telco') LIMIT 1;
  IF at_id IS NOT NULL THEN
    INSERT INTO telemetry_parameter (asset_type_id, code, unit, normal_min, normal_max, warning_min, warning_max, critical_min, critical_max)
    VALUES
      (at_id, 'vswr', 'ratio', 1.0, 1.3, 1.3, 1.5, 1.5, NULL),
      (at_id, 'rsrp_avg', 'dBm', -80, 0, -100, -80, NULL, -110),
      (at_id, 'cabinet_temp', 'C', 15, 35, 35, 45, 45, NULL),
      (at_id, 'dc_voltage', 'V', -58, -48, -58, -48, NULL, -58),
      (at_id, 'battery_soc_pct', '%', 80, 100, 50, 80, NULL, 50),
      (at_id, 'prb_utilization', '%', 0, 50, 50, 70, 70, NULL)
    ON CONFLICT (asset_type_id, code) DO NOTHING;
  END IF;
END $$;

DO $$
DECLARE
  at_id BIGINT;
BEGIN
  SELECT id INTO at_id FROM asset_type WHERE code = 'cell_site' AND industry_id = (SELECT id FROM industry WHERE code = 'telco') LIMIT 1;
  IF at_id IS NOT NULL THEN
    INSERT INTO fault_model (asset_type_id, code, name, description, parameters)
    VALUES
      (at_id, 'connector_corrosion', 'Connector-Korrosion', 'VSWR-Anstieg über Wochen, korreliert mit Regen', '{"weeks_to_failure": 16}'::JSONB),
      (at_id, 'hvac_cascade', 'HVAC-Kaskade', 'Temperatur-Kaskade in 60-90 Min', '{"minutes_to_cascade": 75}'::JSONB),
      (at_id, 'power_failure_storm', 'Stromausfall', 'AC -> Generator -> Batterie -> Site Down', '{}'::JSONB),
      (at_id, 'battery_eol', 'Batterie EOL', 'Kapazitätsverlust über Monate', '{"months_to_eol": 24}'::JSONB)
    ON CONFLICT (asset_type_id, code) DO NOTHING;
  END IF;
END $$;

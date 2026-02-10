-- Migration 06: Testdaten für Start "mitten drin"
-- System startet mit laufendem Szenario und aktiven Fällen

-- 1. Erweiterte Stammdaten: Mehr Turbinen/Geräte

-- Zusätzliche Geräte mit verschiedenen Typen und Standorten in Deutschland
-- Verwende die tatsächlichen Spaltennamen: name (klein), latitude (klein), Longitude (groß)
INSERT INTO "Device" (name, description, "Device Type", latitude, "Longitude", country, "Position Description")
VALUES
  -- Onshore Windturbinen (Binnenland)
  ('WT-ON-01', 'Onshore Windturbine Nord', 'Windturbine Onshore', '53.5511', '9.9937', 'Deutschland', 'Hamburg'),
  ('WT-ON-02', 'Onshore Windturbine Mitte', 'Windturbine Onshore', '52.5200', '13.4050', 'Deutschland', 'Berlin'),
  ('WT-ON-03', 'Onshore Windturbine Süd', 'Windturbine Onshore', '48.1351', '11.5820', 'Deutschland', 'München'),
  ('WT-ON-04', 'Onshore Windturbine West', 'Windturbine Onshore', '50.9375', '6.9603', 'Deutschland', 'Köln'),
  ('WT-ON-05', 'Onshore Windturbine Ost', 'Windturbine Onshore', '51.0504', '13.7373', 'Deutschland', 'Dresden'),
  
  -- Offshore Windturbinen (Nordsee)
  ('WT-OFF-01', 'Offshore Windturbine Nordsee 1', 'Windturbine Offshore', '54.5000', '6.5000', 'Deutschland', 'Nordsee'),
  ('WT-OFF-02', 'Offshore Windturbine Nordsee 2', 'Windturbine Offshore', '54.6000', '6.6000', 'Deutschland', 'Nordsee'),
  ('WT-OFF-03', 'Offshore Windturbine Nordsee 3', 'Windturbine Offshore', '54.7000', '6.7000', 'Deutschland', 'Nordsee'),
  
  -- Offshore Windturbinen (Ostsee)
  ('WT-OFF-04', 'Offshore Windturbine Ostsee 1', 'Windturbine Offshore', '54.3000', '12.0000', 'Deutschland', 'Ostsee'),
  ('WT-OFF-05', 'Offshore Windturbine Ostsee 2', 'Windturbine Offshore', '54.4000', '12.1000', 'Deutschland', 'Ostsee'),
  
  -- Solar-Panels
  ('SOL-01', 'Solar-Panel Park Nord', 'Solar-Panel', '53.5511', '10.0000', 'Deutschland', 'Hamburg'),
  ('SOL-02', 'Solar-Panel Park Süd', 'Solar-Panel', '48.1351', '11.6000', 'Deutschland', 'München'),
  
  -- Gas-Turbinen
  ('GAS-01', 'Gas-Turbine Kraftwerk 1', 'Gas-Turbine', '51.0504', '13.7373', 'Deutschland', 'Dresden'),
  ('GAS-02', 'Gas-Turbine Kraftwerk 2', 'Gas-Turbine', '50.9375', '6.9603', 'Deutschland', 'Köln')
ON CONFLICT DO NOTHING;

-- 2. Mehr Teams mit verschiedenen Transportmitteln (sinnvolle Namen)
INSERT INTO "Maintenance Team" (id, lat, lon, "Skill 1", "Skill 2", "Mobility 1", "Mobility 2", "Mobility 3")
VALUES
  ('Wind-Getriebe-Hamburg', 53.5511, 9.9937, 'Windturbine', 'Getriebe', 'Car', NULL, NULL),
  ('Solar-Elektrik-Berlin', 52.5200, 13.4050, 'Solar', 'Elektrik', 'Car', NULL, NULL),
  ('Offshore-Helikopter-Nord', 53.5511, 9.9937, 'Windturbine', 'Offshore', 'Helicopter', NULL, NULL),
  ('Offshore-Helikopter-Ost', 54.5000, 6.5000, 'Windturbine', 'Offshore', 'Helicopter', NULL, NULL),
  ('Offshore-Boot-Nord', 54.5000, 6.5000, 'Windturbine', 'Offshore', 'Boat', NULL, NULL),
  ('Offshore-Boot-Ost', 54.3000, 12.0000, 'Windturbine', 'Offshore', 'Boat', NULL, NULL),
  ('Gas-Allgemein-Koeln', 50.9375, 6.9603, 'Gas-Turbine', 'Allgemein', 'Car', 'Helicopter', NULL),
  ('Wind-Solar-Sued', 48.1351, 11.5820, 'Windturbine', 'Solar', 'Car', NULL, NULL)
ON CONFLICT DO NOTHING;

-- 3. Aktiver scenario_run mit Daten
-- Hole erstes Szenario oder erstelle eines
DO $$
DECLARE
  v_scenario_id BIGINT;
  v_run_id BIGINT;
  v_current_time TIMESTAMP WITH TIME ZONE;
BEGIN
  -- Hole erstes Szenario oder erstelle Default
  SELECT "Scenario id" INTO v_scenario_id FROM "Scenario" LIMIT 1;
  IF v_scenario_id IS NULL THEN
    INSERT INTO "Scenario" ("Scenario Name", "Scenario Description", "Industry", "Machine Type")
    VALUES ('Test Szenario', 'Test Szenario für Mid-Scenario Start', 'Energie', 'Windturbine')
    RETURNING "Scenario id" INTO v_scenario_id;
  END IF;

  -- Setze aktuelle Zeit auf 2 Stunden nach Start
  v_current_time := now() - INTERVAL '2 hours';

  -- Erstelle scenario_run
  INSERT INTO scenario_run (
    scenario_id, status, mode, seed, start_time, "current_time",
    intensity, tick_interval_ms, simulated_time_per_tick, time_speed_mode,
    affected_turbines, fault_probabilities, params
  )
  VALUES (
    v_scenario_id, 'running', 'agentic_only', 'test-seed-2024-01-15',
    v_current_time - INTERVAL '2 hours', v_current_time,
    1.0, 1000, '1 second'::INTERVAL, 'slow',
    ARRAY(SELECT id FROM "Device" LIMIT 15),
    '{"gearbox": 0.3, "overtemp": 0.2, "sensor_drift": 0.1}'::JSONB,
    '{"intensity": 1.0}'::JSONB
  )
  RETURNING run_id INTO v_run_id;

  -- 4. Turbinen-Zustände (mitten drin)
  -- Einige im Normalbetrieb
  INSERT INTO turbine_run_state (run_id, device_id, mode, fault_mode, repair_status, model_state)
  SELECT v_run_id, id, 'normal', 'none', 'none', '{}'::JSONB
  FROM "Device"
  WHERE "Device Type" LIKE '%Solar%' OR "Device Type" LIKE '%Gas%'
  LIMIT 4;

  -- Einige mit aktiven Fehlern (30% Fortschritt)
  INSERT INTO turbine_run_state (run_id, device_id, mode, fault_mode, repair_status, model_state)
  SELECT v_run_id, id, 'fault', 'gearbox', 'none', 
    jsonb_build_object('fault_start_time', v_current_time - INTERVAL '30 minutes', 'fault_progress', 0.3, 'initial_values', '{}'::JSONB)
  FROM "Device"
  WHERE "Device Type" LIKE '%Onshore%'
  LIMIT 3;

  -- Einige mit anderen Fehlern
  INSERT INTO turbine_run_state (run_id, device_id, mode, fault_mode, repair_status, model_state)
  SELECT v_run_id, id, 'fault', 'overtemp', 'none',
    jsonb_build_object('fault_start_time', v_current_time - INTERVAL '20 minutes', 'fault_progress', 0.2, 'initial_values', '{}'::JSONB)
  FROM "Device"
  WHERE "Device Type" LIKE '%Offshore%'
  LIMIT 2;

  -- Einige in Reparatur
  INSERT INTO turbine_run_state (run_id, device_id, mode, fault_mode, repair_status, model_state)
  SELECT v_run_id, id, 'fault', 'gearbox', 'in_progress',
    jsonb_build_object('fault_start_time', v_current_time - INTERVAL '1 hour', 'fault_progress', 0.8, 'initial_values', '{}'::JSONB)
  FROM "Device"
  WHERE "Device Type" LIKE '%Onshore%'
  LIMIT 2
  OFFSET 3;

  -- 5. Telemetrie-Historie (letzte 100 Ticks)
  -- Erstelle Messwerte für alle Turbinen der letzten 100 Ticks
  INSERT INTO turbine_measurements (run_id, device_id, tick, timestamp, power, rpm, vibration, temperature, oil_pressure, wind_speed)
  SELECT 
    v_run_id,
    d.id,
    t.tick,
    v_current_time - (100 - t.tick) * INTERVAL '1 minute',
    CASE 
      WHEN trs.mode = 'fault' AND trs.fault_mode = 'gearbox' THEN 1000.0 * (1.0 - 0.02 * t.tick * 0.3)
      WHEN trs.mode = 'fault' AND trs.fault_mode = 'overtemp' THEN 1000.0 * (1.0 - 0.01 * t.tick * 0.2)
      ELSE 1000.0 + (RANDOM() * 200 - 100)
    END,
    CASE 
      WHEN trs.mode = 'fault' AND trs.fault_mode = 'gearbox' THEN 1500.0 * (1.0 - 0.01 * t.tick * 0.3)
      ELSE 1500.0 + (RANDOM() * 100 - 50)
    END,
    CASE 
      WHEN trs.mode = 'fault' AND trs.fault_mode = 'gearbox' THEN 5.0 + (t.tick * 0.3 * 0.05)
      ELSE 5.0 + (RANDOM() * 2 - 1)
    END,
    CASE 
      WHEN trs.mode = 'fault' AND trs.fault_mode = 'overtemp' THEN 60.0 + (t.tick * 0.2 * 0.5)
      ELSE 60.0 + (RANDOM() * 10 - 5)
    END,
    50.0 + (RANDOM() * 10 - 5),
    10.0 + (RANDOM() * 5 - 2.5)
  FROM "Device" d
  CROSS JOIN generate_series(1, 100) AS t(tick)
  LEFT JOIN turbine_run_state trs ON trs.run_id = v_run_id AND trs.device_id = d.id
  WHERE d.id IN (SELECT unnest(ARRAY(SELECT id FROM "Device" LIMIT 15)));

  -- 6. Aktive Anomalien und Cases
  -- Anomalien
  INSERT INTO anomaly_event (run_id, device_id, event_type, severity, detected_at, params, resolved)
  SELECT 
    v_run_id,
    trs.device_id,
    CASE trs.fault_mode
      WHEN 'gearbox' THEN 'Gearbox Degradation'
      WHEN 'overtemp' THEN 'Oil Temperature Spike'
      ELSE 'Sensor Drift'
    END,
    CASE 
      WHEN trs.fault_mode = 'gearbox' THEN 'high'
      WHEN trs.fault_mode = 'overtemp' THEN 'medium'
      ELSE 'low'
    END,
    v_current_time - INTERVAL '30 minutes',
    jsonb_build_object('fault_mode', trs.fault_mode),
    false
  FROM turbine_run_state trs
  WHERE trs.run_id = v_run_id AND trs.mode = 'fault' AND trs.repair_status = 'none'
  LIMIT 5;

  -- Cases (reserviertes Wort, daher in Anführungszeichen)
  INSERT INTO "case" (run_id, anomaly_event_id, status, priority, analysis)
  SELECT 
    v_run_id,
    ae.id,
    CASE (ROW_NUMBER() OVER ())
      WHEN 1 THEN 'open'
      WHEN 2 THEN 'analyzing'
      WHEN 3 THEN 'proposed'
      ELSE 'open'
    END,
    ae.severity,
    CASE (ROW_NUMBER() OVER ())
      WHEN 1 THEN 'Neue Anomalie erkannt, wird analysiert'
      WHEN 2 THEN 'KI analysiert aktuell die Situation'
      WHEN 3 THEN 'Vorschlag erstellt, wartet auf Entscheidung'
      ELSE 'Offener Fall'
    END
  FROM anomaly_event ae
  WHERE ae.run_id = v_run_id
  LIMIT 5;

  -- 7. Decision Contexts (mitten im Prozess)
  INSERT INTO decision_context (
    run_id, device_id, anomaly_event_id, case_id,
    decision_status, technical_criticality, time_factor, operational_constraints,
    decision_action, decision_reason, next_review_at, review_trigger
  )
  SELECT 
    v_run_id,
    trs.device_id,
    ae.id,
    c.id,
    CASE (ROW_NUMBER() OVER ())
      WHEN 1 THEN 'observing'
      WHEN 2 THEN 'evaluating'
      WHEN 3 THEN 'waiting'
      WHEN 4 THEN 'acting'
      ELSE 'observing'
    END,
    ae.severity,
    jsonb_build_object('duration', '30 minutes', 'trend', 'worse', 'similar_cases_count', 0),
    jsonb_build_object('teams_available', true, 'calendar_status', 'ok'),
    CASE (ROW_NUMBER() OVER ())
      WHEN 1 THEN 'observe'
      WHEN 2 THEN 'observe'
      WHEN 3 THEN 'prepare_ticket'
      WHEN 4 THEN 'suggest_dispatch'
      ELSE 'observe'
    END,
    CASE (ROW_NUMBER() OVER ())
      WHEN 1 THEN 'KI beobachtet aktuell die Entwicklung der Anomalie'
      WHEN 2 THEN 'KI bewertet gerade die technische Kritikalität und operative Constraints'
      WHEN 3 THEN 'KI hat entschieden, ein Ticket vorzubereiten. Wartet auf nächste Bewertung.'
      WHEN 4 THEN 'KI hat entschieden, einen Dispatch vorzuschlagen'
      ELSE 'KI beobachtet'
    END,
    v_current_time + INTERVAL '5 minutes',
    'timer'
  FROM turbine_run_state trs
  JOIN anomaly_event ae ON ae.run_id = v_run_id AND ae.device_id = trs.device_id
  LEFT JOIN "case" c ON c.run_id = v_run_id AND c.anomaly_event_id = ae.id
  WHERE trs.run_id = v_run_id AND trs.mode = 'fault' AND trs.repair_status = 'none'
  LIMIT 5;

  -- 8. Maintenance Proposals (wartend auf Entscheidung)
  INSERT INTO "Maintenance Proposal" (
    run_id, "Incident_ID", "problem description", "Proposed Activities",
    "Proposed Team", "Proposed Start", "Proposed Duration", "Proposed Spare Part",
    Approved, source, approval_status, spare_parts_class
  )
  SELECT 
    v_run_id,
    NULL,
    'Getriebeschaden erkannt - Vibration steigt kontinuierlich',
    'Getriebeinspektion und ggf. Reparatur',
    'Wind-Getriebe-Hamburg',
    (v_current_time + INTERVAL '1 hour')::TEXT,
    4,
    NULL,
    false,
    'agent',
    'pending',
    'medium'
  FROM "case" c
  WHERE c.run_id = v_run_id AND c.status = 'proposed'
  LIMIT 2;

  -- 9. Maintenance Plans und Calendar
  INSERT INTO "Maintenance Plan" (
    run_id, "Maintenance Proposal ID", "scheduled_start", "scheduled_end",
    "maintenance_team_id", status, incident_id
  )
  SELECT 
    v_run_id,
    mp.id,
    v_current_time + INTERVAL '2 hours',
    v_current_time + INTERVAL '6 hours',
    mp."Proposed Team",
    'planned',
    NULL
  FROM "Maintenance Proposal" mp
  WHERE mp.run_id = v_run_id AND mp.approval_status = 'pending'
  LIMIT 1;

  -- Calendar Einträge
  INSERT INTO "Calendar" (id, team_id, start, "end", title, kind, run_id, maintenance_plan_id)
  SELECT 
    'CAL-' || mp.id::TEXT,
    mp."Proposed Team",
    v_current_time + INTERVAL '2 hours',
    v_current_time + INTERVAL '6 hours',
    'Wartung: ' || mp."problem description",
    'maintenance',
    v_run_id,
    mp2.id
  FROM "Maintenance Proposal" mp
  JOIN "Maintenance Plan" mp2 ON mp2."Maintenance Proposal ID" = mp.id
  WHERE mp.run_id = v_run_id
  LIMIT 1;

  -- Team Position für ein Team in Bewegung
  INSERT INTO team_position (
    run_id, team_id, maintenance_plan_id,
    current_lat, current_lon,
    route_start_lat, route_start_lon,
    route_end_lat, route_end_lon,
    route_progress, transport_mode, speed_kmh,
    departed_at, estimated_arrival
  )
  SELECT 
    v_run_id,
    mt.id,
    mp.id,
    mt.lat + (d.latitude::DOUBLE PRECISION - mt.lat) * 0.3,
    mt.lon + (d."Longitude"::DOUBLE PRECISION - mt.lon) * 0.3,
    mt.lat,
    mt.lon,
    d.latitude::DOUBLE PRECISION,
    d."Longitude"::DOUBLE PRECISION,
    0.3,
    'car',
    80.0,
    v_current_time - INTERVAL '10 minutes',
    v_current_time + INTERVAL '20 minutes'
  FROM "Maintenance Plan" mp
  JOIN "Maintenance Team" mt ON mt.id = mp."maintenance_team_id"
  JOIN turbine_run_state trs ON trs.run_id = v_run_id AND trs.repair_status = 'in_progress'
  JOIN "Device" d ON d.id = trs.device_id
  WHERE mp.run_id = v_run_id AND mp.status = 'in_transit'
  LIMIT 1;

  -- 10. Event Log Historie
  INSERT INTO "Event Log" (run_id, simulation_id, incident_id, timestamp, type, payload, source, phase)
  VALUES
    (v_run_id, v_run_id, NULL, v_current_time - INTERVAL '2 hours', 'simulation_started', '{}'::JSONB, 'agent', 'detect'),
    (v_run_id, v_run_id, NULL, v_current_time - INTERVAL '1 hour 30 minutes', 'anomaly_detected', '{"type": "gearbox"}'::JSONB, 'agent', 'detect'),
    (v_run_id, v_run_id, NULL, v_current_time - INTERVAL '1 hour', 'case_created', '{"case_id": 1}'::JSONB, 'agent', 'diagnose'),
    (v_run_id, v_run_id, NULL, v_current_time - INTERVAL '30 minutes', 'proposal_created', '{"proposal_id": 1}'::JSONB, 'agent', 'decide'),
    (v_run_id, v_run_id, NULL, v_current_time - INTERVAL '10 minutes', 'plan_created', '{"plan_id": 1}'::JSONB, 'agent', 'plan');

END $$;


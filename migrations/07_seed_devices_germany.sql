-- 20 Turbinen/Geräte quer über Deutschland verteilt
-- Wird nur eingefügt, wenn noch keine Device mit name 'Turbine-01' existiert (idempotent).

INSERT INTO "Device" (name, description, "Device Type", latitude, "Longitude", country, "Position Description")
SELECT v.name, v.description, v."Device Type", v.latitude, v."Longitude", v.country, v."Position Description"
FROM (VALUES
  ('Turbine-01', 'Windturbine Hamburg', 'Windturbine Onshore', '53.5511', '9.9937', 'Deutschland', 'Hamburg'),
  ('Turbine-02', 'Windturbine Berlin', 'Windturbine Onshore', '52.5200', '13.4050', 'Deutschland', 'Berlin'),
  ('Turbine-03', 'Windturbine München', 'Windturbine Onshore', '48.1351', '11.5820', 'Deutschland', 'München'),
  ('Turbine-04', 'Windturbine Köln', 'Windturbine Onshore', '50.9375', '6.9603', 'Deutschland', 'Köln'),
  ('Turbine-05', 'Windturbine Dresden', 'Windturbine Onshore', '51.0504', '13.7373', 'Deutschland', 'Dresden'),
  ('Turbine-06', 'Windturbine Bremen', 'Windturbine Onshore', '53.0793', '8.8017', 'Deutschland', 'Bremen'),
  ('Turbine-07', 'Windturbine Hannover', 'Windturbine Onshore', '52.3759', '9.7320', 'Deutschland', 'Hannover'),
  ('Turbine-08', 'Windturbine Stuttgart', 'Windturbine Onshore', '48.7758', '9.1829', 'Deutschland', 'Stuttgart'),
  ('Turbine-09', 'Windturbine Düsseldorf', 'Windturbine Onshore', '51.2277', '6.7735', 'Deutschland', 'Düsseldorf'),
  ('Turbine-10', 'Windturbine Leipzig', 'Windturbine Onshore', '51.3397', '12.3731', 'Deutschland', 'Leipzig'),
  ('Turbine-11', 'Windturbine Frankfurt', 'Windturbine Onshore', '50.1109', '8.6821', 'Deutschland', 'Frankfurt am Main'),
  ('Turbine-12', 'Windturbine Nürnberg', 'Windturbine Onshore', '49.4521', '11.0767', 'Deutschland', 'Nürnberg'),
  ('Turbine-13', 'Windturbine Kiel', 'Windturbine Onshore', '54.3233', '10.1228', 'Deutschland', 'Kiel'),
  ('Turbine-14', 'Windturbine Magdeburg', 'Windturbine Onshore', '52.1205', '11.6276', 'Deutschland', 'Magdeburg'),
  ('Turbine-15', 'Windturbine Erfurt', 'Windturbine Onshore', '50.9787', '11.0328', 'Deutschland', 'Erfurt'),
  ('Turbine-16', 'Offshore Nordsee A', 'Windturbine Offshore', '54.3500', '6.8500', 'Deutschland', 'Nordsee'),
  ('Turbine-17', 'Offshore Nordsee B', 'Windturbine Offshore', '54.5500', '7.2000', 'Deutschland', 'Nordsee'),
  ('Turbine-18', 'Offshore Ostsee', 'Windturbine Offshore', '54.2500', '11.8000', 'Deutschland', 'Ostsee'),
  ('Turbine-19', 'Solar-Park Rheinland', 'Solar-Panel', '50.9000', '6.8500', 'Deutschland', 'Rheinland'),
  ('Turbine-20', 'Solar-Park Bayern', 'Solar-Panel', '48.8000', '11.2000', 'Deutschland', 'Bayern')
) AS v(name, description, "Device Type", latitude, "Longitude", country, "Position Description")
WHERE NOT EXISTS (SELECT 1 FROM "Device" WHERE name = 'Turbine-01');

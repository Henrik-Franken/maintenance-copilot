-- Einige Cell-Site-Devices für Telco-Demo (werden wie Turbinen in Device-Tabelle geführt)

-- Device: Spalten wie in 07 (name, description, latitude, Longitude, country)
INSERT INTO "Device" (name, description, "Device Type", latitude, "Longitude", country, "Position Description")
SELECT v.name, v.description, v."Device Type", v.latitude, v."Longitude", v.country, v."Position Description"
FROM (VALUES
  ('Cell-Site-BER-01', 'Cell Site Berlin Mitte', 'Cell Site', '52.5200', '13.4050', 'Deutschland', 'Berlin Urban'),
  ('Cell-Site-BER-02', 'Cell Site Berlin Charlottenburg', 'Cell Site', '52.5170', '13.2880', 'Deutschland', 'Berlin Urban'),
  ('Cell-Site-HAM-01', 'Cell Site Hamburg Zentrum', 'Cell Site', '53.5511', '9.9937', 'Deutschland', 'Hamburg Urban'),
  ('Cell-Site-MUC-01', 'Cell Site München Innenstadt', 'Cell Site', '48.1351', '11.5820', 'Deutschland', 'München Urban'),
  ('Cell-Site-KLN-01', 'Cell Site Köln Dom', 'Cell Site', '50.9413', '6.9583', 'Deutschland', 'Köln Urban')
) AS v(name, description, "Device Type", latitude, "Longitude", country, "Position Description")
WHERE NOT EXISTS (SELECT 1 FROM "Device" WHERE name = 'Cell-Site-BER-01');

-- Zusätzliche Cell-Sites für Telco-Industrie (mehr Zellen für Karte und Simulation)

INSERT INTO "Device" (name, description, "Device Type", latitude, "Longitude", country, "Position Description", industry_id)
SELECT v.name, v.description, v."Device Type", v.latitude, v."Longitude", v.country, v."Position Description", (SELECT id FROM industry WHERE code = 'telco' LIMIT 1)
FROM (VALUES
  ('Cell-Site-BER-03', 'Cell Site Berlin Friedrichshain', 'Cell Site', '52.5150', '13.4540', 'Deutschland', 'Berlin Urban'),
  ('Cell-Site-BER-04', 'Cell Site Berlin Kreuzberg', 'Cell Site', '52.4990', '13.4030', 'Deutschland', 'Berlin Urban'),
  ('Cell-Site-BER-05', 'Cell Site Berlin Prenzlauer Berg', 'Cell Site', '52.5390', '13.4220', 'Deutschland', 'Berlin Urban'),
  ('Cell-Site-HAM-02', 'Cell Site Hamburg St. Pauli', 'Cell Site', '53.5560', '9.9650', 'Deutschland', 'Hamburg Urban'),
  ('Cell-Site-HAM-03', 'Cell Site Hamburg Altona', 'Cell Site', '53.5520', '9.9350', 'Deutschland', 'Hamburg Urban'),
  ('Cell-Site-MUC-02', 'Cell Site München Schwabing', 'Cell Site', '48.1630', '11.5860', 'Deutschland', 'München Urban'),
  ('Cell-Site-MUC-03', 'Cell Site München Sendling', 'Cell Site', '48.1280', '11.5650', 'Deutschland', 'München Urban'),
  ('Cell-Site-KLN-02', 'Cell Site Köln Deutz', 'Cell Site', '50.9380', '6.9680', 'Deutschland', 'Köln Urban'),
  ('Cell-Site-FRA-01', 'Cell Site Frankfurt Innenstadt', 'Cell Site', '50.1109', '8.6821', 'Deutschland', 'Frankfurt Urban'),
  ('Cell-Site-FRA-02', 'Cell Site Frankfurt Sachsenhausen', 'Cell Site', '50.1020', '8.6920', 'Deutschland', 'Frankfurt Urban'),
  ('Cell-Site-DUS-01', 'Cell Site Düsseldorf Zentrum', 'Cell Site', '51.2277', '6.7735', 'Deutschland', 'Düsseldorf Urban'),
  ('Cell-Site-DUS-02', 'Cell Site Düsseldorf Altstadt', 'Cell Site', '51.2250', '6.7760', 'Deutschland', 'Düsseldorf Urban'),
  ('Cell-Site-STR-01', 'Cell Site Stuttgart Mitte', 'Cell Site', '48.7758', '9.1829', 'Deutschland', 'Stuttgart Urban'),
  ('Cell-Site-STR-02', 'Cell Site Stuttgart Bad Cannstatt', 'Cell Site', '48.8080', '9.2140', 'Deutschland', 'Stuttgart Urban'),
  ('Cell-Site-LEJ-01', 'Cell Site Leipzig Zentrum', 'Cell Site', '51.3397', '12.3731', 'Deutschland', 'Leipzig Urban'),
  ('Cell-Site-LEJ-02', 'Cell Site Leipzig Süd', 'Cell Site', '51.3200', '12.3900', 'Deutschland', 'Leipzig Urban'),
  ('Cell-Site-NUE-01', 'Cell Site Nürnberg Innenstadt', 'Cell Site', '49.4521', '11.0767', 'Deutschland', 'Nürnberg Urban'),
  ('Cell-Site-DRS-01', 'Cell Site Dresden Altstadt', 'Cell Site', '51.0504', '13.7373', 'Deutschland', 'Dresden Urban'),
  ('Cell-Site-DRS-02', 'Cell Site Dresden Neustadt', 'Cell Site', '51.0620', '13.7480', 'Deutschland', 'Dresden Urban'),
  ('Cell-Site-HAN-01', 'Cell Site Hannover Zentrum', 'Cell Site', '52.3759', '9.7320', 'Deutschland', 'Hannover Urban'),
  ('Cell-Site-HAN-02', 'Cell Site Hannover Nordstadt', 'Cell Site', '52.3920', '9.7180', 'Deutschland', 'Hannover Urban'),
  ('Cell-Site-BRE-01', 'Cell Site Bremen Innenstadt', 'Cell Site', '53.0793', '8.8017', 'Deutschland', 'Bremen Urban'),
  ('Cell-Site-KIE-01', 'Cell Site Kiel Zentrum', 'Cell Site', '54.3233', '10.1228', 'Deutschland', 'Kiel Urban'),
  ('Cell-Site-MAG-01', 'Cell Site Magdeburg Zentrum', 'Cell Site', '52.1205', '11.6276', 'Deutschland', 'Magdeburg Urban'),
  ('Cell-Site-ERF-01', 'Cell Site Erfurt Domplatz', 'Cell Site', '50.9787', '11.0328', 'Deutschland', 'Erfurt Urban'),
  ('Cell-Site-WUP-01', 'Cell Site Wuppertal Elberfeld', 'Cell Site', '51.2562', '7.1508', 'Deutschland', 'Wuppertal Urban'),
  ('Cell-Site-BON-01', 'Cell Site Bonn Zentrum', 'Cell Site', '50.7374', '7.0982', 'Deutschland', 'Bonn Urban'),
  ('Cell-Site-MAN-01', 'Cell Site Mannheim Quadrate', 'Cell Site', '49.4875', '8.4662', 'Deutschland', 'Mannheim Urban'),
  ('Cell-Site-KAR-01', 'Cell Site Karlsruhe Innenstadt', 'Cell Site', '49.0069', '8.4037', 'Deutschland', 'Karlsruhe Urban'),
  ('Cell-Site-FRE-01', 'Cell Site Freiburg Altstadt', 'Cell Site', '47.9959', '7.8522', 'Deutschland', 'Freiburg Urban')
) AS v(name, description, "Device Type", latitude, "Longitude", country, "Position Description")
WHERE NOT EXISTS (SELECT 1 FROM "Device" WHERE name = 'Cell-Site-BER-03');

import type { IndustryConfig } from './types';

export const energyConfig: IndustryConfig = {
  code: 'energy',
  name: 'Energy',
  icon: '⚡',
  primaryColor: '#10B981',
  assetLabel: 'Turbine',
  assetLabelPlural: 'Turbinen',
  telemetryParams: [
    { code: 'power', label: 'Leistung', unit: 'kW', color: '#3B82F6', normalMin: 800, normalMax: 1200 },
    { code: 'rpm', label: 'Drehzahl', unit: '1/min', color: '#10B981', normalMin: 1400, normalMax: 1600 },
    { code: 'vibration', label: 'Vibration', unit: 'mm/s', color: '#F59E0B', normalMin: 0, normalMax: 7, warningMax: 10, criticalMax: 15 },
    { code: 'temperature', label: 'Temperatur', unit: '°C', color: '#EF4444', normalMin: 40, normalMax: 70, warningMax: 80, criticalMax: 90 },
    { code: 'oil_pressure', label: 'Öldruck', unit: 'bar', color: '#6B7280' },
    { code: 'wind_speed', label: 'Wind', unit: 'm/s', color: '#8B5CF6' },
  ],
  kpiDefinitions: [
    { id: 'availability', label: 'Verfügbarkeit', unit: '%', targetValue: 98, compute: 'availability' },
    { id: 'avg_power', label: 'Ø Leistung', unit: 'kW', compute: 'avg_power' },
    { id: 'anomaly_count', label: 'Anomalien', compute: 'anomaly_count' },
  ],
  mapConfig: {
    defaultCenter: [51.2, 10.5],
    defaultZoom: 6,
    assetIconSize: [28, 28],
  },
  faultTypes: [
    { code: 'gearbox', label: 'Getriebedefekt' },
    { code: 'overtemp', label: 'Öl-Temperatur' },
    { code: 'sensor_drift', label: 'Sensor-Drift' },
  ],
};

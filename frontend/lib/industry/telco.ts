import type { IndustryConfig } from './types';

export const telcoConfig: IndustryConfig = {
  code: 'telco',
  name: 'Telco',
  icon: '📡',
  primaryColor: '#E20074',
  assetLabel: 'Cell Site',
  assetLabelPlural: 'Cell Sites',
  telemetryParams: [
    { code: 'vswr', label: 'VSWR', unit: 'ratio', color: '#3B82F6', normalMin: 1.0, normalMax: 1.3, warningMax: 1.5, criticalMax: 2.0 },
    { code: 'rsrp_avg', label: 'RSRP', unit: 'dBm', color: '#10B981', normalMin: -80, normalMax: 0, warningMin: -100, criticalMin: -110 },
    { code: 'cabinet_temp', label: 'Schrank-Temp.', unit: '°C', color: '#F59E0B', normalMin: 15, normalMax: 35, warningMax: 45, criticalMax: 55 },
    { code: 'dc_voltage', label: 'Gleichspannung', unit: 'V', color: '#6B7280' },
    { code: 'battery_soc_pct', label: 'Batterie SOC', unit: '%', color: '#8B5CF6' },
    { code: 'prb_utilization', label: 'PRB-Auslastung', unit: '%', color: '#EC4899' },
  ],
  kpiDefinitions: [
    { id: 'site_availability', label: 'Site-Verfügbarkeit', unit: '%', targetValue: 99.5, compute: 'availability' },
    { id: 'avg_rsrp', label: 'Ø RSRP', unit: 'dBm', compute: 'avg_rsrp' },
    { id: 'anomaly_count', label: 'Anomalien', compute: 'anomaly_count' },
  ],
  mapConfig: {
    defaultCenter: [52.52, 13.4],
    defaultZoom: 10,
    assetIconSize: [24, 24],
  },
  faultTypes: [
    { code: 'connector_corrosion', label: 'Connector-Korrosion' },
    { code: 'hvac_cascade', label: 'HVAC-Kaskade' },
    { code: 'power_failure_storm', label: 'Stromausfall' },
    { code: 'battery_eol', label: 'Batterie EOL' },
  ],
};

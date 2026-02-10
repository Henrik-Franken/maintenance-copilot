/** Branchen-Konfiguration für Multi-Industry UI. */

export interface TelemetryParamConfig {
  code: string;
  label: string;
  unit: string;
  color?: string;
  normalMin?: number;
  normalMax?: number;
  warningMin?: number;
  warningMax?: number;
  criticalMin?: number;
  criticalMax?: number;
}

export interface KPIDefinition {
  id: string;
  label: string;
  unit?: string;
  targetValue?: number;
  compute?: string;
}

export interface MapConfig {
  defaultCenter: [number, number];
  defaultZoom: number;
  assetIconUrl?: string;
  assetIconSize?: [number, number];
}

export interface IndustryConfig {
  code: string;
  name: string;
  icon: string;
  primaryColor: string;
  assetLabel: string;
  assetLabelPlural: string;
  telemetryParams: TelemetryParamConfig[];
  kpiDefinitions: KPIDefinition[];
  mapConfig: MapConfig;
  faultTypes: { code: string; label: string }[];
  thresholds?: Record<string, { normal: [number?, number?]; warning: [number?, number?]; critical: [number?, number?] }>;
  /** Wenn true: Branche in der UI ausgegraut und als „In Arbeit“ angezeigt, nicht wählbar. */
  comingSoon?: boolean;
}

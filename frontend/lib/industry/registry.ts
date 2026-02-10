import type { IndustryConfig } from './types';
import { energyConfig } from './energy';
import { telcoConfig } from './telco';
import { travelConfig } from './travel';

const registry: Record<string, IndustryConfig> = {
  energy: energyConfig,
  telco: telcoConfig,
  travel_logistics: travelConfig,
};

export function getIndustryConfig(code: string | null | undefined): IndustryConfig {
  if (code && registry[code]) return registry[code];
  return registry.energy;
}

export function getAvailableIndustries(): IndustryConfig[] {
  return [energyConfig, telcoConfig];
}

/** Branchen, die in der UI als „In Arbeit“ angezeigt werden (nicht wählbar). */
export function getComingSoonIndustries(): IndustryConfig[] {
  return [travelConfig];
}

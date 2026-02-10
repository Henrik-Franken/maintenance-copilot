import type { IndustryConfig } from './types';

/** Travel, Transport & Logistics – noch in Arbeit, in der UI ausgegraut. */
export const travelConfig: IndustryConfig = {
  code: 'travel_logistics',
  name: 'Travel, Transport & Logistics',
  icon: '🚚',
  primaryColor: '#6B7280',
  assetLabel: 'Asset',
  assetLabelPlural: 'Assets',
  telemetryParams: [],
  kpiDefinitions: [],
  mapConfig: {
    defaultCenter: [51.2, 10.5],
    defaultZoom: 6,
    assetIconSize: [28, 28],
  },
  faultTypes: [],
  comingSoon: true,
};

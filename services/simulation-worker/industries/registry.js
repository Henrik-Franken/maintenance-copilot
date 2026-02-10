/**
 * Industrie-Plugin-Registry. Gibt das passende Plugin für einen Industry-Code zurück.
 */

import energy from './energy.js';
import telco from './telco.js';

const pluginsByCode = {
  energy,
  telco,
};

/**
 * @param {string} industryCode - z.B. 'energy', 'telco'
 * @returns {Object} Plugin mit getFaultModels, calculateNormal, getThresholds, checkAnomaly
 */
export function getPlugin(industryCode) {
  const plugin = pluginsByCode[industryCode || 'energy'];
  return plugin || energy;
}

export { pluginsByCode };

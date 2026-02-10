/**
 * Basis-Interface für Industrie-Plugins.
 * Jedes Plugin liefert Fehlermodelle, Normalmodell und Schwellwerte für die Anomalie-Erkennung.
 */

/**
 * @typedef {Object} FaultModel
 * @property {string} name
 * @property {function(tick: number, progress: number, initialValues: Object, rng: function): Object} calculate
 */

/**
 * Gibt die Fehlermodelle für diese Industrie zurück (key = fault_mode code).
 * @returns {Record<string, FaultModel>}
 */
function getFaultModels() {
  throw new Error('getFaultModels() must be implemented by industry plugin');
}

/**
 * Berechnet Normalwerte (ohne Fehler) mit realistischen Schwankungen.
 * @param {Object} initialValues - Letzte Messwerte
 * @param {function(): number} rng - Zufallsgenerator (0..1)
 * @returns {Object} Neue Messwerte (konsistent mit turbine_measurements / asset_telemetry)
 */
function calculateNormal(initialValues, rng) {
  throw new Error('calculateNormal() must be implemented by industry plugin');
}

/**
 * Berechnet Messwerte bei aktivem Fehler.
 * @param {string} faultMode - Code des Fehlermodells
 * @param {number} tick
 * @param {number} progress - 0..1 Fortschritt des Fehlers
 * @param {Object} initialValues
 * @param {function(): number} rng
 * @returns {Object|null} Neue Messwerte oder null wenn faultMode unbekannt
 */
function calculateFault(faultMode, tick, progress, initialValues, rng) {
  const models = this.getFaultModels();
  const model = models[faultMode];
  if (!model) return null;
  return model.calculate(tick, progress, initialValues, rng);
}

/**
 * Schwellwerte für Anomalie-Erkennung (industrie-spezifisch).
 * @returns {{ [key: string]: { warning?: number, critical?: number } }}
 */
function getThresholds() {
  throw new Error('getThresholds() must be implemented by industry plugin');
}

/**
 * Prüft ob aktuelle Werte eine Anomalie auslösen und gibt event_type + severity zurück.
 * @param {Object} values - Aktuelle Messwerte
 * @returns {{ event_type: string, severity: 'low'|'medium'|'high' }|null}
 */
function checkAnomaly(values) {
  const thresholds = this.getThresholds();
  if (values.vibration > (thresholds.vibration?.critical ?? 10)) {
    return { event_type: 'Vibration Anomaly', severity: values.vibration > 15 ? 'high' : 'medium' };
  }
  if (values.temperature > (thresholds.temperature?.critical ?? 80)) {
    return { event_type: 'Oil Temperature Spike', severity: 'medium' };
  }
  if (values.power != null && values.power < (thresholds.power?.critical ?? 500)) {
    return { event_type: 'Power Output Drop', severity: 'low' };
  }
  return null;
}

module.exports = {
  getFaultModels,
  calculateNormal,
  calculateFault,
  getThresholds,
  checkAnomaly,
};

/**
 * Energy-Plugin: Windturbinen – Normalmodell und Fehlermodelle (gearbox, overtemp, sensor_drift).
 */

const faultModels = {
  gearbox: {
    name: 'gearbox',
    calculate: (tick, progress, initialValues, rng) => {
      const vibrationIncrease = 0.05 * progress;
      const powerDecrease = 0.02 * progress;
      const rpmDecrease = 0.01 * progress;
      return {
        vibration: (initialValues.vibration || 5.0) * (1 + vibrationIncrease),
        power: (initialValues.power || 1000.0) * (1 - powerDecrease),
        rpm: (initialValues.rpm || 1500.0) * (1 - rpmDecrease),
        temperature: (initialValues.temperature || 60.0) + (progress * 5),
        oil_pressure: initialValues.oil_pressure ?? 50.0,
        wind_speed: initialValues.wind_speed ?? 10.0,
      };
    },
  },
  overtemp: {
    name: 'overtemp',
    calculate: (tick, progress, initialValues, rng) => {
      const tempIncrease = progress * 20;
      const temp = (initialValues.temperature || 60.0) + tempIncrease;
      const powerReduction = temp > 80 ? (temp - 80) * 0.05 : 0;
      return {
        temperature: temp,
        power: (initialValues.power || 1000.0) * (1 - powerReduction),
        rpm: initialValues.rpm || 1500.0,
        vibration: initialValues.vibration || 5.0,
        oil_pressure: initialValues.oil_pressure ?? 50.0,
        wind_speed: initialValues.wind_speed ?? 10.0,
      };
    },
  },
  sensor_drift: {
    name: 'sensor_drift',
    calculate: (tick, progress, initialValues, rng) => {
      const drift = progress * 0.1;
      const driftDirection = rng() > 0.5 ? 1 : -1;
      return {
        power: (initialValues.power || 1000.0) * (1 + drift * driftDirection),
        rpm: (initialValues.rpm || 1500.0) * (1 + drift * driftDirection * 0.5),
        vibration: (initialValues.vibration || 5.0) * (1 + drift * driftDirection * 0.3),
        temperature: (initialValues.temperature || 60.0) * (1 + drift * driftDirection * 0.2),
        oil_pressure: (initialValues.oil_pressure || 50.0) * (1 + drift * driftDirection * 0.2),
        wind_speed: (initialValues.wind_speed || 10.0) * (1 + drift * driftDirection * 0.1),
      };
    },
  },
};

function getFaultModels() {
  return faultModels;
}

function calculateNormal(initialValues, rng) {
  return {
    power: (initialValues.power || 1000.0) + (rng() * 200 - 100),
    rpm: (initialValues.rpm || 1500.0) + (rng() * 100 - 50),
    vibration: (initialValues.vibration || 5.0) + (rng() * 2 - 1),
    temperature: (initialValues.temperature || 60.0) + (rng() * 10 - 5),
    oil_pressure: (initialValues.oil_pressure || 50.0) + (rng() * 10 - 5),
    wind_speed: (initialValues.wind_speed || 10.0) + (rng() * 5 - 2.5),
  };
}

function getThresholds() {
  return {
    vibration: { warning: 7, critical: 10 },
    temperature: { warning: 70, critical: 80 },
    power: { critical: 500 },
  };
}

function checkAnomaly(values) {
  const t = getThresholds();
  if (values.vibration > (t.vibration?.critical ?? 10)) {
    return { event_type: 'Vibration Anomaly', severity: values.vibration > 15 ? 'high' : 'medium' };
  }
  if (values.temperature > (t.temperature?.critical ?? 80)) {
    return { event_type: 'Oil Temperature Spike', severity: 'medium' };
  }
  if (values.power != null && values.power < (t.power?.critical ?? 500)) {
    return { event_type: 'Power Output Drop', severity: 'low' };
  }
  return null;
}

export default {
  code: 'energy',
  getFaultModels,
  calculateNormal,
  getThresholds,
  checkAnomaly,
};

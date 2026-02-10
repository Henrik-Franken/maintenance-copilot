/**
 * Telco-Plugin: Cell Sites – Fehlermodelle connector_corrosion, hvac_cascade, power_failure, battery_eol.
 * Telemetrie wird in turbine_measurements.measurements (JSONB) abgelegt; feste Spalten für Kompatibilität mit 0 gefüllt.
 */

const faultModels = {
  connector_corrosion: {
    name: 'connector_corrosion',
    calculate: (tick, progress, initialValues, rng) => {
      const vswrBase = initialValues.vswr ?? 1.15;
      const vswr = vswrBase + progress * 1.15;
      const pim = (initialValues.pim ?? -155) - progress * 40;
      return {
        power: 0,
        rpm: 0,
        vibration: 0,
        temperature: initialValues.cabinet_temp ?? 24,
        oil_pressure: 0,
        wind_speed: 0,
        measurements: {
          vswr: Math.min(vswr, 2.5),
          rsrp_avg: (initialValues.rsrp_avg ?? -72) - progress * 15,
          prb_utilization: initialValues.prb_utilization ?? 38,
          pim: Math.max(pim, -120),
          cabinet_temp: (initialValues.cabinet_temp ?? 24) + progress * 5,
          dc_voltage: initialValues.dc_voltage ?? -53.8,
        },
      };
    },
  },
  hvac_cascade: {
    name: 'hvac_cascade',
    calculate: (tick, progress, initialValues, rng) => {
      const temp = (initialValues.cabinet_temp ?? 24) + progress * 25;
      return {
        power: 0,
        rpm: 0,
        vibration: 0,
        temperature: temp,
        oil_pressure: 0,
        wind_speed: 0,
        measurements: {
          cabinet_temp: temp,
          vswr: initialValues.vswr ?? 1.15,
          rsrp_avg: initialValues.rsrp_avg ?? -72,
          dc_voltage: (initialValues.dc_voltage ?? -53.8) - (temp > 40 ? 2 : 0),
        },
      };
    },
  },
  power_failure_storm: {
    name: 'power_failure_storm',
    calculate: (tick, progress, initialValues, rng) => {
      const voltage = (initialValues.dc_voltage ?? -53.8) - progress * 12;
      return {
        power: 0,
        rpm: 0,
        vibration: 0,
        temperature: initialValues.cabinet_temp ?? 24,
        oil_pressure: 0,
        wind_speed: 0,
        measurements: {
          dc_voltage: Math.max(voltage, -48),
          battery_soc_pct: Math.max(0, (1 - progress) * 100),
          rectifier_load_pct: progress < 0.5 ? 0 : 100,
        },
      };
    },
  },
  battery_eol: {
    name: 'battery_eol',
    calculate: (tick, progress, initialValues, rng) => {
      const capacityPct = 100 - progress * 30;
      return {
        power: 0,
        rpm: 0,
        vibration: 0,
        temperature: (initialValues.cabinet_temp ?? 24) + 2,
        oil_pressure: 0,
        wind_speed: 0,
        measurements: {
          battery_soc_pct: capacityPct,
          dc_voltage: (initialValues.dc_voltage ?? -53.8) - progress * 0.5,
          cabinet_temp: (initialValues.cabinet_temp ?? 24) + progress * 3,
        },
      };
    },
  },
};

function getFaultModels() {
  return faultModels;
}

function calculateNormal(initialValues, rng) {
  const base = {
    vswr: 1.1 + rng() * 0.2,
    rsrp_avg: -75 + rng() * 10,
    prb_utilization: 30 + rng() * 40,
    cabinet_temp: 22 + rng() * 8,
    dc_voltage: -54 + rng() * 2,
    battery_soc_pct: 95 + rng() * 5,
  };
  return {
    power: 0,
    rpm: 0,
    vibration: 0,
    temperature: base.cabinet_temp,
    oil_pressure: 0,
    wind_speed: 0,
    measurements: base,
  };
}

function getThresholds() {
  return {
    vibration: { critical: 10 },
    temperature: { warning: 35, critical: 40 },
    power: { critical: 500 },
  };
}

function checkAnomaly(values) {
  const temp = values.temperature ?? values.measurements?.cabinet_temp;
  if (temp > 40) return { event_type: 'Cabinet Overtemperature', severity: 'high' };
  if (temp > 35) return { event_type: 'Cabinet Temperature Warning', severity: 'medium' };
  const vswr = values.measurements?.vswr;
  if (vswr != null && vswr > 1.5) return { event_type: 'VSWR Anomaly', severity: vswr > 1.8 ? 'high' : 'medium' };
  const voltage = values.measurements?.dc_voltage;
  if (voltage != null && voltage > -46) return { event_type: 'DC Voltage Low', severity: 'medium' };
  return null;
}

export default {
  code: 'telco',
  getFaultModels,
  calculateNormal,
  getThresholds,
  checkAnomaly,
};

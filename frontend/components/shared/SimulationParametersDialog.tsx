'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { useTranslation } from '@/hooks/useTranslation';
import { useIndustryConfig } from '@/lib/industry';
import CompanyLogo from '@/components/shared/CompanyLogo';
import SettingsIcon from '@/components/shared/SettingsIcon';
import { getHealth, type HealthStatus } from '@/lib/api/client';
import type { Device } from '@/lib/types';

interface SimulationParameters {
  intensity: number;
  tick_interval_ms: number;
  simulated_time_per_tick: string;
  time_speed_mode: 'fast' | 'slow';
  affected_turbines: number[];
  fault_probabilities: Record<string, number>;
}

interface SimulationParametersDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (params: SimulationParameters) => void;
  devices: Device[];
  /** Modus der Simulation (agentic_only benötigt laufende Agenten) */
  mode?: 'comparison' | 'agentic_only';
}

export default function SimulationParametersDialog({
  open,
  onClose,
  onConfirm,
  devices,
  mode = 'agentic_only',
}: SimulationParametersDialogProps) {
  const { t } = useTranslation();
  const config = useIndustryConfig();
  const defaultFaultProbs = useMemo(
    () =>
      Object.fromEntries(
        config.faultTypes.map((f) => [f.code, config.faultTypes.length > 0 ? 1 / config.faultTypes.length : 0.2])
      ),
    [config.faultTypes]
  );
  const defaultParams = useMemo(
    (): SimulationParameters => ({
      intensity: 1.0,
      tick_interval_ms: 1000,
      simulated_time_per_tick: '1 minute',
      time_speed_mode: 'fast',
      affected_turbines: devices.map((d) => Number(d.id)).filter((id) => !isNaN(id)),
      fault_probabilities: { ...defaultFaultProbs },
    }),
    [devices, defaultFaultProbs]
  );
  const [showAdvanced, setShowAdvanced] = useState(true);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [params, setParams] = useState<SimulationParameters>(() => defaultParams);

  // Aktualisiere affected_turbines wenn devices sich ändern; fault_probabilities wenn Industry wechselt
  useEffect(() => {
    if (devices.length > 0) {
      setParams((prev) => ({
        ...prev,
        affected_turbines: devices.map((d) => Number(d.id)).filter((id) => !isNaN(id)),
      }));
    }
  }, [devices]);

  useEffect(() => {
    setParams((prev) => ({
      ...prev,
      fault_probabilities: { ...defaultFaultProbs },
    }));
  }, [config.code]);

  const prevOpenRef = useRef(false);
  // Beim Öffnen: Health prüfen und Parameter auf Defaults zurücksetzen (inkl. Advanced)
  useEffect(() => {
    if (!open) {
      setHealth(null);
      prevOpenRef.current = false;
      return;
    }
    const justOpened = !prevOpenRef.current;
    prevOpenRef.current = true;
    if (justOpened) {
      setParams({ ...defaultParams });
    }
    let cancelled = false;
    getHealth().then((h) => {
      if (!cancelled) setHealth(h);
    }).catch(() => {
      if (!cancelled) setHealth({ ok: false, db: false, agents: false });
    });
    return () => { cancelled = true; };
  }, [open, defaultParams]);

  if (!open) return null;

  const agentsRequired = mode === 'agentic_only';
  const canStart = health !== null && health.db && (!agentsRequired || health.agents);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm(params);
  };


  return (
    <div className="fixed inset-0 bg-white bg-opacity-95 flex items-center justify-center z-50 p-8">
      {/* Settings Icon oben links im Overlay */}
      <div className="absolute top-4 left-4 z-10">
        <SettingsIcon />
      </div>
      
      {/* Logo oben rechts im Overlay */}
      <div className="absolute top-4 right-4 z-10">
        <CompanyLogo />
      </div>
      
      <div className="bg-white rounded-lg shadow-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto border-2 border-gray-200">
        <div className="p-8">
          {/* Header */}
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-black">
              {t('landing.simulationParameters')}
            </h2>
          </div>

          {/* Qualitätsprüfung vor dem Start */}
          <div className="mb-6 p-4 rounded-lg border-2 border-gray-200 bg-gray-50">
            <h3 className="text-sm font-semibold text-black mb-2">{t('landing.preflightTitle')}</h3>
            <p className="text-xs text-gray-600 mb-3">{t('landing.preflightHint')}</p>
            <div className="flex flex-wrap gap-4">
              <span className="inline-flex items-center gap-1.5 text-sm">
                {health?.db === true ? (
                  <span className="text-green-600" aria-hidden>✓</span>
                ) : health?.db === false ? (
                  <span className="text-red-600" aria-hidden>✗</span>
                ) : (
                  <span className="text-gray-400" aria-hidden>…</span>
                )}
                {t('landing.preflightDb')}
              </span>
              <span className="inline-flex items-center gap-1.5 text-sm">
                {health?.agents === true ? (
                  <span className="text-green-600" aria-hidden>✓</span>
                ) : health?.agents === false ? (
                  <span className="text-red-600" aria-hidden>✗</span>
                ) : (
                  <span className="text-gray-400" aria-hidden>…</span>
                )}
                {t('landing.preflightAgents')}
              </span>
            </div>
            {agentsRequired && health?.agents === false && (
              <p className="mt-2 text-sm text-amber-700 bg-amber-50 rounded p-2">
                {t('landing.preflightAgentsDown')}
              </p>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Einfache Einstellungen */}
            <div className="border-2 border-gray-200 rounded-lg p-4 space-y-6">
              <h3 className="text-lg font-semibold text-black">
                {t('landing.basicSettings')}
              </h3>
              
              {/* Intensität */}
              <div>
                <label className="block text-sm font-semibold text-black mb-2">
                  {t('landing.intensity')}
                </label>
                <input
                  type="number"
                  min="0.1"
                  max="2.0"
                  step="0.1"
                  value={params.intensity}
                  onChange={(e) =>
                    setParams(prev => ({
                      ...prev,
                      intensity: parseFloat(e.target.value) || 1.0,
                    }))
                  }
                  className="w-full py-3 px-4 border-2 border-gray-300 rounded-lg bg-white text-black focus:border-primary focus:outline-none"
                />
                <p className="text-xs text-gray-600 mt-1">
                  {t('landing.intensityHint')}
                </p>
              </div>

              {/* Zeit-Geschwindigkeitsmodus */}
              <div>
                <label className="block text-sm font-semibold text-black mb-2">
                  {t('landing.timeSpeedMode')}
                </label>
                <div className="flex gap-4">
                  <button
                    type="button"
                    onClick={() =>
                      setParams(prev => ({ ...prev, time_speed_mode: 'fast' }))
                    }
                    className={`flex-1 py-3 px-4 rounded-lg border-2 transition-colors ${
                      params.time_speed_mode === 'fast'
                        ? 'bg-primary text-text-inverse border-primary'
                        : 'bg-white text-black border-gray-300 hover:border-primary'
                    }`}
                  >
                    {t('landing.fast')}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setParams(prev => ({ ...prev, time_speed_mode: 'slow' }))
                    }
                    className={`flex-1 py-3 px-4 rounded-lg border-2 transition-colors ${
                      params.time_speed_mode === 'slow'
                        ? 'bg-primary text-text-inverse border-primary'
                        : 'bg-white text-black border-gray-300 hover:border-primary'
                    }`}
                  >
                    {t('landing.slow')}
                  </button>
                </div>
              </div>
            </div>

            {/* Erweiterte Einstellungen */}
            <div className="border-2 border-gray-200 rounded-lg p-4">
              <button
                type="button"
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="w-full flex items-center justify-between text-lg font-semibold text-black mb-4"
              >
                <span>{t('landing.advancedSettings')}</span>
                <span className="text-2xl">{showAdvanced ? '−' : '+'}</span>
              </button>

              {showAdvanced && (
                <div className="space-y-6">
                  {/* Tick-Intervall */}
                  <div>
                    <label className="block text-sm font-semibold text-black mb-2">
                      {t('landing.tickInterval')} (ms)
                    </label>
                    <input
                      type="number"
                      min="100"
                      max="10000"
                      step="100"
                      value={params.tick_interval_ms}
                      onChange={(e) =>
                        setParams(prev => ({
                          ...prev,
                          tick_interval_ms: parseInt(e.target.value, 10) || 1000,
                        }))
                      }
                      className="w-full py-3 px-4 border-2 border-gray-300 rounded-lg bg-white text-black focus:border-primary focus:outline-none"
                    />
                    <p className="text-xs text-gray-600 mt-1">
                      {t('landing.tickIntervalHint')}
                    </p>
                  </div>

                  {/* Simulierte Zeit pro Tick */}
                  <div>
                    <label className="block text-sm font-semibold text-black mb-2">
                      {t('landing.simulatedTimePerTick')}
                    </label>
                    <select
                      value={params.simulated_time_per_tick}
                      onChange={(e) =>
                        setParams(prev => ({
                          ...prev,
                          simulated_time_per_tick: e.target.value,
                        }))
                      }
                      className="w-full py-3 px-4 border-2 border-gray-300 rounded-lg bg-white text-black focus:border-primary focus:outline-none"
                    >
                      <option value="1 second">1 Sekunde</option>
                      <option value="1 minute">1 Minute</option>
                      <option value="5 minutes">5 Minuten</option>
                      <option value="10 minutes">10 Minuten</option>
                      <option value="1 hour">1 Stunde</option>
                    </select>
                  </div>

                  {/* Fehlerwahrscheinlichkeiten (industry-spezifisch aus config.faultTypes) */}
                  <div>
                    <label className="block text-sm font-semibold text-black mb-2">
                      {t('landing.faultProbabilities')}
                    </label>
                    <div className="space-y-3">
                      {config.faultTypes.map((f) => (
                        <div key={f.code}>
                          <label className="block text-sm text-gray-700 mb-1">
                            {f.label} (0.0 - 1.0)
                          </label>
                          <input
                            type="number"
                            min="0"
                            max="1"
                            step="0.01"
                            value={params.fault_probabilities[f.code] ?? 0}
                            onChange={(e) =>
                              setParams((prev) => ({
                                ...prev,
                                fault_probabilities: {
                                  ...prev.fault_probabilities,
                                  [f.code]: parseFloat(e.target.value) || 0,
                                },
                              }))
                            }
                            className="w-full py-3 px-4 border-2 border-gray-300 rounded-lg bg-white text-black focus:border-primary focus:outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Buttons */}
            <div className="flex gap-4 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-4 px-6 bg-gray-200 text-black font-semibold rounded-lg hover:bg-gray-300 transition-colors"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                disabled={!canStart}
                className="flex-1 py-4 px-6 bg-primary text-text-inverse font-semibold rounded-lg hover:bg-primary-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {t('landing.startSimulation')}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}


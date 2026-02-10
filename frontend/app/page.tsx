'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { getScenarios, createScenarioRun, getScenarioRuns, getDevices, getIndustries } from '@/lib/api/client';
import { useTranslation } from '@/hooks/useTranslation';
import { useIndustry, getComingSoonIndustries } from '@/lib/industry';
import SimulationParametersDialog from '@/components/shared/SimulationParametersDialog';
import type { Scenario, Device } from '@/lib/types';

function getScenarioField(scenario: any, fieldName: string, alternatives: string[] = []): any {
  const allNames = [fieldName, ...alternatives];
  for (const name of allNames) {
    if (scenario[name] !== undefined && scenario[name] !== null) {
      return scenario[name];
    }
  }
  return undefined;
}

type IndustryOption = { id: number; code: string; name: string };

export default function LandingPage() {
  const router = useRouter();
  const { t, language } = useTranslation();
  const { setIndustryCode, availableIndustries } = useIndustry();
  const [industries, setIndustries] = useState<IndustryOption[]>([]);
  const [selectedIndustryId, setSelectedIndustryId] = useState<number | null>(null);
  const [mode, setMode] = useState<'comparison' | 'agentic_only'>('comparison');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showParametersDialog, setShowParametersDialog] = useState(false);
  const [devices, setDevices] = useState<Device[]>([]);
  const [runningRunId, setRunningRunId] = useState<number | null>(null);

  useEffect(() => {
    loadIndustries();
  }, []);

  const refreshRunningRun = () => {
    getScenarioRuns()
      .then((runs) => {
        const running = runs.find((r) => r.status === 'running');
        setRunningRunId(running?.run_id ?? null);
      })
      .catch(() => {});
  };

  useEffect(() => {
    refreshRunningRun();
    const interval = setInterval(refreshRunningRun, 8000);
    return () => clearInterval(interval);
  }, []);

  const selectedIndustryCode =
    selectedIndustryId != null
      ? (industries.find((i: IndustryOption) => i.id === selectedIndustryId)?.code) ?? undefined
      : undefined;

  useEffect(() => {
    if (industries.length === 0) return;
    loadDevices(selectedIndustryCode ?? undefined);
  }, [selectedIndustryId, selectedIndustryCode, industries.length]);

  const loadIndustries = async () => {
    try {
      const data = await getIndustries();
      const list = Array.isArray(data) ? data : [];
      setIndustries(list);
      if (list.length > 0 && selectedIndustryId == null) {
        setSelectedIndustryId(list[0].id);
        setIndustryCode(list[0].code);
      }
    } catch {
      setIndustries([]);
    }
  };

  const loadDevices = async (industryCode?: string | null) => {
    try {
      const data = await getDevices(industryCode);
      setDevices(data);
    } catch (err) {
      console.error('Error loading devices:', err);
    }
  };

  const handleStartClick = () => {
    if (selectedIndustryId == null) {
      setError(t('landing.selectIndustry'));
      return;
    }
    setError(null);
    setShowParametersDialog(true);
  };

  const handleStart = async (params: {
    intensity: number;
    tick_interval_ms: number;
    simulated_time_per_tick: string;
    time_speed_mode: 'fast' | 'slow';
    affected_turbines: number[];
    fault_probabilities: Record<string, number>;
  }) => {
    if (selectedIndustryId == null) {
      setError(t('landing.selectIndustry'));
      return;
    }

    setLoading(true);
    setError(null);
    setShowParametersDialog(false);

    try {
      const allScenarios = await getScenarios();
      const industryIdNum = Number(selectedIndustryId);
      const forIndustry = allScenarios.filter((s) => {
        const sid = getScenarioField(s, 'industry_id', ['Industry ID']);
        const sidNum = sid != null && sid !== '' ? Number(sid) : NaN;
        return Number.isFinite(sidNum) && sidNum === industryIdNum;
      });
      const scenarioToUse = forIndustry.length > 0 ? forIndustry[0] : allScenarios[0] ?? null;
      if (!scenarioToUse) {
        setError(t('landing.noScenariosShort'));
        return;
      }

      const scenarioId = Number(getScenarioField(scenarioToUse, 'Scenario id', ['scenario_id', 'id', 'scenarioId']));
      if (!Number.isFinite(scenarioId)) {
        setError(t('errors.loadScenariosError'));
        return;
      }

      const seed = (scenarioToUse as any).default_seed ?? undefined;

      const run = await createScenarioRun({
        scenario_id: scenarioId,
        industry_id: selectedIndustryId,
        mode,
        seed,
        intensity: params.intensity,
        tick_interval_ms: params.tick_interval_ms,
        simulated_time_per_tick: params.simulated_time_per_tick,
        time_speed_mode: params.time_speed_mode,
        affected_turbines: params.affected_turbines,
        fault_probabilities: params.fault_probabilities,
        params: {},
        language: language === 'de' || language === 'en' ? language : 'de',
      });

      setRunningRunId(run.run_id);
      router.push(`/simulation?runId=${run.run_id}`);
    } catch (err: any) {
      setError(err.message || t('errors.startSimulationError'));
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full flex flex-col items-center justify-center py-8 sm:py-12">
      <div className="w-full max-w-2xl space-y-8 px-2">
        {runningRunId != null && (
          <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-4 text-center shadow-sm">
            <p className="font-medium">{t('landing.runInProgress')}</p>
            <Link href={`/simulation?runId=${runningRunId}`} className="text-[var(--primary)] font-medium underline mt-2 inline-block hover:no-underline focus:outline-none focus:ring-2 focus:ring-[var(--primary)] focus:ring-offset-2 rounded">
              {t('landing.goToSimulation')}
            </Link>
          </div>
        )}

        <div className="text-center space-y-3">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)]">
            {t('landing.title')}
          </h1>
          <p className="text-lg text-[var(--text-secondary)] max-w-xl mx-auto">
            {t('landing.subtitle')}
          </p>
        </div>

        <div className="bg-white border border-[var(--border)] rounded-xl p-6 sm:p-8 space-y-6 shadow-md">
          {/* Branche */}
          {(industries.length > 0 || getComingSoonIndustries().length > 0) && (
            <div>
              <label className="block text-sm font-semibold text-[var(--text-primary)] mb-2">
                {t('landing.industry')}
              </label>
              <div className="flex gap-3 flex-wrap items-stretch">
                {industries.map((ind) => {
                  const cfg = availableIndustries.find((c) => c.code === ind.code);
                  const isSelected = selectedIndustryId === ind.id;
                  return (
                    <button
                      key={ind.id}
                      type="button"
                      onClick={() => {
                        setSelectedIndustryId(ind.id);
                        setIndustryCode(ind.code);
                      }}
                      className={`flex-1 min-w-[120px] py-3 px-4 rounded-lg border-2 transition-all duration-200 flex items-center justify-center gap-2 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[var(--primary)] ${
                        isSelected
                          ? 'border-current text-white shadow-sm'
                          : 'border-[var(--border-dark)] text-[var(--text-secondary)] hover:border-[var(--gray-400)] hover:bg-[var(--background-tertiary)]'
                      }`}
                      style={isSelected && cfg ? { backgroundColor: cfg.primaryColor, borderColor: cfg.primaryColor } : undefined}
                    >
                      <span>{cfg?.icon ?? ind.name[0]}</span>
                      <span>{ind.name}</span>
                    </button>
                  );
                })}
                {getComingSoonIndustries().map((cfg) => (
                  <div
                    key={cfg.code}
                    className="flex-1 min-w-[120px] py-3 px-4 rounded-lg border-2 border-[var(--border-dark)] bg-[var(--background-tertiary)] opacity-60 cursor-not-allowed flex flex-col items-center justify-center gap-1.5"
                    title={t('landing.comingSoonTitle')}
                  >
                    <span className="flex items-center gap-2">
                      <span>{cfg.icon}</span>
                      <span className="text-[var(--text-secondary)] text-sm text-center">{cfg.name}</span>
                    </span>
                    <span className="text-xs font-medium text-[var(--text-secondary)] bg-[var(--border)] px-2 py-0.5 rounded">
                      {t('landing.comingSoon')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Demo Modus Auswahl */}
          <div>
            <label className="block text-sm font-semibold text-[var(--text-primary)] mb-2">
              {t('landing.demoMode')}
            </label>
            <div className="flex gap-3 sm:gap-4">
              <button
                onClick={() => setMode('comparison')}
                className={`flex-1 py-3 px-4 rounded-lg border-2 transition-all duration-200 font-medium focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[var(--primary)] ${
                  mode === 'comparison'
                    ? 'bg-[var(--primary)] text-white border-[var(--primary)] shadow-sm'
                    : 'bg-white text-[var(--text-primary)] border-[var(--border-dark)] hover:border-[var(--primary)]'
                }`}
              >
                {t('landing.comparison')}
              </button>
              <button
                onClick={() => setMode('agentic_only')}
                className={`flex-1 py-3 px-4 rounded-lg border-2 transition-all duration-200 font-medium focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[var(--primary)] ${
                  mode === 'agentic_only'
                    ? 'bg-[var(--primary)] text-white border-[var(--primary)] shadow-sm'
                    : 'bg-white text-[var(--text-primary)] border-[var(--border-dark)] hover:border-[var(--primary)]'
                }`}
              >
                {t('landing.agenticOnly')}
              </button>
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-800 py-3 px-4 rounded-lg">
              <p>{error}</p>
            </div>
          )}

          <button
            onClick={handleStartClick}
            disabled={loading || selectedIndustryId == null}
            className="w-full py-4 px-6 bg-[var(--primary)] text-white font-semibold rounded-lg hover:bg-[var(--primary-hover)] transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--primary)] focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
          >
            {loading ? t('landing.startingSimulation') : t('landing.startSimulation')}
          </button>
        </div>

        <div className="text-center text-sm text-[var(--text-tertiary)]">
          <p>{t('landing.demoDisclaimer')}</p>
        </div>
      </div>

      <SimulationParametersDialog
        open={showParametersDialog}
        onClose={() => setShowParametersDialog(false)}
        onConfirm={handleStart}
        devices={devices}
        mode={mode}
      />
    </div>
  );
}

'use client';

import { useState, useEffect } from 'react';
import { useTranslation } from '@/hooks/useTranslation';
import ActivityLog from '@/components/simulation/ActivityLog';

interface WhatHappensNowProps {
  runId: number;
  onDeviceClick?: (deviceId: number) => void;
}

interface StepItem {
  agent?: string;
  step?: string;
  ts?: string;
}

export default function WhatHappensNow({ runId, onDeviceClick }: WhatHappensNowProps) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<{ current_agent?: string }>({});
  const [steps, setSteps] = useState<StepItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const fetchStatus = async () => {
      try {
        const base = typeof window !== 'undefined' ? window.location.origin : '';
        const res = await fetch(`${base}/api/agents/status`);
        const data = await res.json();
        const lastState = data.last_state || {};
        const stepsArr = Array.isArray(data.steps) ? data.steps : [];
        if (!cancelled) {
          setStatus(lastState);
          setSteps(stepsArr);
        }
      } catch {
        if (!cancelled) setStatus({});
        if (!cancelled) setSteps([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchStatus();
    const interval = setInterval(fetchStatus, 3000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [runId]);

  const currentAgent = status.current_agent;
  const lastStep = steps.length > 0 ? steps[steps.length - 1] : null;
  const currentStepAgent = currentAgent || lastStep?.agent;
  const stepLabel = (agent: string | undefined) => {
    if (!agent) return '';
    const key = `agentReasoning.step${agent.charAt(0).toUpperCase()}${agent.slice(1)}` as 'agentReasoning.stepWatchdog' | 'agentReasoning.stepPlanner' | 'agentReasoning.stepProcurement';
    return t(key);
  };
  const currentStepDescription = lastStep ? stepLabel(lastStep.agent) || lastStep.step : (currentStepAgent ? stepLabel(currentStepAgent) : '');

  return (
    <div className="bg-white border border-[var(--border)] rounded-xl shadow-[var(--shadow-md)] p-6">
      <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-4">{t('simulation.whatHappensNow')}</h3>

      <div className="mb-4 p-4 rounded-xl border-2 border-[var(--primary)]/50 bg-[var(--primary)]/10">
        {loading ? (
          <p className="text-sm text-[var(--text-tertiary)]">{t('agentReasoning.loadingStatus')}</p>
        ) : (
          <>
            <div className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wide mb-1">
              {t('agentReasoning.currentStep')}
            </div>
            <div className="text-lg font-semibold text-[var(--primary)]">
              {currentStepAgent ? (t(`agentReasoning.${currentStepAgent}` as 'agentReasoning.watchdog') || currentStepAgent) : '—'}
            </div>
            {currentStepDescription && (
              <div className="text-sm text-[var(--text-secondary)] mt-1">{currentStepDescription}</div>
            )}
            {steps.length > 0 && (
              <div className="text-xs text-[var(--text-tertiary)] mt-1">{t('agentReasoning.stepsCount', { n: steps.length })}</div>
            )}
          </>
        )}
      </div>

      <div>
        <div className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wide mb-2">Live-Ticker</div>
        <div className="rounded-lg border border-[var(--border)] bg-[var(--background-tertiary)] overflow-hidden">
          <ActivityLog
            runId={runId}
            onDeviceClick={onDeviceClick}
            hideTitle
            maxItems={3}
            compact
          />
        </div>
      </div>
    </div>
  );
}

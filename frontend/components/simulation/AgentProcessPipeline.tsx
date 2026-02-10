'use client';

import { useState, useEffect } from 'react';
import { useTranslation } from '@/hooks/useTranslation';

interface AgentProcessPipelineProps {
  runId: number;
}

interface ReportItem {
  id?: number;
  summary?: string;
  severity?: string;
  error?: string;
}

interface PlanItem {
  report_ids?: number[];
  plan_text?: string;
  error?: string;
}

interface MessageItem {
  role?: string;
  content?: string;
}

interface StepItem {
  agent?: string;
  step?: string;
  ts?: string;
}

const AGENTS = ['watchdog', 'planner', 'procurement'] as const;

export default function AgentProcessPipeline({ runId }: AgentProcessPipelineProps) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<{
    current_agent?: string;
    reports?: unknown[];
    plans?: unknown[];
    messages?: unknown[];
  }>({});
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
  const reports = (Array.isArray(status.reports) ? status.reports : []) as ReportItem[];
  const plans = (Array.isArray(status.plans) ? status.plans : []) as PlanItem[];
  const messages = (Array.isArray(status.messages) ? status.messages : []) as MessageItem[];

  const stepLabel = (agent: string | undefined) => {
    if (!agent) return '';
    const key = `agentReasoning.step${agent.charAt(0).toUpperCase()}${agent.slice(1)}` as 'agentReasoning.stepWatchdog' | 'agentReasoning.stepPlanner' | 'agentReasoning.stepProcurement';
    return t(key);
  };

  const getAgentStatusLine = (agent: string) => {
    if (currentAgent === agent) return stepLabel(agent);
    switch (agent) {
      case 'watchdog':
        return reports.length > 0 ? t('agentReasoning.agentStatusReports', { n: reports.length }) : t('agentReasoning.agentStatusIdle');
      case 'planner':
        return plans.length > 0 ? t('agentReasoning.agentStatusPlans', { n: plans.length }) : t('agentReasoning.agentStatusIdle');
      case 'procurement':
        return messages.length > 0 ? t('agentReasoning.agentStatusMessages', { n: messages.length }) : t('agentReasoning.agentStatusIdle');
      default:
        return t('agentReasoning.agentStatusIdle');
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-[var(--border)] rounded-xl shadow-[var(--shadow-md)] p-6">
        <p className="text-sm text-[var(--text-tertiary)]">{t('agentReasoning.loadingStatus')}</p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-[var(--border)] rounded-xl shadow-[var(--shadow-md)] p-6">
      <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-4">{t('simulation.agentProcessPipeline')}</h3>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {AGENTS.map((agent, index) => {
          const isActive = currentAgent === agent;
          const statusLine = getAgentStatusLine(agent);
          const label = t(`agentReasoning.${agent}` as 'agentReasoning.watchdog');
          const icon = agent === 'watchdog' ? '🔍' : agent === 'planner' ? '📋' : '📦';
          return (
            <div key={agent} className="flex flex-col md:flex-row md:items-center gap-2 md:gap-4">
              {index > 0 && (
                <div className="hidden md:flex flex-shrink-0 w-6 h-0.5 bg-[var(--border)] self-center mx-1" aria-hidden />
              )}
              <div
                className={`flex-1 rounded-xl border-2 p-4 min-h-[80px] flex flex-col justify-center ${
                  isActive ? 'border-[var(--primary)] bg-[var(--primary)]/10' : 'border-[var(--border)] bg-[var(--background-tertiary)]'
                }`}
              >
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xl" aria-hidden>{icon}</span>
                  <span className="font-semibold text-[var(--text-primary)]">{label}</span>
                </div>
                <div className="text-xs font-medium text-[var(--text-secondary)] mb-0.5">{t('agentReasoning.agentStatusDoing')}</div>
                <div className={`text-sm ${isActive ? 'text-[var(--primary)] font-medium' : 'text-[var(--text-secondary)]'}`}>
                  {statusLine}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

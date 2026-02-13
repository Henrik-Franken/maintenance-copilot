'use client';

import { useState, useEffect } from 'react';
import { useTranslation } from '@/hooks/useTranslation';

interface AgentReasoningPanelProps {
  runId: number;
  hideTitle?: boolean;
  /** In KI-Aktivität-Spalte einbetten (kein eigener Karten-Rahmen) */
  embedded?: boolean;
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

const AGENTS = ['watchdog', 'scheduler', 'planner', 'field_technician', 'inventory', 'procurement'] as const;

export default function AgentReasoningPanel({ runId, hideTitle, embedded }: AgentReasoningPanelProps) {
  const { t } = useTranslation();
  const [status, setStatus] = useState<{
    current_agent?: string;
    reports?: unknown[];
    plans?: unknown[];
    messages?: unknown[];
  }>({});
  const [steps, setSteps] = useState<StepItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({ steps: true, watchdog: true, scheduler: true, planner: true, field_technician: true, inventory: true, procurement: true });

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

  const toggle = (key: string) => setExpanded((e) => ({ ...e, [key]: !e[key] }));

  const OVERVIEW_MAX_LEN = 70;
  const truncate = (s: string | undefined, max = OVERVIEW_MAX_LEN) =>
    s && s.length > max ? s.slice(0, max).trim() + '…' : s || '';

  const stepLabel = (agent: string | undefined) => {
    if (!agent) return '';
    const key = `agentReasoning.step${agent.charAt(0).toUpperCase()}${agent.slice(1)}` as 'agentReasoning.stepWatchdog' | 'agentReasoning.stepPlanner' | 'agentReasoning.stepProcurement';
    return t(key);
  };

  const lastStep = steps.length > 0 ? steps[steps.length - 1] : null;
  const currentStepAgent = currentAgent || lastStep?.agent;
  const currentStepDescription = lastStep ? stepLabel(lastStep.agent) || lastStep.step : (currentStepAgent ? stepLabel(currentStepAgent) : '');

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

  const agentIcon = (agent: string) => {
    switch (agent) {
      case 'watchdog': return '🔍';
      case 'scheduler': return '📅';
      case 'planner': return '📋';
      case 'field_technician': return '👷';
      case 'inventory': return '📦';
      case 'procurement': return '🛒';
      default: return '•';
    }
  };

  const content = (
    <>
      {!hideTitle && (
        <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-3">{t('agentReasoning.title')}</h3>
      )}
      {loading ? (
        <p className="text-sm text-[var(--text-tertiary)]">{t('agentReasoning.loadingStatus')}</p>
      ) : (
        <>
          {/* Aktueller Schritt – eine Zeile, klar hervorgehoben */}
          {(currentStepAgent || steps.length > 0) && (
            <div className="mb-4 p-3 rounded-xl border-2 border-[var(--primary)]/50 bg-[var(--primary)]/10">
              <div className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wide mb-1">
                {t('agentReasoning.currentStep')}
              </div>
              <div className="text-sm font-semibold text-[var(--primary)]">
                {currentStepAgent ? (t(`agentReasoning.${currentStepAgent}` as 'agentReasoning.watchdog') || currentStepAgent) : '—'}
              </div>
              {currentStepDescription && (
                <div className="text-xs text-[var(--text-secondary)] mt-1">{currentStepDescription}</div>
              )}
              {steps.length > 0 && (
                <div className="text-xs text-[var(--text-tertiary)] mt-1">{t('agentReasoning.stepsCount', { n: steps.length })}</div>
              )}
            </div>
          )}

          {/* Pro Agent: Status-Karte – was macht jeder gerade */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mb-4">
            {AGENTS.map((agent) => {
              const isActive = currentAgent === agent;
              const statusLine = getAgentStatusLine(agent);
              const label = t(`agentReasoning.${agent}` as 'agentReasoning.watchdog');
              const icon = agentIcon(agent);
              return (
                <div
                  key={agent}
                  className={`rounded-lg border-2 p-2.5 ${
                    isActive ? 'border-[var(--primary)] bg-[var(--primary)]/10' : 'border-[var(--border)] bg-[var(--background-tertiary)]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className="text-base" aria-hidden>{icon}</span>
                    <span className="text-xs font-semibold text-[var(--text-primary)] truncate">{label}</span>
                  </div>
                  <div className="text-xs font-medium text-[var(--text-secondary)] mb-0.5">{t('agentReasoning.agentStatusDoing')}</div>
                  <div className={`text-xs ${isActive ? 'text-[var(--primary)] font-medium' : 'text-[var(--text-secondary)]'}`}>
                    {statusLine}
                  </div>
                </div>
              );
            })}
          </div>

          {!currentAgent && reports.length === 0 && plans.length === 0 && messages.length === 0 && steps.length === 0 && (
            <p className="text-xs text-[var(--text-tertiary)] mb-3">
              {t('agentReasoning.agentHint')}{' '}
              <code className="bg-[var(--background-tertiary)] px-1 rounded text-[11px]">docker-compose up -d agents</code>
            </p>
          )}

          {/* Schritte (ausklappbar) */}
          <div className="mb-3">
            <button
              type="button"
              onClick={() => toggle('steps')}
              className="w-full flex items-center justify-between text-left text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--primary)] py-1 transition-colors"
            >
              <span>▶ {t('agentReasoning.stepsTitle')}</span>
              <span className="text-[var(--text-tertiary)] font-normal">{t('agentReasoning.stepsCount', { n: steps.length })}</span>
            </button>
            {expanded.steps && steps.length > 0 && (
              <ul className="mt-2 space-y-1.5 text-xs border-l-2 border-[var(--primary)]/50 pl-3 max-h-32 overflow-y-auto">
                {steps.map((s, i) => (
                  <li key={i} className="flex flex-col gap-0.5">
                    <span className="font-medium text-[var(--primary)]">
                      {s.agent ? (t(`agentReasoning.${s.agent}` as 'agentReasoning.watchdog') || s.agent) : '—'}
                    </span>
                    <span className="text-[var(--text-secondary)]">{stepLabel(s.agent) || s.step || '—'}</span>
                  </li>
                ))}
              </ul>
            )}
            {expanded.steps && steps.length === 0 && currentAgent && (
              <p className="mt-1 ml-2 text-xs text-[var(--text-tertiary)]">{t('agentReasoning.noStepsYet')}</p>
            )}
          </div>

          {/* Watchdog / Planner / Procurement Details (ausklappbar) */}
          <div className="space-y-2">
            <div>
              <button
                type="button"
                onClick={() => toggle('watchdog')}
                className="w-full flex items-center justify-between text-left text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--primary)] py-1 transition-colors"
              >
                <span>🔍 {t('agentReasoning.watchdog')}</span>
                <span className="text-[var(--text-tertiary)] font-normal">{t('agentReasoning.reportsCount', { n: reports.length })}</span>
              </button>
              {expanded.watchdog && reports.length > 0 && (
                <ul className="mt-1 ml-2 space-y-1 text-xs text-[var(--text-secondary)] border-l-2 border-[var(--info)]/50 pl-2">
                  {reports.map((r, i) => (
                    <li key={i}>
                      {r.error ? (
                        <span className="text-[var(--error)]">{truncate(r.error)}</span>
                      ) : (
                        <>
                          {r.id != null && <span className="font-medium">{t('decisionOverview.reportId')}{r.id} </span>}
                          {r.summary ? <span>{truncate(r.summary)}</span> : null}
                          {r.severity && <span className="ml-1 text-[var(--text-tertiary)]">({r.severity})</span>}
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <button
                type="button"
                onClick={() => toggle('planner')}
                className="w-full flex items-center justify-between text-left text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--primary)] py-1 transition-colors"
              >
                <span>📋 {t('agentReasoning.planner')}</span>
                <span className="text-[var(--text-tertiary)] font-normal">{t('agentReasoning.plansCount', { n: plans.length })}</span>
              </button>
              {expanded.planner && plans.length > 0 && (
                <ul className="mt-1 ml-2 space-y-2 text-xs text-[var(--text-secondary)] border-l-2 border-[var(--warning)]/50 pl-2">
                  {plans.map((p, i) => (
                    <li key={i}>
                      {p.error ? (
                        <span className="text-[var(--error)]">{truncate(p.error)}</span>
                      ) : (
                        <span>{truncate(p.plan_text) || t('agentReasoning.planNoText')}</span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <button
                type="button"
                onClick={() => toggle('procurement')}
                className="w-full flex items-center justify-between text-left text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--primary)] py-1 transition-colors"
              >
                <span>📦 {t('agentReasoning.procurement')}</span>
                <span className="text-[var(--text-tertiary)] font-normal">{t('agentReasoning.messagesCount', { n: messages.length })}</span>
              </button>
              {expanded.procurement && messages.length > 0 && (
                <ul className="mt-1 ml-2 space-y-1 text-xs text-[var(--text-secondary)] border-l-2 border-[var(--success)]/50 pl-2 max-h-24 overflow-y-auto">
                  {messages.map((m, i) => (
                    <li key={i}>
                      {truncate(typeof m.content === 'string' ? m.content : (m as { content?: string }).content) || '—'}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </>
      )}
    </>
  );

  if (embedded) {
    return <div className="pb-4 border-b border-[var(--border)]">{content}</div>;
  }

  return (
    <div className="bg-white border border-[var(--border)] rounded-xl shadow-[var(--shadow-md)] p-4">
      {content}
    </div>
  );
}

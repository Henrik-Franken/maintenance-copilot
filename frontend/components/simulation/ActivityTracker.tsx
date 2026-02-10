'use client';

import { useState, useEffect } from 'react';
import { getCases, getDecisionContexts, getMaintenanceReports } from '@/lib/api/client';
import { useDecisionContextRealtime, useCasesRealtime } from '@/hooks/useRealtime';
import { useTranslation } from '@/hooks/useTranslation';
import type { Case, DecisionContext } from '@/lib/types';

interface ActivityTrackerProps {
  runId: number;
  /** Titel ausblenden, wenn in ein-/ausklappbarem Bereich */
  hideTitle?: boolean;
}

// Modernes Roboter-Icon als SVG mit Animation
function AgenticAIIcon({ status, activityCount }: { status: DecisionContext['decision_status'] | null; activityCount: number }) {
  const getColor = () => {
    switch (status) {
      case 'observing':
        return '#3B82F6'; // Blau
      case 'evaluating':
        return '#F59E0B'; // Orange
      case 'acting':
        return '#10B981'; // Grün
      case 'waiting':
        return '#6B7280'; // Grau
      default:
        return '#E20074'; // Magenta (Theme Primary)
    }
  };

  const color = getColor();
  const hasActivity = activityCount > 0;
  // KI arbeitet nur wenn Status 'acting' oder 'evaluating' ist
  const isWorking = status === 'acting' || status === 'evaluating';
  const animationClass = hasActivity ? 'ai-icon-active' : '';
  const rotationClass = isWorking ? 'circle-rotate' : '';
  
  // Berechne Anzahl der getrichelten Linien (max 16, bei 8 Aktivitäten = geschlossener Kreis)
  const maxLines = 16;
  const circumference = 2 * Math.PI * 28; // Umfang des Kreises
  const activeLines = Math.min(activityCount * 2, maxLines); // 8 Aktivitäten = 16 Linien (geschlossen)
  
  // Berechne Dash-Array: Jede Linie hat eine Länge und eine Lücke
  const segmentLength = circumference / maxLines; // Länge eines Segments (Linie + Lücke)
  const lineLength = segmentLength * 0.7; // 70% der Segmentlänge ist Linie
  const gapLength = segmentLength * 0.3; // 30% ist Lücke
  const strokeDasharray = `${lineLength} ${gapLength}`;
  
  // Offset so berechnen, dass die richtige Anzahl Linien sichtbar ist
  // Bei 0 Aktivitäten: keine Linien sichtbar
  // Bei 8 Aktivitäten: alle 16 Linien sichtbar (geschlossener Kreis)
  const visibleSegmentLength = segmentLength * activeLines;
  const strokeDashoffset = hasActivity ? (circumference - visibleSegmentLength) : circumference;

  return (
    <div className={`relative ${animationClass}`}>
      <svg
        width="64"
        height="64"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="transition-all duration-300 hover:scale-110"
      >
        {/* Äußerer getrichelter Kreis - rotiert nur wenn KI arbeitet */}
        <g className={`${rotationClass} circle-pulse`}>
          <circle
            cx="32"
            cy="32"
            r="28"
            stroke={color}
            strokeWidth="2"
            fill="none"
            opacity="0.6"
            strokeDasharray={strokeDasharray}
            strokeDashoffset={strokeDashoffset}
            transform="rotate(-90 32 32)" // Start oben
          />
        </g>
        
        {/* Zweiter getrichelter Kreis - verbindet sich mit dem ersten bei Aktivität */}
        {hasActivity && (
          <g className={`${rotationClass} circle-connect circle-pulse`}>
            <circle
              cx="32"
              cy="32"
              r="28"
              stroke={color}
              strokeWidth="2"
              fill="none"
              opacity="0.4"
              strokeDasharray={strokeDasharray}
              strokeDashoffset={strokeDashoffset + segmentLength / 2}
              transform="rotate(-90 32 32)"
            />
          </g>
        )}
        
        {/* Roboter-Kopf - mittig zentriert (Kreis-Mitte bei 32, 32) */}
        <g opacity="0.9">
          {/* Kopf - zentriert bei 32, 32, etwas nach unten verschoben */}
          <rect x="20" y="26" width="24" height="20" rx="3" fill={color} opacity="0.8" />
          {/* Augen */}
          <circle cx="26" cy="34" r="2.5" fill="white" />
          <circle cx="38" cy="34" r="2.5" fill="white" />
          {/* Pupillen */}
          <circle cx="26" cy="34" r="1.5" fill={color} />
          <circle cx="38" cy="34" r="1.5" fill={color} />
          {/* Antenne */}
          <line x1="32" y1="26" x2="32" y2="16" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="32" cy="16" r="2.5" fill={color} />
          {/* Mund/Display */}
          <rect x="26" y="42" width="12" height="4" rx="1" fill={color} opacity="0.6" />
        </g>
      </svg>
    </div>
  );
}

// KI-Symbol basierend auf decision_status (Fallback für Text)
function getAISymbol(decisionStatus: DecisionContext['decision_status']) {
  switch (decisionStatus) {
    case 'observing':
      return '👁️';
    case 'evaluating':
      return '⚙️';
    case 'acting':
      return '⚡';
    case 'waiting':
      return '⏱️';
    default:
      return '🤖';
  }
}

function getStatusColor(status: Case['status']) {
  switch (status) {
    case 'open':
      return 'bg-blue-100 text-blue-800';
    case 'analyzing':
      return 'bg-yellow-100 text-yellow-800';
    case 'proposed':
      return 'bg-purple-100 text-purple-800';
    case 'approved':
      return 'bg-green-100 text-green-800';
    case 'in_progress':
      return 'bg-orange-100 text-orange-800';
    case 'resolved':
      return 'bg-gray-100 text-gray-800';
    default:
      return 'bg-gray-100 text-gray-800';
  }
}

export default function ActivityTracker({ runId, hideTitle }: ActivityTrackerProps) {
  const { t } = useTranslation();
  const [cases, setCases] = useState<Case[]>([]);
  const [decisionContexts, setDecisionContexts] = useState<DecisionContext[]>([]);
  const [reportsCount, setReportsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  /** Aktueller Agent aus /api/agents/status – wird angezeigt, wenn DB 0 Kontexte/Reports hat */
  const [agentStatus, setAgentStatus] = useState<{ current_agent?: string; stepsLen: number }>({ stepsLen: 0 });

  useEffect(() => {
    let cancelled = false;
    const fetchAgentStatus = async () => {
      try {
        const base = typeof window !== 'undefined' ? window.location.origin : '';
        const res = await fetch(`${base}/api/agents/status`);
        const data = await res.json();
        if (!cancelled) {
          const steps = Array.isArray(data.steps) ? data.steps : [];
          const lastState = data.last_state || {};
          setAgentStatus({ current_agent: lastState.current_agent, stepsLen: steps.length });
        }
      } catch {
        if (!cancelled) setAgentStatus({ stepsLen: 0 });
      }
    };
    fetchAgentStatus();
    const interval = setInterval(fetchAgentStatus, 3000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [runId]);

  const loadData = async () => {
    try {
      const [casesData, contextsData, reportsData] = await Promise.all([
        getCases(runId),
        getDecisionContexts(runId),
        getMaintenanceReports(runId),
      ]);
      const casesArr = Array.isArray(casesData) ? casesData : [];
      const contextsArr = Array.isArray(contextsData) ? contextsData : [];
      const reportsArr = Array.isArray(reportsData) ? reportsData : [];
      setCases(casesArr);
      setDecisionContexts(contextsArr);
      setReportsCount(reportsArr.length);
    } catch (err) {
      console.error('Error loading activity data:', err);
      setCases([]);
      setDecisionContexts([]);
      setReportsCount(0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [runId]);

  useDecisionContextRealtime(runId, loadData);
  useCasesRealtime(runId, loadData);

  const dominantStatus = decisionContexts.length > 0
    ? decisionContexts.reduce((prev, current) => {
        const priority = { observing: 1, evaluating: 2, acting: 3, waiting: 4 };
        return priority[current.decision_status] > priority[prev.decision_status] ? current : prev;
      }).decision_status
    : reportsCount > 0
      ? 'evaluating'
      : null;

  const activeCases = cases.filter(c =>
    c.status === 'open' || c.status === 'analyzing' || c.status === 'proposed'
  );

  const activityCount = activeCases.length + decisionContexts.length + reportsCount;

  return (
    <div className="p-4 h-full flex flex-col bg-transparent border-0">
      {!hideTitle && (
        <h2 className="text-lg font-semibold mb-4">{t('activityTracker.title')}</h2>
      )}

      <div className="mb-4 flex flex-col items-center justify-center">
        <div className="flex items-center justify-center mb-2">
          <AgenticAIIcon status={dominantStatus} activityCount={activityCount} />
        </div>
        <div className="text-center">
          <div className="text-xs text-gray-500 font-medium">{t('activityTracker.phase')}</div>
          <div className="text-sm font-semibold text-gray-700">
            {dominantStatus === 'observing' && t('activityTracker.observing')}
            {dominantStatus === 'evaluating' && t('activityTracker.evaluating')}
            {dominantStatus === 'acting' && t('activityTracker.acting')}
            {dominantStatus === 'waiting' && t('activityTracker.waiting')}
            {!dominantStatus && (agentStatus.current_agent || agentStatus.stepsLen > 0) && (
              <span className="text-primary">
                {agentStatus.current_agent
                  ? (t(`agentReasoning.${agentStatus.current_agent}` as 'agentReasoning.watchdog') || agentStatus.current_agent)
                  : t('activityTracker.agenticAI')}
              </span>
            )}
            {!dominantStatus && !agentStatus.current_agent && agentStatus.stepsLen === 0 && t('activityTracker.agenticAI')}
          </div>
          <div className="text-xs text-gray-500 mt-1">
            {t('activityTracker.contextsAndReports', { contexts: decisionContexts.length, reports: reportsCount })}
            {(agentStatus.stepsLen > 0 && (decisionContexts.length === 0 && reportsCount === 0)) && (
              <span className="ml-1"> · {t('activityTracker.agentSteps', { n: agentStatus.stepsLen })}</span>
            )}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        <h3 className="text-sm font-semibold mb-2 text-gray-700">{t('activityTracker.activeCases')}</h3>
        {loading ? (
          <div className="text-sm text-gray-500">{t('activityTracker.loading')}</div>
        ) : activeCases.length === 0 && reportsCount === 0 ? (
          <div className="text-sm text-gray-500 space-y-1">
            <div>{t('activityTracker.noActiveCases')}</div>
            {decisionContexts.length === 0 && !loading && (
              <div className="text-xs text-gray-400 mt-1">
                {t('activityTracker.activityHint')}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {reportsCount > 0 && (
              <div className="p-2 rounded text-xs bg-primary/10 text-primary">
                <div className="font-semibold">{t('activityTracker.reportsFromWatchdog', { n: reportsCount })}</div>
                <button
                  type="button"
                  onClick={() => document.getElementById('decision-overview')?.scrollIntoView({ behavior: 'smooth' })}
                  className="mt-1 underline hover:no-underline"
                >
                  {t('decisionOverview.showInDecisionOverview')}
                </button>
              </div>
            )}
            {activeCases.slice(0, 5).map((caseItem) => (
              <div
                key={caseItem.id}
                className={`p-2 rounded text-xs ${getStatusColor(caseItem.status)}`}
              >
                <div className="font-semibold">{t('activityTracker.caseId')}{caseItem.id}</div>
                <div className="text-xs opacity-75">
                  {caseItem.status === 'open' && t('activityTracker.statusOpen')}
                  {caseItem.status === 'analyzing' && t('activityTracker.statusAnalyzing')}
                  {caseItem.status === 'proposed' && t('activityTracker.statusProposed')}
                </div>
                {caseItem.priority && (
                  <div className="text-xs mt-1">
                    {t('activityTracker.priority')}: {caseItem.priority}
                  </div>
                )}
              </div>
            ))}
            {activeCases.length > 5 && (
              <div className="text-xs text-gray-500 text-center">
                {t('activityTracker.more', { n: activeCases.length - 5 })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}




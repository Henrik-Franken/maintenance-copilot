'use client';

import { use, useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';

// Dynamisch importieren, um SSR-Probleme zu vermeiden
const DispatchMap = dynamic(() => import('@/components/simulation/DispatchMap'), { ssr: false });
import AgentNetworkGraph from '@/components/simulation/AgentNetworkGraph';
import ActivityTracker from '@/components/simulation/ActivityTracker';
import ActivityLog from '@/components/simulation/ActivityLog';
import DecisionOverview from '@/components/simulation/DecisionOverview';
import CalendarOverview from '@/components/simulation/CalendarOverview';
import AssetDashboard from '@/components/simulation/AssetDashboard';
import AgentReasoningPanel from '@/components/simulation/AgentReasoningPanel';
import WhatHappensNow from '@/components/simulation/WhatHappensNow';
import { getScenarioRunById, getScenarioRuns, getIndustries, pauseScenarioRun, resumeScenarioRun, stopScenarioRun, triggerRunAgents } from '@/lib/api/client';
import { useIndustry } from '@/lib/industry';
import { useTranslation } from '@/hooks/useTranslation';
import type { ScenarioRun } from '@/lib/types';

function SimulationContent({ runIdParam }: { runIdParam: string | null }) {
  const router = useRouter();
  const { t, language } = useTranslation();
  const uiLanguage = language === 'en' || language === 'de' ? language : 'de';
  const { setIndustryCode } = useIndustry();
  const [run, setRun] = useState<ScenarioRun | null>(null);
  const [industryLabel, setIndustryLabel] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [selectedDeviceId, setSelectedDeviceId] = useState<number | null>(null);
  const [activityLogOpen, setActivityLogOpen] = useState(true);
  const [kiActivityOpen, setKiActivityOpen] = useState(true);
  /** Links seitlich eingeklappt → Karte wird breiter */
  const [leftPanelCollapsed, setLeftPanelCollapsed] = useState(false);
  /** Rechts seitlich eingeklappt → Karte wird breiter */
  const [rightPanelCollapsed, setRightPanelCollapsed] = useState(false);
  /** Erhöhen, um Kalender neu zu laden (z. B. nach Report-Annahme) */
  const [calendarRefreshTrigger, setCalendarRefreshTrigger] = useState(0);
  /** Story-Ansicht (für Publikum) vs. Detail-Ansicht (Karte + Seitenleisten) */
  const [viewMode, setViewMode] = useState<'story' | 'detail'>('story');
  const [detailsTab, setDetailsTab] = useState<'map' | 'network' | 'activity'>('map');
  /** Rechte Spalte: Reiter damit alles ohne Seiten-Scroll in 16:9 passt */
  const [rightTab, setRightTab] = useState<'status' | 'reports' | 'calendar'>('status');
  /** Wenn keine runId in URL: prüfen, ob ein Run läuft → dann weiterleiten */
  const [noRunIdChecked, setNoRunIdChecked] = useState(false);

  useEffect(() => {
    if (runIdParam) {
      loadRun();
    }
  }, [runIdParam]);

  useEffect(() => {
    if (runIdParam) return;
    getScenarioRuns()
      .then((runs) => {
        const running = runs.find((r) => r.status === 'running');
        if (running?.run_id) {
          router.replace(`/simulation?runId=${running.run_id}`);
          return;
        }
        setLoading(false);
      })
      .catch(() => setLoading(false))
      .finally(() => setNoRunIdChecked(true));
  }, [runIdParam, router]);

  // Auto-Refresh alle 2 Sekunden, wenn Run läuft
  useEffect(() => {
    if (!runIdParam || !run) return;
    
    if (run.status === 'running' || run.status === 'paused') {
      const interval = setInterval(() => {
        loadRun();
      }, 2000);
      return () => clearInterval(interval);
    }
  }, [runIdParam, run?.status]);

  // Ersten Agenten-Aufruf kurz nach Start (5 s), damit die Story schneller sichtbar wird
  useEffect(() => {
    if (!runIdParam || !run || run.status !== 'running') return;
    const runId = parseInt(runIdParam, 10);
    if (isNaN(runId)) return;
    const timeoutId = setTimeout(() => {
      triggerRunAgents(runId, uiLanguage).catch(() => {});
    }, 5000);
    return () => clearTimeout(timeoutId);
  }, [runIdParam, run?.status, uiLanguage]);

  // Periodisch Agenten erneut ausführen (alle 20 s), damit direkte + vorausschauende Reports entstehen
  useEffect(() => {
    if (!runIdParam || !run || (run.status !== 'running' && run.status !== 'paused')) return;
    const runId = parseInt(runIdParam, 10);
    if (isNaN(runId)) return;
    const interval = setInterval(() => {
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/c03785ca-4b2a-4c7e-9ef0-fb0b8cc98a5f',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'simulation/page.tsx:triggerRunAgents',message:'triggerRunAgents firing',data:{runId},timestamp:Date.now(),hypothesisId:'H5'})}).catch(()=>{});
      // #endregion
      triggerRunAgents(runId, uiLanguage)
        .then(() => { fetch('http://127.0.0.1:7242/ingest/c03785ca-4b2a-4c7e-9ef0-fb0b8cc98a5f',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'simulation/page.tsx:triggerRunAgents-ok',message:'triggerRunAgents ok',data:{runId},timestamp:Date.now(),hypothesisId:'H5'})}).catch(()=>{}); })
        .catch((e) => { fetch('http://127.0.0.1:7242/ingest/c03785ca-4b2a-4c7e-9ef0-fb0b8cc98a5f',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'simulation/page.tsx:triggerRunAgents-fail',message:'triggerRunAgents failed',data:{runId,err:String(e?.message||e)},timestamp:Date.now(),hypothesisId:'H1'})}).catch(()=>{}); });
    }, 20000);
    return () => clearInterval(interval);
  }, [runIdParam, run?.status, uiLanguage]);

  const loadRun = async () => {
    if (!runIdParam) return;
    try {
      const data = await getScenarioRunById(parseInt(runIdParam, 10));
      setRun(data);
      getIndustries().then((industries) => {
        if (data?.industry_id) {
          const ind = industries.find((i: { id: number; code: string; name: string }) => i.id === data.industry_id);
          if (ind?.code) setIndustryCode(ind.code);
          setIndustryLabel(ind?.name ?? null);
        } else {
          setIndustryCode(null);
          setIndustryLabel(null);
        }
      }).catch(() => {});
    } catch (err) {
      console.error('Error loading run:', err);
    } finally {
      setLoading(false);
    }
  };

  const handlePause = async () => {
    if (!runIdParam) return;
    setActionLoading(true);
    try {
      const updated = await pauseScenarioRun(parseInt(runIdParam, 10));
      setRun(updated);
    } catch (err) {
      console.error('Error pausing run:', err);
      alert(t('simulation.errorPause'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleResume = async () => {
    if (!runIdParam) return;
    setActionLoading(true);
    try {
      const updated = await resumeScenarioRun(parseInt(runIdParam, 10));
      setRun(updated);
    } catch (err) {
      console.error('Error resuming run:', err);
      alert(t('simulation.errorResume'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleStop = async () => {
    if (!runIdParam) {
      console.error('No runIdParam available');
      return;
    }
    
    const confirmed = typeof window !== 'undefined' && window.confirm(t('simulation.confirmStop'));
    if (!confirmed) {
      console.log('User cancelled stop action');
      return;
    }
    
    setActionLoading(true);
    console.log('Stopping simulation with runId:', runIdParam);
    
    try {
      const runId = parseInt(runIdParam, 10);
      if (isNaN(runId)) {
        throw new Error('Ungültige run_id');
      }
      
      console.log('Calling stopScenarioRun with runId:', runId);
      const updated = await stopScenarioRun(runId);
      console.log('Stop successful, updated run:', updated);
      
      setRun(updated);
      // Lade Run neu, um sicherzustellen, dass der Status aktualisiert ist
      await loadRun();
    } catch (err) {
      console.error('Error stopping run:', err);
      const errorMessage = err instanceof Error ? err.message : 'Unbekannter Fehler';
      alert(`${t('simulation.errorStop')}: ${errorMessage}`);
    } finally {
      setActionLoading(false);
    }
  };

  if (!runIdParam) {
    if (!noRunIdChecked) {
      return (
        <div className="w-full flex items-center justify-center py-16">
          <div className="text-center">
            <div className="text-lg text-[var(--text-primary)]">{t('common.loading')}</div>
          </div>
        </div>
      );
    }
    return (
      <div className="w-full flex items-center justify-center py-16">
        <div className="text-center max-w-md space-y-4">
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">{t('simulation.noRunSelected')}</h1>
          <p className="text-[var(--text-secondary)]">{t('simulation.noRunHint')}</p>
          <Link
            href="/"
            className="inline-block px-4 py-2 bg-[var(--primary)] text-white font-medium rounded-lg hover:bg-[var(--primary-hover)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)] focus:ring-offset-2"
          >
            {t('simulation.mainMenu')}
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="w-full flex items-center justify-center py-16">
        <div className="text-center">
          <div className="text-lg text-[var(--text-primary)]">{t('simulation.loadingRun')}</div>
        </div>
      </div>
    );
  }

  const runId = parseInt(runIdParam, 10);

  return (
    <div className="w-full min-h-full bg-[var(--background-secondary)] text-[var(--text-primary)]">
      {/* Header */}
      <div className="bg-white border-b border-[var(--border)] p-4 shadow-sm">
        <div className="w-full max-w-full">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link
                href="/"
                className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--primary)] hover:bg-[var(--background-secondary)] rounded-lg transition-colors shrink-0 focus:outline-none focus:ring-2 focus:ring-[var(--primary)] focus:ring-offset-2"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M19 12H5M12 19l-7-7 7-7" />
                </svg>
                {t('simulation.mainMenu')}
              </Link>
              <div>
                <h1 className="text-2xl font-bold">{t('simulation.runTitle')}{runId}</h1>
                {run && (
                  <div className="text-sm text-[var(--text-secondary)] mt-1 flex flex-wrap items-center gap-x-2 gap-y-0">
                    {industryLabel && (
                      <>
                        <span>{t('simulation.industry')}: <span className="font-semibold">{industryLabel}</span></span>
                        <span aria-hidden>•</span>
                      </>
                    )}
                    <span>Status: <span className="font-semibold">{run.status === 'running' ? t('simulation.statusRunning') : run.status === 'paused' ? t('simulation.statusPaused') : t('simulation.statusFinished')}</span></span>
                    <span aria-hidden>•</span>
                    <span>Modus: <span className="font-semibold">{run.mode === 'agentic_only' ? t('simulation.modeAgenticOnly') : t('simulation.modeComparison')}</span></span>
                    <span aria-hidden>•</span>
                    <span>Zeit-Geschwindigkeit: <span className="font-semibold">{run.time_speed_mode === 'fast' ? t('simulation.timeSpeedFast') : t('simulation.timeSpeedSlow')}</span></span>
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setViewMode((m) => (m === 'story' ? 'detail' : 'story'))}
                className="px-3 py-2 text-sm font-medium rounded-lg border border-[var(--border)] bg-white text-[var(--text-secondary)] hover:bg-[var(--background-secondary)] hover:text-[var(--text-primary)] transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--primary)] focus:ring-offset-2"
              >
                {viewMode === 'story' ? t('simulation.detailView') : t('simulation.storyView')}
              </button>
              {!run ? (
                <div className="text-sm text-[var(--text-tertiary)] px-4 py-2">{t('simulation.loadingRun')}</div>
              ) : run.status === 'running' ? (
                <>
                  <button
                    onClick={handlePause}
                    disabled={actionLoading}
                    className="px-4 py-2 bg-[var(--primary)] text-white font-semibold rounded-lg hover:bg-[var(--primary-hover)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 focus:outline-none focus:ring-2 focus:ring-[var(--primary)] focus:ring-offset-2"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="6" y="4" width="4" height="16" rx="1" />
                      <rect x="14" y="4" width="4" height="16" rx="1" />
                    </svg>
                    {t('simulation.pause')}
                  </button>
                  <button
                    onClick={handleStop}
                    disabled={actionLoading}
                    className="px-4 py-2 bg-[var(--primary)] text-white font-semibold rounded-lg hover:bg-[var(--primary-hover)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 focus:outline-none focus:ring-2 focus:ring-[var(--primary)] focus:ring-offset-2"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="6" y="6" width="12" height="12" rx="1" />
                    </svg>
                    {t('simulation.stop')}
                  </button>
                </>
              ) : run.status === 'paused' ? (
                <>
                  <button
                    onClick={handleResume}
                    disabled={actionLoading}
                    className="px-4 py-2 bg-[var(--primary)] text-white font-semibold rounded-lg hover:bg-[var(--primary-hover)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 focus:outline-none focus:ring-2 focus:ring-[var(--primary)] focus:ring-offset-2"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polygon points="5 3 19 12 5 21 5 3" />
                    </svg>
                    {t('simulation.resume')}
                  </button>
                  <button
                    onClick={handleStop}
                    disabled={actionLoading}
                    className="px-4 py-2 bg-[var(--primary)] text-white font-semibold rounded-lg hover:bg-[var(--primary-hover)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 focus:outline-none focus:ring-2 focus:ring-[var(--primary)] focus:ring-offset-2"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="6" y="6" width="12" height="12" rx="1" />
                    </svg>
                    {t('simulation.stop')}
                  </button>
                </>
              ) : run.status === 'finished' ? (
                <div className="text-sm text-[var(--text-secondary)] px-4 py-2 flex items-center">
                  {t('simulation.simulationFinished')}
                </div>
              ) : (
                <div className="text-sm text-gray-500 px-4 py-2 flex items-center">
                  Status: {run.status || t('simulation.statusUnknown')}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto p-4 max-w-[1920px] h-[calc(100vh-6.5rem)] min-h-0 flex flex-col">
        {viewMode === 'story' ? (
          /* Story-Ansicht: 16:9-Denke – eine Seite ohne Scroll, alles in Reiter */
          <>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 flex-1 min-h-0">
              {/* Linke Spalte: Reiter Karte | Agenten-Netzwerk | Aktivitätslog */}
              <section className="flex flex-col min-h-[280px] lg:min-h-0 lg:h-full">
                <div className="flex gap-2 mb-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setDetailsTab('map')}
                    className={`px-3 py-2 text-sm font-medium rounded-lg transition-colors ${detailsTab === 'map' ? 'bg-[var(--primary)] text-white' : 'bg-[var(--background-tertiary)] text-[var(--text-secondary)] hover:bg-[var(--border)]'}`}
                  >
                    {t('simulation.map')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetailsTab('network')}
                    className={`px-3 py-2 text-sm font-medium rounded-lg transition-colors ${detailsTab === 'network' ? 'bg-[var(--primary)] text-white' : 'bg-[var(--background-tertiary)] text-[var(--text-secondary)] hover:bg-[var(--border)]'}`}
                  >
                    {t('simulation.agentNetwork')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetailsTab('activity')}
                    className={`px-3 py-2 text-sm font-medium rounded-lg transition-colors ${detailsTab === 'activity' ? 'bg-[var(--primary)] text-white' : 'bg-[var(--background-tertiary)] text-[var(--text-secondary)] hover:bg-[var(--border)]'}`}
                  >
                    {t('simulation.activityLog')}
                  </button>
                </div>
                <div className="flex-1 min-h-0 overflow-hidden flex flex-col rounded-xl border border-[var(--border)] bg-white shadow-[var(--shadow-md)]">
                  {detailsTab === 'map' && (
                    <div className="flex-1 min-h-0 p-4 overflow-auto">
                      <DispatchMap
                        runId={runId}
                        selectedDeviceId={selectedDeviceId || undefined}
                        onDeviceClick={(deviceId) => setSelectedDeviceId(deviceId)}
                      />
                    </div>
                  )}
                  {detailsTab === 'network' && (
                    <div className="flex-1 min-h-0 p-4 overflow-auto">
                      <AgentNetworkGraph />
                    </div>
                  )}
                  {detailsTab === 'activity' && (
                    <div className="flex-1 min-h-0 overflow-auto flex flex-col">
                      <ActivityLog
                        runId={runId}
                        onDeviceClick={(deviceId) => setSelectedDeviceId(deviceId)}
                        hideTitle
                      />
                    </div>
                  )}
                </div>
              </section>

              {/* Rechte Spalte: Reiter Status | Reports | Kalender – alles ohne Seiten-Scroll */}
              <section className="flex flex-col min-h-[280px] lg:min-h-0 lg:h-full">
                <div className="flex gap-2 mb-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setRightTab('status')}
                    className={`px-3 py-2 text-sm font-medium rounded-lg transition-colors ${rightTab === 'status' ? 'bg-[var(--primary)] text-white' : 'bg-[var(--background-tertiary)] text-[var(--text-secondary)] hover:bg-[var(--border)]'}`}
                  >
                    {t('simulation.whatHappensNow')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRightTab('reports')}
                    className={`px-3 py-2 text-sm font-medium rounded-lg transition-colors ${rightTab === 'reports' ? 'bg-[var(--primary)] text-white' : 'bg-[var(--background-tertiary)] text-[var(--text-secondary)] hover:bg-[var(--border)]'}`}
                  >
                    {t('simulation.reportsAndDecisions')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRightTab('calendar')}
                    className={`px-3 py-2 text-sm font-medium rounded-lg transition-colors ${rightTab === 'calendar' ? 'bg-[var(--primary)] text-white' : 'bg-[var(--background-tertiary)] text-[var(--text-secondary)] hover:bg-[var(--border)]'}`}
                  >
                    {t('simulation.calendarOverview')}
                  </button>
                </div>
                <div className="flex-1 min-h-0 overflow-hidden flex flex-col rounded-xl border border-[var(--border)] bg-white shadow-[var(--shadow-md)]">
                  {rightTab === 'status' && (
                    <div className="flex-1 min-h-0 overflow-auto p-4">
                      <WhatHappensNow
                        runId={runId}
                        onDeviceClick={(deviceId) => setSelectedDeviceId(deviceId)}
                      />
                    </div>
                  )}
                  {rightTab === 'reports' && (
                    <div className="flex-1 min-h-0 overflow-auto p-4" id="decision-overview">
                      <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-3">{t('simulation.reportsAndDecisions')}</h2>
                      <DecisionOverview
                        runId={runId}
                        onReportAccepted={() => setCalendarRefreshTrigger((k) => k + 1)}
                      />
                    </div>
                  )}
                  {rightTab === 'calendar' && (
                    <div className="flex-1 min-h-0 overflow-auto p-4">
                      <CalendarOverview
                        runId={runId}
                        runStatus={run?.status}
                        refreshTrigger={calendarRefreshTrigger}
                      />
                    </div>
                  )}
                </div>
              </section>
            </div>
            {selectedDeviceId && (
              <div className="mt-4 shrink-0">
                <AssetDashboard
                  runId={runId}
                  deviceId={selectedDeviceId}
                  onClose={() => setSelectedDeviceId(null)}
                />
              </div>
            )}
          </>
        ) : (
          /* Detail-Ansicht: bisheriges 3-Spalten-Layout */
          <>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div
                className={`bg-white border border-[var(--border)] rounded-xl shadow-[var(--shadow-md)] overflow-hidden flex flex-col ${
                  leftPanelCollapsed ? 'lg:col-span-1' : 'lg:col-span-3'
                }`}
              >
                {leftPanelCollapsed ? (
                  <button
                    type="button"
                    onClick={() => setLeftPanelCollapsed(false)}
                    className="flex flex-col items-center justify-center flex-1 min-h-[200px] p-2 hover:bg-[var(--background-secondary)] transition-colors"
                    title="Aktivitätslog einblenden"
                  >
                    <span className="text-2xl mb-1">📋</span>
                    <span className="text-[10px] font-medium text-[var(--text-secondary)] text-center leading-tight">Aktivitätslog</span>
                    <span className="text-[var(--text-tertiary)] mt-2 text-xs">◀</span>
                  </button>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-2 p-2 border-b border-[var(--border)]">
                      <button
                        type="button"
                        onClick={() => setActivityLogOpen((o) => !o)}
                        className="flex-1 flex items-center justify-between p-2 text-left font-semibold text-lg hover:bg-[var(--background-secondary)] rounded transition-colors"
                      >
                        <span className="flex items-center gap-2">
                          <span>📋</span>
                          {t('simulation.activityLog')}
                        </span>
                        <span className="text-[var(--text-tertiary)] text-sm">{activityLogOpen ? '▲' : '▼'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setLeftPanelCollapsed(true)}
                        className="p-2 rounded hover:bg-[var(--background-tertiary)] text-[var(--text-tertiary)] shrink-0 transition-colors"
                        title={t('simulation.collapse')}
                        aria-label={t('common.close')}
                      >
                        ▶
                      </button>
                    </div>
                    {activityLogOpen && (
                      <div className="border-t border-[var(--border)] flex-1 min-h-0 flex flex-col">
                        <ActivityLog
                          runId={runId}
                          onDeviceClick={(deviceId) => setSelectedDeviceId(deviceId)}
                          hideTitle
                        />
                      </div>
                    )}
                  </>
                )}
              </div>
              {(() => {
                const leftSpan = leftPanelCollapsed ? 1 : 3;
                const rightSpan = rightPanelCollapsed ? 1 : 3;
                const mapSpan = 12 - leftSpan - rightSpan;
                return (
                  <>
                    <div
                      className={`bg-white border border-[var(--border)] rounded-xl shadow-[var(--shadow-md)] p-4 min-h-[400px] ${
                        mapSpan === 6 ? 'lg:col-span-6' : mapSpan === 8 ? 'lg:col-span-8' : 'lg:col-span-10'
                      }`}
                    >
                      <DispatchMap
                        runId={runId}
                        selectedDeviceId={selectedDeviceId || undefined}
                        onDeviceClick={(deviceId) => setSelectedDeviceId(deviceId)}
                      />
                    </div>
                    <div
                      className={`bg-white border border-[var(--border)] rounded-xl shadow-[var(--shadow-md)] overflow-hidden flex flex-col ${
                        rightPanelCollapsed ? 'lg:col-span-1' : 'lg:col-span-3'
                      }`}
                    >
                      {rightPanelCollapsed ? (
                        <button
                          type="button"
                          onClick={() => setRightPanelCollapsed(false)}
                          className="flex flex-col items-center justify-center flex-1 min-h-[200px] p-2 hover:bg-[var(--background-secondary)] transition-colors"
                          title={t('simulation.kiActivityShow')}
                        >
                          <span className="text-2xl mb-1">🤖</span>
                          <span className="text-[10px] font-medium text-[var(--text-secondary)] text-center leading-tight">{t('simulation.kiActivity')}</span>
                          <span className="text-[var(--text-tertiary)] mt-2 text-xs">▶</span>
                        </button>
                      ) : (
                        <>
                          <div className="flex items-center justify-between gap-2 p-2 border-b border-[var(--border)]">
                            <button
                              type="button"
                              onClick={() => setKiActivityOpen((o) => !o)}
                              className="flex-1 flex items-center justify-between p-2 text-left font-semibold text-lg hover:bg-[var(--background-secondary)] rounded transition-colors"
                            >
                              <span>{t('simulation.kiActivity')}</span>
                              <span className="text-[var(--text-tertiary)] text-sm">{kiActivityOpen ? '▲' : '▼'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setRightPanelCollapsed(true)}
                              className="p-2 rounded hover:bg-[var(--background-tertiary)] text-[var(--text-tertiary)] shrink-0 transition-colors"
                              title={t('simulation.collapse')}
                              aria-label={t('common.close')}
                            >
                              ◀
                            </button>
                          </div>
                          {kiActivityOpen && (
                            <div className="border-t border-[var(--border)] p-4 flex-1 flex flex-col min-h-0">
                              <AgentReasoningPanel runId={runId} hideTitle embedded />
                              <ActivityTracker runId={runId} hideTitle />
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </>
                );
              })()}
            </div>
            {!selectedDeviceId && (
              <div className="pt-6 mt-2 border-t border-[var(--border)]">
                <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-3">{t('simulation.reportsAndDecisions')}</h2>
              </div>
            )}
            {!selectedDeviceId ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div id="decision-overview" className="bg-white border border-[var(--border)] rounded-xl shadow-[var(--shadow-md)] p-4 scroll-mt-4" style={{ minHeight: '300px' }}>
                  <DecisionOverview
                    runId={runId}
                    onReportAccepted={() => setCalendarRefreshTrigger((k) => k + 1)}
                  />
                </div>
                <div className="bg-white border border-[var(--border)] rounded-xl shadow-[var(--shadow-md)] p-4" style={{ minHeight: '300px' }}>
                  <CalendarOverview
                    runId={runId}
                    runStatus={run?.status}
                    refreshTrigger={calendarRefreshTrigger}
                  />
                </div>
              </div>
            ) : (
              <div className="mt-4">
                <AssetDashboard
                  runId={runId}
                  deviceId={selectedDeviceId}
                  onClose={() => setSelectedDeviceId(null)}
                />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default function SimulationPage(props: {
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { t } = useTranslation();
  const searchParams = props.searchParams ?? Promise.resolve({} as { [key: string]: string | string[] | undefined });
  const resolved = use(searchParams) as { [key: string]: string | string[] | undefined };
  const runIdParam =
    typeof resolved?.runId === 'string'
      ? resolved.runId
      : Array.isArray(resolved?.runId)
        ? resolved.runId[0] ?? null
        : null;

  return (
    <Suspense fallback={
      <div className="min-h-screen bg-white text-black flex items-center justify-center">
        <div className="text-center">
          <div className="text-lg">{t('common.loading')}</div>
        </div>
      </div>
    }>
      <SimulationContent runIdParam={runIdParam} />
    </Suspense>
  );
}

'use client';

import { useState, useEffect } from 'react';
import {
  getMaintenanceReportById,
  getReportConversations,
  updateReportStatus,
  sendReportChat,
  getCalendarByRun,
} from '@/lib/api/client';
import { useTranslation } from '@/hooks/useTranslation';
import type { MaintenanceReport, AgentConversation, Calendar } from '@/lib/types';

/** Einfache Markdown-Formatierung: **text** → fett, Zeilenumbrüche bleiben. HTML wird escaped. */
function formatReportText(text: string): string {
  if (!text) return '';
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/\n/g, '<br />');
  return escaped;
}

interface ReportDetailModalProps {
  reportId: number | null;
  onClose: () => void;
  onUpdated?: () => void;
}

function reportSeverityColor(severity?: string): string {
  switch (severity) {
    case 'critical': return 'bg-red-100 text-red-800';
    case 'high': return 'bg-orange-100 text-orange-800';
    case 'medium': return 'bg-amber-100 text-amber-800';
    case 'low': return 'bg-green-100 text-green-800';
    default: return 'bg-gray-100 text-gray-800';
  }
}


export default function ReportDetailModal({ reportId, onClose, onUpdated }: ReportDetailModalProps) {
  const { t, language } = useTranslation();
  const [report, setReport] = useState<MaintenanceReport | null>(null);
  const [conversations, setConversations] = useState<AgentConversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [chatMessage, setChatMessage] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [calendar, setCalendar] = useState<Calendar[]>([]);
  const [fullTextExpanded, setFullTextExpanded] = useState(false);

  function reportStatusLabel(status: string): string {
    if (status === 'pending') return t('report.statusPending');
    if (status === 'accepted') return t('report.statusAccepted');
    if (status === 'modified') return t('report.statusModified');
    if (status === 'resolved') return t('report.statusResolved');
    return status;
  }

  useEffect(() => {
    if (!reportId) {
      setReport(null);
      setConversations([]);
      setChatError(null);
      setCalendar([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    Promise.all([
      getMaintenanceReportById(reportId),
      getReportConversations(reportId),
    ])
      .then(([r, c]) => {
        setReport(r || null);
        setConversations(Array.isArray(c) ? c : []);
        if (r?.run_id) {
          getCalendarByRun(r.run_id)
            .then((cal) => setCalendar(Array.isArray(cal) ? cal : []))
            .catch(() => setCalendar([]));
        } else {
          setCalendar([]);
        }
      })
      .catch(() => {
        setReport(null);
        setConversations([]);
        setCalendar([]);
      })
      .finally(() => setLoading(false));
  }, [reportId]);

  // Daten periodisch aktualisieren, solange Modal offen ist (z. B. nach Chat-Updates)
  useEffect(() => {
    if (!reportId || !report?.run_id) return;
    const interval = setInterval(() => {
      getMaintenanceReportById(reportId).then((r) => {
        if (r) setReport(r);
      }).catch(() => {});
      getReportConversations(reportId).then((c) => {
        setConversations(Array.isArray(c) ? c : []);
      }).catch(() => {});
      getCalendarByRun(report.run_id).then((cal) => {
        setCalendar(Array.isArray(cal) ? cal : []);
      }).catch(() => {});
    }, 30000);
    return () => clearInterval(interval);
  }, [reportId, report?.run_id]);

  const handleAccept = async () => {
    if (!reportId || !report) return;
    setActionLoading(true);
    try {
      const updated = await updateReportStatus(reportId, 'accepted');
      setReport(updated);
      onUpdated?.();
    } catch (err) {
      alert((err as Error).message || t('report.errorAccept'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeny = async () => {
    if (!reportId || !report) return;
    setActionLoading(true);
    try {
      const updated = await updateReportStatus(reportId, 'resolved');
      setReport(updated);
      onUpdated?.();
    } catch (err) {
      alert((err as Error).message || t('report.errorDeny'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleSendChat = async () => {
    if (!reportId || !chatMessage.trim()) return;
    setChatError(null);
    setChatLoading(true);
    const msg = chatMessage.trim();
    setChatMessage('');
    try {
      const result = await sendReportChat(reportId, msg, { language: language === 'de' || language === 'en' ? language : 'de' });
      const reply = typeof result === 'object' && result !== null && 'reply' in result ? (result as { reply: string }).reply : String(result);
      const updatedReport = typeof result === 'object' && result !== null && 'updated_report' in result ? (result as { updated_report?: MaintenanceReport }).updated_report : undefined;
      setConversations((prev) => [
        ...prev,
        { id: 0, report_id: reportId, role: 'user', message: msg, created_at: new Date().toISOString() },
        { id: 0, report_id: reportId, role: 'agent', message: reply, created_at: new Date().toISOString() },
      ]);
      if (updatedReport) {
        setReport(updatedReport as MaintenanceReport);
        onUpdated?.();
      }
    } catch (err) {
      setChatMessage(msg);
      const message = err instanceof Error ? err.message : t('report.errorAccept');
      setChatError(message);
    } finally {
      setChatLoading(false);
    }
  };

  if (reportId == null) return null;

  const content = report?.content as Record<string, unknown> | undefined;
  const rawText = content?.raw as string | undefined;
  const hypothesis = content?.hypothesis as string | undefined;
  const recommendation = content?.recommendation as string | undefined;
  const whatWhere = content?.what_where as string | undefined;
  const cause = content?.cause as string | undefined;
  const recommendedMeasuresContent = content?.recommended_measures as string | undefined;
  const recommendedPartsList = (content?.recommended_parts ?? content?.Recommended_parts) as string[] | undefined;

  // Einmalige Darstellung: Ursache = cause oder hypothesis; Maßnahmen = recommended_measures oder recommendation
  const causeText = (cause && cause.trim()) ? cause : (hypothesis && hypothesis.trim()) ? hypothesis : undefined;
  const measuresText = (recommendedMeasuresContent && recommendedMeasuresContent.trim()) ? recommendedMeasuresContent : (recommendation && recommendation.trim()) ? recommendation : undefined;
  const showWhatWhere = whatWhere && whatWhere.trim() && whatWhere.trim() !== (report?.summary || '').trim();

  const formatDateTime = (s: string) => {
    try {
      const d = new Date(s);
      return d.toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' });
    } catch {
      return s;
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1100] flex items-center justify-center p-4 bg-black/50"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      draggable={false}
      onDragStart={(e) => e.preventDefault()}
    >
      <div
        className="bg-white rounded-xl shadow-[var(--shadow-md)] max-w-2xl w-full max-h-[90vh] flex flex-col border-2 border-border select-text relative z-[1101]"
        onClick={(e) => e.stopPropagation()}
        draggable={false}
        onDragStart={(e) => e.preventDefault()}
        style={{ userSelect: 'text' }}
      >
        <div className="flex items-center justify-between p-4 border-b border-border select-none">
          <h2 className="text-xl font-semibold">{t('report.reportId')}{reportId}</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-background-secondary text-text-secondary"
            aria-label={t('report.close')}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {loading ? (
            <div className="text-gray-500">{t('report.loading')}</div>
          ) : !report ? (
            <div className="text-gray-500">{t('report.notFound')}</div>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                {content?.report_type === 'predictive' && (
                  <span className="text-xs px-2 py-1 rounded bg-sky-100 text-sky-800">
                    {t('report.predictive')}
                  </span>
                )}
                {report.severity && (
                  <span className={`text-xs px-2 py-1 rounded ${reportSeverityColor(report.severity)}`}>
                    {report.severity}
                  </span>
                )}
                <span className="text-xs text-gray-500">{reportStatusLabel(report.status)}</span>
                {report.confidence != null && (
                  <span className="text-xs text-gray-500">{t('report.confidence', { n: Math.round(report.confidence * 100) })}</span>
                )}
              </div>

              <div>
                <h3 className="text-sm font-semibold text-gray-700 mb-1">{t('report.summary')}</h3>
                <p
                  className="text-sm text-gray-800 whitespace-pre-wrap break-words [&_strong]:font-bold [&_em]:italic"
                  dangerouslySetInnerHTML={{ __html: formatReportText(report.summary || '—') }}
                />
              </div>

              {showWhatWhere && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-700 mb-1">{t('report.whatWhere')}</h3>
                  <p
                    className="text-sm text-gray-800 whitespace-pre-wrap break-words [&_strong]:font-bold [&_em]:italic"
                    dangerouslySetInnerHTML={{ __html: formatReportText(whatWhere) }}
                  />
                </div>
              )}

              <div>
                <h3 className="text-sm font-semibold text-gray-700 mb-1">{t('report.cause')}</h3>
                <p
                  className="text-sm text-gray-800 whitespace-pre-wrap break-words [&_strong]:font-bold [&_em]:italic"
                  dangerouslySetInnerHTML={{ __html: formatReportText(causeText || '—') }}
                />
              </div>

              <div>
                <h3 className="text-sm font-semibold text-gray-700 mb-1">{t('report.recommendedMeasures')}</h3>
                <p
                  className="text-sm text-gray-800 whitespace-pre-wrap break-words [&_strong]:font-bold [&_em]:italic"
                  dangerouslySetInnerHTML={{ __html: formatReportText(measuresText || '—') }}
                />
              </div>

              <div>
                <h3 className="text-sm font-semibold text-gray-700 mb-1">{t('report.teamAndSchedule')}</h3>
                <p className="text-xs text-gray-500 mb-2">{t('report.teamAndScheduleHint')}</p>
                {calendar.length === 0 ? (
                  <p className="text-sm text-gray-600">{t('report.noPlansYet')}</p>
                ) : (
                  <ul className="space-y-2">
                    {calendar.slice(0, 3).map((entry, index) => (
                      <li key={entry.id} className="text-sm text-gray-800 p-2 rounded-lg bg-gray-50 border border-gray-100">
                        {index === 0 && (
                          <span className="inline-block text-xs font-semibold text-[var(--primary)] bg-[var(--primary)]/10 px-2 py-0.5 rounded mb-1.5">
                            {t('report.recommended')}
                          </span>
                        )}
                        <span className="font-medium">{t('report.team')}: </span>
                        {entry.team_id || ''}
                        <span className="mx-2">·</span>
                        <span className="font-medium">{t('report.timeWindow')}: </span>
                        {formatDateTime(entry.start)} – {formatDateTime(entry.end)}
                        {entry.title && (
                          <>
                            <span className="mx-2">·</span>
                            <span className="font-medium">{t('report.reason')}: </span>
                            <span className="text-gray-700">{entry.title}</span>
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {Array.isArray(recommendedPartsList) && recommendedPartsList.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-700 mb-1">{t('report.recommendedParts')}</h3>
                  <ul className="list-disc list-inside text-sm text-gray-800 space-y-0.5">
                    {recommendedPartsList.map((item, i) => (
                      <li key={i}>{typeof item === 'string' ? item : String(item)}</li>
                    ))}
                  </ul>
                </div>
              )}

              {rawText && rawText.trim() && (
                <div>
                  <button
                    type="button"
                    onClick={() => setFullTextExpanded((e) => !e)}
                    className="text-sm font-semibold text-gray-700 mb-1 flex items-center gap-1 hover:text-gray-900"
                  >
                    {t('report.fullText')}
                    <span className="text-gray-500">{fullTextExpanded ? '▼' : '▶'}</span>
                  </button>
                  {fullTextExpanded && (
                    <div
                      className="text-xs text-gray-700 bg-gray-50 p-3 rounded-lg overflow-x-auto whitespace-pre-wrap break-words font-sans [&_strong]:font-bold [&_em]:italic"
                      dangerouslySetInnerHTML={{ __html: formatReportText(rawText) }}
                    />
                  )}
                </div>
              )}

              {report.status === 'pending' && (
                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={handleAccept}
                    disabled={actionLoading}
                    className="flex-1 py-2.5 px-4 bg-[var(--primary)] text-white rounded-lg font-semibold hover:bg-[var(--primary-hover)] active:bg-[var(--primary-dark)] disabled:opacity-50 transition-colors"
                  >
                    {actionLoading ? '…' : t('report.accept')}
                  </button>
                  <button
                    type="button"
                    onClick={handleDeny}
                    disabled={actionLoading}
                    className="flex-1 py-2.5 px-4 bg-white text-[var(--primary)] border-2 border-[var(--primary)] rounded-lg font-semibold hover:bg-[var(--primary)]/10 active:bg-[var(--primary)]/20 disabled:opacity-50 transition-colors"
                  >
                    {t('report.deny')}
                  </button>
                </div>
              )}

              <div className="border-t border-border pt-4" draggable={false} onDragStart={(e) => e.preventDefault()}>
                <h3 className="text-sm font-semibold text-gray-700 mb-2">{t('report.chatTitle')}</h3>
                <p className="text-xs text-gray-500 mb-2">{t('report.chatEditHint')}</p>
                <div className="space-y-2 max-h-48 overflow-y-auto mb-2">
                  {conversations.length === 0 ? (
                    <p className="text-xs text-gray-500">{t('report.noMessages')}</p>
                  ) : (
                    conversations.map((c, i) => (
                      <div
                        key={i}
                        className={`p-2 rounded-lg text-sm ${
                          c.role === 'user' ? 'bg-primary/10 ml-4' : 'bg-gray-100 mr-4'
                        }`}
                      >
                        <span className="font-medium text-gray-600">{c.role === 'user' ? t('report.you') : t('report.ai')}: </span>
                        <span className="whitespace-pre-wrap">{c.message}</span>
                      </div>
                    ))
                  )}
                </div>
                {chatError && (
                  <div className="mb-2 p-2 rounded-lg bg-red-50 text-red-800 text-sm flex flex-col gap-1">
                    <span>{chatError}</span>
                    {(chatError.includes('Timeout') || chatError.includes('antwortet nicht')) && (
                      <span className="text-xs">{t('report.startAgentsHint')} <code className="bg-red-100 px-1 rounded">docker-compose up -d agents</code></span>
                    )}
                  </div>
                )}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={chatMessage}
                    onChange={(e) => { setChatMessage(e.target.value); setChatError(null); }}
                    onKeyDown={(e) => e.key === 'Enter' && handleSendChat()}
                    placeholder={t('report.placeholder')}
                    className="flex-1 border border-border rounded-lg px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleSendChat}
                    disabled={chatLoading || !chatMessage.trim()}
                    className="py-2 px-4 bg-primary text-white rounded-lg font-medium hover:bg-primary-hover disabled:opacity-50"
                  >
                    {chatLoading ? '…' : t('report.send')}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

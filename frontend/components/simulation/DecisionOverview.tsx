'use client';

import { useState, useEffect } from 'react';
import { getMaintenanceReports, getProposalsByRun } from '@/lib/api/client';
import { approveProposal, denyProposal } from '@/lib/proposals';
import { useProposalsRunRealtime } from '@/hooks/useRealtime';
import { useTranslation } from '@/hooks/useTranslation';
import ReportDetailModal from '@/components/simulation/ReportDetailModal';
import type { MaintenanceProposal, MaintenanceReport } from '@/lib/types';

interface DecisionOverviewProps {
  runId: number;
  /** Wird aufgerufen, wenn ein Report angenommen wurde (z. B. Kalender neu laden) */
  onReportAccepted?: () => void;
}

function reportSeverityColor(severity?: string): string {
  switch (severity) {
    case 'critical':
    case 'high':
      return 'badge-error';
    case 'medium':
      return 'badge-warning';
    case 'low':
      return 'badge-success';
    default:
      return 'bg-[var(--background-tertiary)] text-[var(--text-secondary)]';
  }
}


export default function DecisionOverview({ runId, onReportAccepted }: DecisionOverviewProps) {
  const { t } = useTranslation();
  const [reports, setReports] = useState<MaintenanceReport[]>([]);
  const [proposals, setProposals] = useState<MaintenanceProposal[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<number | null>(null);
  const [selectedReportId, setSelectedReportId] = useState<number | null>(null);

  function reportStatusLabel(status: string): string {
    if (status === 'pending') return t('decisionOverview.statusPending');
    if (status === 'accepted') return t('decisionOverview.statusAccepted');
    if (status === 'modified') return t('decisionOverview.statusModified');
    if (status === 'resolved') return t('decisionOverview.statusResolved');
    return status;
  }

  const loadData = async () => {
    try {
      const [reportsData, proposalsData] = await Promise.all([
        getMaintenanceReports(runId),
        getProposalsByRun(runId, 'pending'),
      ]);
      setReports(Array.isArray(reportsData) ? reportsData : []);
      setProposals(Array.isArray(proposalsData) ? proposalsData : []);
    } catch (err) {
      console.error('Error loading reports/proposals:', err);
      setReports([]);
      setProposals([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [runId]);

  useProposalsRunRealtime(runId, loadData);

  const handleApprove = async (proposalId: number) => {
    setProcessing(proposalId);
    try {
      await approveProposal({ proposalId: String(proposalId) });
      await loadData();
    } catch (err) {
      console.error('Error approving proposal:', err);
      alert(t('decisionOverview.errorApprove'));
    } finally {
      setProcessing(null);
    }
  };

  const handleDeny = async (proposalId: number) => {
    setProcessing(proposalId);
    try {
      await denyProposal({ proposalId: String(proposalId) });
      await loadData();
    } catch (err) {
      console.error('Error denying proposal:', err);
      alert(t('decisionOverview.errorDeny'));
    } finally {
      setProcessing(null);
    }
  };

  return (
    <div className="bg-white border border-[var(--border)] rounded-xl shadow-[var(--shadow-md)] p-4 h-full flex flex-col">
      <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-4 flex items-center gap-2">
        {t('decisionOverview.title')}
        {reports.length > 0 && (
          <span className="text-xs font-normal px-2 py-0.5 rounded-full bg-[var(--primary)]/20 text-[var(--primary)]">
            {reports.length} {t('decisionOverview.reports')}
          </span>
        )}
      </h2>

      {loading ? (
        <div className="text-sm text-[var(--text-tertiary)]">{t('decisionOverview.loading')}</div>
      ) : (
        <div className="flex-1 overflow-y-auto space-y-4">
          <div>
            <h3 className="text-sm font-medium text-[var(--text-secondary)] mb-2">{t('decisionOverview.reports')}</h3>
            {reports.length === 0 ? (
              <div className="text-sm text-[var(--text-tertiary)] py-2 border-l-2 border-[var(--border)] pl-3">{t('decisionOverview.noReports')}</div>
            ) : (
              <>
                <ul className="space-y-2">
                  {reports.map((r) => (
                    <li
                      key={r.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setSelectedReportId(r.id)}
                      onKeyDown={(e) => e.key === 'Enter' && setSelectedReportId(r.id)}
                      className="border border-[var(--border)] rounded-lg p-3 hover:border-[var(--primary)]/50 transition-colors cursor-pointer focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30 focus:ring-offset-2"
                    >
                      <div className="flex justify-between items-start gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-sm text-[var(--text-primary)]">{t('decisionOverview.reportId')}{r.id}</div>
                          <p className="text-sm text-[var(--text-secondary)] mt-1 line-clamp-2">{r.summary || t('decisionOverview.noSummary')}</p>
                          <div className="flex flex-wrap gap-2 mt-2">
                            {(r.content as Record<string, unknown>)?.report_type === 'predictive' && (
                              <span className="text-xs px-2 py-0.5 rounded badge-info">
                                {t('decisionOverview.predictive')}
                              </span>
                            )}
                            {r.severity && (
                              <span className={`text-xs px-2 py-0.5 rounded ${reportSeverityColor(r.severity)}`}>
                                {r.severity}
                              </span>
                            )}
                            <span className="text-xs text-[var(--text-tertiary)]">{reportStatusLabel(r.status)}</span>
                            {r.confidence != null && (
                              <span className="text-xs text-[var(--text-tertiary)]">{t('decisionOverview.confidence', { n: Math.round(r.confidence * 100) })}</span>
                            )}
                          </div>
                          <p className="text-xs text-[var(--primary)] mt-1">{t('decisionOverview.clickToOpen')}</p>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
                <ReportDetailModal
                  reportId={selectedReportId}
                  onClose={() => setSelectedReportId(null)}
                  onUpdated={() => {
                    loadData();
                    onReportAccepted?.();
                  }}
                />
              </>
            )}
          </div>

          <div>
            <h3 className="text-sm font-medium text-[var(--text-secondary)] mb-2">{t('decisionOverview.pendingProposals')}</h3>
            {proposals.length === 0 ? (
              <div className="text-sm text-[var(--text-tertiary)] py-2 border-l-2 border-[var(--border)] pl-3">{t('decisionOverview.noPendingProposals')}</div>
            ) : (
              <div className="space-y-3">
                {proposals.map((proposal) => (
                  <div
                    key={proposal.id}
                    className="border border-[var(--border)] rounded-lg p-3 hover:border-[var(--primary)]/50 transition-colors"
                  >
                    <div className="flex justify-between items-start mb-2">
                      <div className="flex-1">
                        <div className="font-semibold text-sm mb-1 text-[var(--text-primary)]">{t('decisionOverview.proposalId')}{proposal.id}</div>
                        <div className="text-xs text-[var(--text-secondary)] mb-2">{proposal['problem description']}</div>
                        <div className="text-xs text-[var(--text-tertiary)]">
                          {t('decisionOverview.sourceLabel')}: {proposal.source === 'agent' ? t('decisionOverview.sourceAgent') : t('decisionOverview.sourceRule')}
                          {proposal.spare_parts_class && ` • ${proposal.spare_parts_class}`}
                          {proposal.confidence && ` • ${t('decisionOverview.confidence', { n: Math.round(proposal.confidence * 100) })}`}
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2 mt-3">
                      <button
                        onClick={() => handleApprove(proposal.id)}
                        disabled={processing === proposal.id}
                        className="flex-1 py-2 px-3 bg-[var(--success)] text-white rounded-lg text-sm font-semibold hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-[var(--success)]/30 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        {processing === proposal.id ? t('decisionOverview.processing') : t('decisionOverview.approve')}
                      </button>
                      <button
                        onClick={() => handleDeny(proposal.id)}
                        disabled={processing === proposal.id}
                        className="flex-1 py-2 px-3 bg-[var(--error)]/10 text-[var(--error)] rounded-lg text-sm font-semibold hover:bg-[var(--error)]/20 focus:outline-none focus:ring-2 focus:ring-[var(--error)]/30 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        {t('decisionOverview.deny')}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}


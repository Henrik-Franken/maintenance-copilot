'use client';

import { useState, useEffect } from 'react';
import { getAnomalyEvents, getCases, getProposalsByRun, getTelemetry } from '@/lib/api/client';
import { useTranslation } from '@/hooks/useTranslation';
import { useIndustryConfig } from '@/lib/industry';
import type { AnomalyEvent, Case, MaintenanceProposal, TurbineMeasurement } from '@/lib/types';

interface ActivityLogProps {
  runId: number;
  onDeviceClick?: (deviceId: number) => void;
  /** Titel ausblenden, wenn in ein-/ausklappbarem Bereich (z. B. Simulation) */
  hideTitle?: boolean;
  /** Max. Anzahl Einträge (z. B. 3 für Live-Ticker in Story-Ansicht) */
  maxItems?: number;
  /** Kompakte Darstellung (z. B. für „Was passiert gerade“) */
  compact?: boolean;
}

interface ActivityItem {
  id: string;
  type: 'anomaly' | 'case' | 'proposal' | 'change';
  timestamp: string;
  title: string;
  description: string;
  severity?: 'low' | 'medium' | 'high' | 'critical';
  status?: string;
  deviceId?: number;
}

export default function ActivityLog({ runId, onDeviceClick, hideTitle, maxItems, compact }: ActivityLogProps) {
  const { t } = useTranslation();
  const config = useIndustryConfig();
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    try {
      const [anomalies, cases, proposals, telemetry] = await Promise.all([
        getAnomalyEvents(runId),
        getCases(runId),
        getProposalsByRun(runId),
        getTelemetry(runId, undefined, undefined, 50), // Letzte 50 Messungen
      ]);

      // Sicherstellen, dass alle Arrays definiert sind
      const safeAnomalies = Array.isArray(anomalies) ? anomalies : [];
      const safeCases = Array.isArray(cases) ? cases : [];
      const safeProposals = Array.isArray(proposals) ? proposals : [];
      const safeTelemetry = Array.isArray(telemetry) ? telemetry : [];

      const items: ActivityItem[] = [];

      // Anomalien (was kaputt gegangen ist)
      safeAnomalies
        .filter(a => !a.resolved)
        .forEach(anomaly => {
          const deviceId = Number(anomaly.device_id);
          const sev = anomaly.severity === 'high' ? t('activityLog.severityCritical') : anomaly.severity === 'medium' ? t('activityLog.severityMedium') : t('activityLog.severityLow');
          items.push({
            id: `anomaly-${anomaly.id}`,
            type: 'anomaly',
            timestamp: anomaly.detected_at,
            title: t('activityLog.typeAnomaly'),
            description: `${config.assetLabel} ${anomaly.device_id}: ${anomaly.event_type} – ${sev}`,
            severity: anomaly.severity,
            deviceId,
          });
        });

      // Starke Änderungen: pro Device und Änderungstyp nur ein Eintrag (Deduplizierung)
      // Key: deviceId + changeType, damit nicht mehrere Einträge pro Device flackern
      const changeKey = (d: number, t: 'vibration' | 'temperature' | 'power') => `${d}-${t}`;
      const deviceChanges = new Map<string, { deviceId: number; change: string; timestamp: string }>();

      const deviceGroups = new Map<number, TurbineMeasurement[]>();
      safeTelemetry.forEach(m => {
        if (!deviceGroups.has(m.device_id)) {
          deviceGroups.set(m.device_id, []);
        }
        deviceGroups.get(m.device_id)!.push(m);
      });

      // Weniger empfindlich: letzte 20 Messungen, höhere Schwellen
      const RECENT_WINDOW = 20;
      const VIBRATION_PCT = 70;
      const TEMP_DELTA_C = 25;
      const POWER_PCT = -40;

      deviceGroups.forEach((measurements, deviceId) => {
        if (measurements.length < 2) return;
        measurements.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
        const recent = measurements.slice(-RECENT_WINDOW);

        for (let i = 1; i < recent.length; i++) {
          const prev = recent[i - 1];
          const curr = recent[i];

          if (prev.vibration != null && curr.vibration != null && prev.vibration > 0) {
            const vibrationChange = ((curr.vibration - prev.vibration) / prev.vibration) * 100;
            if (isFinite(vibrationChange) && Math.abs(vibrationChange) > VIBRATION_PCT && Math.abs(vibrationChange) < 10000) {
              const key = changeKey(deviceId, 'vibration');
              if (!deviceChanges.has(key)) {
                const dir = vibrationChange > 0 ? t('activityLog.vibrationRisen') : t('activityLog.vibrationFallen');
                deviceChanges.set(key, {
                  deviceId,
                  change: `Vibration ${dir} (${vibrationChange.toFixed(1)}%)`,
                  timestamp: curr.timestamp,
                });
              }
              break;
            }
          }
        }
        for (let i = 1; i < recent.length; i++) {
          const prev = recent[i - 1];
          const curr = recent[i];
          if (prev.temperature != null && curr.temperature != null) {
            const tempChange = curr.temperature - prev.temperature;
            if (isFinite(tempChange) && tempChange > TEMP_DELTA_C && tempChange < 200) {
              const key = changeKey(deviceId, 'temperature');
              if (!deviceChanges.has(key)) {
                deviceChanges.set(key, {
                  deviceId,
                  change: `${t('activityLog.temperatureRisen')} (+${tempChange.toFixed(1)}°C)`,
                  timestamp: curr.timestamp,
                });
              }
              break;
            }
          }
        }
        for (let i = 1; i < recent.length; i++) {
          const prev = recent[i - 1];
          const curr = recent[i];
          if (prev.power != null && curr.power != null && prev.power > 0) {
            const powerChange = ((curr.power - prev.power) / prev.power) * 100;
            if (isFinite(powerChange) && powerChange < POWER_PCT && powerChange > -100) {
              const key = changeKey(deviceId, 'power');
              if (!deviceChanges.has(key)) {
                deviceChanges.set(key, {
                  deviceId,
                  change: `${t('activityLog.powerFallen')} (${powerChange.toFixed(1)}%)`,
                  timestamp: curr.timestamp,
                });
              }
              break;
            }
            if (curr.power <= 0 && prev.power > 0) {
              const key = changeKey(deviceId, 'power');
              if (!deviceChanges.has(key)) {
                const prevPowerNum = Number(prev.power) || 0;
                deviceChanges.set(key, {
                  deviceId,
                  change: t('activityLog.powerZeroBefore', { n: prevPowerNum.toFixed(1) }),
                  timestamp: curr.timestamp,
                });
              }
              break;
            }
          }
        }
      });

      // Key = "deviceId-changeType" damit React-Keys eindeutig sind (gleicher Timestamp pro Device möglich)
      Array.from(deviceChanges.entries()).forEach(([entryKey, change]) => {
        const deviceIdNum = Number(change.deviceId);
        items.push({
          id: `change-${entryKey}`,
          type: 'change',
          timestamp: change.timestamp,
          title: t('activityLog.typeChange'),
          description: `${config.assetLabel} ${change.deviceId}: ${change.change}`,
          severity: 'medium',
          deviceId: deviceIdNum,
        });
      });

      safeCases
        .filter(c => c.status !== 'resolved')
        .forEach(caseItem => {
          items.push({
            id: `case-${caseItem.id}`,
            type: 'case',
            timestamp: caseItem.created_at,
            title: t('activityLog.typeCase'),
            description: caseItem.analysis || `${t('activityLog.caseId')}${caseItem.id} – Status: ${caseItem.status}`,
            severity: caseItem.priority as any,
            status: caseItem.status,
          });
        });

      safeProposals
        .filter(p => p.approval_status === 'pending')
        .forEach(proposal => {
          items.push({
            id: `proposal-${proposal.id}`,
            type: 'proposal',
            timestamp: proposal.created_at,
            title: t('activityLog.typeProposal'),
            description: proposal['problem description'] || `${t('activityLog.proposalId')}${proposal.id}`,
            severity: 'medium',
            status: proposal.approval_status,
          });
        });

      items.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      setActivities(items.slice(0, maxItems ?? 25));
    } catch (err) {
      console.error('Error loading activity log:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // Auto-Refresh alle 3 Sekunden
    const interval = setInterval(loadData, 3000);
    return () => clearInterval(interval);
  }, [runId, maxItems]);

  const getActivityIcon = (type: ActivityItem['type']) => {
    switch (type) {
      case 'anomaly':
        return '⚠️';
      case 'case':
        return '🔧';
      case 'proposal':
        return '📋';
      case 'change':
        return '📊';
      default:
        return 'ℹ️';
    }
  };

  const getSeverityColor = (severity?: string) => {
    switch (severity) {
      case 'critical':
      case 'high':
        return 'activity-severity-high';
      case 'medium':
        return 'activity-severity-medium';
      case 'low':
        return 'activity-severity-low';
      default:
        return 'activity-severity-default';
    }
  };

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return t('activityLog.justNow');
    if (diffMins < 60) return t('activityLog.minutesAgo', { n: diffMins });
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return t('activityLog.hoursAgo', { n: diffHours });
    return date.toLocaleString(undefined, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  };

  const containerClass = compact ? 'p-2 flex flex-col bg-transparent border-0 rounded-none' : 'p-4 flex flex-col bg-transparent border-0 rounded-none';
  const containerStyle = compact ? undefined : { maxHeight: 'calc(100vh - 200px)', height: '100%' };

  return (
    <div className={containerClass} style={containerStyle}>
      {!hideTitle && (
        <h2 className={`font-semibold text-[var(--text-primary)] flex items-center gap-2 flex-shrink-0 ${compact ? 'text-sm mb-2' : 'text-lg mb-4'}`}>
          {!compact && <span className="text-xl">📋</span>}
          {t('activityLog.title')}
        </h2>
      )}

      {loading ? (
        <div className={`flex items-center justify-center text-[var(--text-tertiary)] ${compact ? 'text-xs py-1' : 'flex-1'}`}>
          {t('activityLog.loading')}
        </div>
      ) : activities.length === 0 ? (
        <div className={`flex flex-col items-center justify-center text-center rounded-lg bg-[var(--background-tertiary)] ${compact ? 'px-2 py-2' : 'flex-1 px-4 py-6'}`}>
          <span className={`font-medium text-[var(--text-secondary)] ${compact ? 'text-xs' : 'text-sm'}`}>{t('activityLog.noActivities')}</span>
          {!compact && <span className="text-xs mt-1 text-[var(--text-tertiary)]">{t('activityLog.noActivitiesHint')}</span>}
        </div>
      ) : (
        <div className={`overflow-y-auto min-h-0 ${compact ? 'space-y-1' : 'flex-1 space-y-2'}`}>
          {activities.map((activity) => (
            <div
              key={activity.id}
              className={`rounded-lg ${getSeverityColor(activity.severity)} transition-all hover:shadow-md ${activity.deviceId ? 'cursor-pointer' : ''} ${compact ? 'p-2' : 'p-3'}`}
              onClick={() => {
                if (activity.deviceId != null && onDeviceClick) {
                  const deviceIdNum = Number(activity.deviceId);
                  if (!isNaN(deviceIdNum)) onDeviceClick(deviceIdNum);
                }
              }}
            >
              <div className="flex items-start gap-2">
                <span className={`flex-shrink-0 ${compact ? 'text-base' : 'text-xl'}`}>{getActivityIcon(activity.type)}</span>
                <div className="flex-1 min-w-0">
                  <div className={`font-semibold text-[var(--text-primary)] ${compact ? 'text-xs' : 'text-sm'}`}>{activity.title}</div>
                  <div className={`text-[var(--text-secondary)] mt-0.5 ${compact ? 'text-[11px] truncate' : 'text-xs mt-1'}`}>{activity.description}</div>
                  <div className={`text-[var(--text-tertiary)] ${compact ? 'text-[10px] mt-0.5' : 'text-xs mt-1'}`}>{formatTime(activity.timestamp)}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

'use client';

import { useState, useEffect, useMemo } from 'react';
import { getCalendarByRun } from '@/lib/api/client';
import { useCalendarRunRealtime } from '@/hooks/useRealtime';
import { useTranslation } from '@/hooks/useTranslation';
import ReportDetailModal from '@/components/simulation/ReportDetailModal';
import type { Calendar } from '@/lib/types';

/** Report-ID aus Kalender-IDs vom Typ cal-report-<reportId>-... extrahieren (z. B. nach Report-Annahme). */
function getReportIdFromCalendarId(calendarId: string): number | null {
  if (!calendarId.startsWith('cal-report-')) return null;
  const parts = calendarId.split('-');
  if (parts.length < 3) return null;
  const num = parseInt(parts[2], 10);
  return Number.isFinite(num) ? num : null;
}

interface CalendarOverviewProps {
  runId: number;
  runStatus?: string;
  /** Nach Report-Annahme erhöhen, damit Kalender neu geladen wird */
  refreshTrigger?: number;
}

function getStatusColor(status?: string): string {
  switch (status) {
    case 'planned':
      return 'badge-primary';
    case 'in_transit':
      return 'badge-warning';
    case 'working':
      return 'badge-warning';
    case 'completed':
      return 'badge-success';
    default:
      return 'bg-[var(--background-tertiary)] text-[var(--text-secondary)]';
  }
}

function getWeekStart(d: Date): Date {
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(d);
  monday.setDate(diff);
  monday.setHours(0, 0, 0, 0);
  return monday;
}

/** Überlappt Eintrag die Zelle (dayCol, hour)? */
function entryOverlapsCell(entry: Calendar, weekStart: Date, dayCol: number, hour: number): boolean {
  const start = new Date(entry.start);
  const end = new Date(entry.end);
  const cellStart = new Date(weekStart);
  cellStart.setDate(weekStart.getDate() + dayCol);
  cellStart.setHours(hour, 0, 0, 0);
  const cellEnd = new Date(cellStart);
  cellEnd.setHours(hour + 1, 0, 0, 0);
  return start < cellEnd && end > cellStart;
}

/** Sucht in Titel, Ort, Datum/Zeit (formatierte Strings) */
function entryMatchesSearch(entry: Calendar, q: string): boolean {
  if (!q.trim()) return true;
  const lower = q.trim().toLowerCase();
  const title = (entry.title || '').toLowerCase();
  const location = (entry.location || '').toLowerCase();
  const startStr = new Date(entry.start).toLocaleString('de-DE').toLowerCase();
  const endStr = new Date(entry.end).toLocaleString('de-DE').toLowerCase();
  const kind = (entry.kind || '').toLowerCase();
  return title.includes(lower) || location.includes(lower) || startStr.includes(lower) || endStr.includes(lower) || kind.includes(lower);
}

const HOURS = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22];

export default function CalendarOverview({ runId, refreshTrigger }: CalendarOverviewProps) {
  const { t } = useTranslation();
  const [calendar, setCalendar] = useState<Calendar[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTeamId, setActiveTeamId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEntry, setSelectedEntry] = useState<Calendar | null>(null);
  const [reportIdForModal, setReportIdForModal] = useState<number | null>(null);

  const loadData = async () => {
    try {
      const calData = await getCalendarByRun(runId);
      setCalendar(Array.isArray(calData) ? calData : []);
    } catch (err) {
      console.error('Error loading calendar:', err);
      setCalendar([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [runId]);

  useEffect(() => {
    if (refreshTrigger != null && refreshTrigger > 0) loadData();
  }, [refreshTrigger]);

  useCalendarRunRealtime(runId, loadData);

  const weekStart = getWeekStart(new Date());
  const days: Date[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(weekStart);
    d.setDate(weekStart.getDate() + i);
    days.push(d);
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const noTeamLabel = t('calendar.noTeam');
  const teamIds = useMemo(
    () =>
      Array.from(new Set(calendar.map((e) => e.team_id || noTeamLabel))).sort((a, b) =>
        a === noTeamLabel ? 1 : b === noTeamLabel ? -1 : a.localeCompare(b)
      ),
    [calendar, noTeamLabel]
  );

  const effectiveTeamId = activeTeamId && teamIds.includes(activeTeamId) ? activeTeamId : teamIds[0] ?? null;
  useEffect(() => {
    if (teamIds.length === 0) return;
    setActiveTeamId((current) => (current && teamIds.includes(current) ? current : teamIds[0]));
  }, [teamIds]);

  const teamEntries = useMemo(
    () => calendar.filter((e) => (e.team_id || noTeamLabel) === effectiveTeamId),
    [calendar, effectiveTeamId, noTeamLabel]
  );

  const filteredEntries = useMemo(
    () => teamEntries.filter((e) => entryMatchesSearch(e, searchQuery)),
    [teamEntries, searchQuery]
  );

  function formatEntryTime(entry: Calendar): string {
    const start = new Date(entry.start);
    const end = new Date(entry.end);
    return `${start.toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' })} – ${end.toLocaleString(undefined, { timeStyle: 'short' })}`;
  }

  function WeekGrid({ entries }: { entries: Calendar[] }) {
    return (
      <table className="w-full border border-[var(--border)] rounded text-xs" style={{ minWidth: '560px' }}>
        <thead>
          <tr className="bg-[var(--background-tertiary)]">
            <th className="w-12 border-b border-r border-[var(--border)] p-1.5 text-left font-medium text-[var(--text-secondary)]">
              {t('calendar.time')}
            </th>
            {days.map((day) => {
              const isToday = day.getTime() === today.getTime();
              return (
                <th
                  key={day.toISOString()}
                  className="border-b border-r border-[var(--border)] p-1.5 text-center font-medium text-[var(--text-secondary)] last:border-r-0"
                >
                  <div>{day.toLocaleDateString(undefined, { weekday: 'short' })}</div>
                  <div className={isToday ? 'text-[var(--primary)] font-semibold' : ''}>
                    {day.toLocaleDateString(undefined, { day: '2-digit', month: '2-digit' })}
                    {isToday ? ` ${t('calendar.today')}` : ''}
                  </div>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {HOURS.map((hour) => (
            <tr key={hour} className="border-b border-[var(--border)] last:border-b-0">
              <td className="border-r border-[var(--border)] p-1 text-[var(--text-tertiary)] font-medium align-top w-12">
                {hour}:00
              </td>
              {[0, 1, 2, 3, 4, 5, 6].map((dayCol) => {
                const cellEntries = entries.filter((e) =>
                  entryOverlapsCell(e, weekStart, dayCol, hour)
                );
                return (
                  <td
                    key={dayCol}
                    className="border-r border-[var(--border)] p-1 align-top min-w-[70px] h-10 last:border-r-0 bg-white"
                  >
                    {cellEntries.length === 0 ? (
                      <span className="text-[var(--text-tertiary)]">—</span>
                    ) : (
                      <ul className="space-y-0.5">
                        {cellEntries.slice(0, 2).map((entry) => (
                          <li key={entry.id}>
                            <button
                              type="button"
                              onClick={() => setSelectedEntry(selectedEntry?.id === entry.id ? null : entry)}
                              className={`w-full text-left truncate block px-1.5 py-0.5 rounded ${getStatusColor(entry.kind)} hover:opacity-90`}
                              title={entry.title || t('calendar.appointment')}
                            >
                              {entry.title || t('calendar.appointment')}
                            </button>
                          </li>
                        ))}
                        {cellEntries.length > 2 && (
                          <li className="text-[var(--text-tertiary)] text-[10px]">+{cellEntries.length - 2}</li>
                        )}
                      </ul>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    );
  }

  return (
    <div className="bg-white border border-[var(--border)] rounded-xl shadow-[var(--shadow-md)] p-4 h-full flex flex-col min-h-0">
      <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-3">{t('calendar.title')}</h2>

      {loading ? (
        <div className="text-sm text-[var(--text-tertiary)]">{t('calendar.loading')}</div>
      ) : teamIds.length === 0 ? (
        <div className="text-sm text-[var(--text-tertiary)] py-2 border-l-2 border-[var(--border)] pl-3">{t('calendar.noAppointments')}</div>
      ) : (
        <>
          <div className="mb-3">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('calendar.searchPlaceholder')}
              className="w-full border border-[var(--border-dark)] rounded-lg px-3 py-2 text-sm placeholder:text-[var(--text-tertiary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30 focus:ring-offset-0"
              aria-label={t('calendar.searchPlaceholder')}
            />
            {searchQuery.trim() && (
              <p className="text-xs text-[var(--text-tertiary)] mt-1">
                {t('calendar.appointmentsCount', { n: filteredEntries.length, total: teamEntries.length })}
              </p>
            )}
          </div>

          {/* Team-Auswahl als Dropdown */}
          <div className="border-b border-[var(--border)] pb-2 mb-2">
            <label htmlFor="calendar-team-select" className="block text-sm font-medium text-[var(--text-secondary)] mb-1">
              {t('calendar.team')}
            </label>
            <select
              id="calendar-team-select"
              value={effectiveTeamId ?? ''}
              onChange={(e) => setActiveTeamId(e.target.value || null)}
              className="w-full max-w-xs border border-[var(--border)] rounded-lg px-3 py-2 text-sm bg-white text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30 focus:border-[var(--primary)]"
              aria-label={t('calendar.team')}
            >
              {teamIds.map((teamId) => (
                <option key={teamId} value={teamId}>
                  {teamId}
                </option>
              ))}
            </select>
          </div>

          {/* Wochenplan des gewählten Teams (gefiltert nach Suche) */}
          <div className="flex-1 overflow-auto min-h-0">
            <WeekGrid entries={filteredEntries} />
          </div>

          {/* Detailansicht bei Klick auf einen Termin */}
          {selectedEntry && (
            <div className="mt-3 p-3 rounded-lg border-2 border-[var(--primary)]/30 bg-[var(--background-secondary)]">
              <div className="flex justify-between items-start gap-2">
                <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                  {selectedEntry.title || t('calendar.appointment')}
                </h3>
                <button
                  type="button"
                  onClick={() => setSelectedEntry(null)}
                  className="text-[var(--text-tertiary)] hover:text-[var(--text-primary)] p-0.5"
                  aria-label={t('common.close')}
                >
                  ✕
                </button>
              </div>
              <dl className="mt-2 text-xs text-[var(--text-secondary)] space-y-1">
                <div><dt className="font-medium inline">{t('report.team')}: </dt><dd className="inline">{selectedEntry.team_id || '—'}</dd></div>
                <div><dt className="font-medium inline">{t('report.timeWindow')}: </dt><dd className="inline whitespace-nowrap">{formatEntryTime(selectedEntry)}</dd></div>
              </dl>
              {getReportIdFromCalendarId(selectedEntry.id) != null && (
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() => setReportIdForModal(getReportIdFromCalendarId(selectedEntry.id))}
                    className="px-3 py-1.5 text-sm font-medium rounded-lg bg-[var(--primary)] text-white hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/50"
                  >
                    {t('calendar.details')}
                  </button>
                </div>
              )}
            </div>
          )}

          {reportIdForModal != null && (
            <ReportDetailModal
              reportId={reportIdForModal}
              preferredTeamId={selectedEntry?.team_id ?? undefined}
              onClose={() => setReportIdForModal(null)}
              onUpdated={() => {
                setReportIdForModal(null);
                loadData();
              }}
            />
          )}
        </>
      )}
    </div>
  );
}

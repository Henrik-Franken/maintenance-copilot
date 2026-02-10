'use client';

import { useState, useEffect, useMemo } from 'react';
import { getCalendarByRun } from '@/lib/api/client';
import { useCalendarRunRealtime } from '@/hooks/useRealtime';
import { useTranslation } from '@/hooks/useTranslation';
import type { Calendar } from '@/lib/types';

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
                          <li
                            key={entry.id}
                            className={`truncate px-1.5 py-0.5 rounded ${getStatusColor(entry.kind)}`}
                            title={`${entry.title || t('calendar.appointment')} · ${new Date(entry.start).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`}
                          >
                            <span className="block truncate">{entry.title || t('calendar.appointment')}</span>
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

          {/* Reiter pro Team */}
          <div className="flex flex-wrap gap-1 border-b border-[var(--border)] pb-2 mb-2">
            {teamIds.map((teamId) => (
              <button
                key={teamId}
                type="button"
                onClick={() => setActiveTeamId(teamId)}
                className={`px-3 py-1.5 rounded-t-lg text-sm font-medium transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/30 focus:ring-offset-2 ${
                  effectiveTeamId === teamId
                    ? 'bg-[var(--primary)] text-white'
                    : 'bg-[var(--background-tertiary)] text-[var(--text-secondary)] hover:bg-[var(--background-secondary)]'
                }`}
              >
                {teamId}
              </button>
            ))}
          </div>

          {/* Wochenplan des gewählten Teams (gefiltert nach Suche) */}
          <div className="flex-1 overflow-auto min-h-0">
            <WeekGrid entries={filteredEntries} />
          </div>
        </>
      )}
    </div>
  );
}

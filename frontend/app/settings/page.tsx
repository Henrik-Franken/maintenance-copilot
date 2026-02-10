'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useTranslation } from '@/hooks/useTranslation';
import LanguageSwitcher from '@/components/shared/LanguageSwitcher';
import DatabaseOverviewModal from '@/components/shared/DatabaseOverviewModal';

type DbStatus = {
  configured: boolean;
  connected: boolean;
  error?: string;
};

export default function SettingsPage() {
  const { t } = useTranslation();
  const [dbStatus, setDbStatus] = useState<DbStatus | null>(null);
  const [showDbOverview, setShowDbOverview] = useState(false);
  const [clearingSimulations, setClearingSimulations] = useState(false);
  const [clearResult, setClearResult] = useState<{ success: boolean; message?: string } | null>(null);
  const [runningMigrations, setRunningMigrations] = useState(false);
  const [migrateResult, setMigrateResult] = useState<{ success: boolean; message?: string; results?: string[] } | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [seedResult, setSeedResult] = useState<{ success: boolean; message?: string } | null>(null);

  const loadStatus = async () => {
    try {
      const dbRes = await fetch('/api/db/status').catch(() => ({ ok: false, json: () => ({ configured: false, connected: false }) }));
      const db = await (dbRes as Response).json?.() ?? { configured: false, connected: false };
      setDbStatus(db);
    } catch (err) {
      setDbStatus({ configured: false, connected: false, error: String(err) });
    }
  };

  useEffect(() => {
    loadStatus();
  }, []);

  const runMigrations = async () => {
    setRunningMigrations(true);
    setMigrateResult(null);
    try {
      const response = await fetch('/api/db/migrate', { method: 'POST' });
      const data = await response.json();
      if (data.results && data.results.length > 0) {
        setMigrateResult({
          success: data.success,
          message: data.success ? 'Migrationen ausgeführt.' : 'Einige Migrationen übersprungen (bereits angewendet oder Fehler).',
          results: data.results,
        });
      } else {
        setMigrateResult({
          success: false,
          message: data.error || 'Unbekannter Fehler',
        });
      }
    } catch (err) {
      setMigrateResult({
        success: false,
        message: err instanceof Error ? err.message : 'Unbekannter Fehler',
      });
    } finally {
      setRunningMigrations(false);
    }
  };

  const runSeed = async () => {
    setSeeding(true);
    setSeedResult(null);
    try {
      const response = await fetch('/api/db/seed', { method: 'POST' });
      const data = await response.json();
      setSeedResult({
        success: data.success === true,
        message: data.success ? (data.message || 'Demo-Daten eingefügt.') : (data.error || 'Fehler beim Einfügen'),
      });
    } catch (err) {
      setSeedResult({
        success: false,
        message: err instanceof Error ? err.message : 'Unbekannter Fehler',
      });
    } finally {
      setSeeding(false);
    }
  };

  const clearAllSimulations = async () => {
    if (!confirm('Möchten Sie wirklich alle Simulationen löschen? Diese Aktion kann nicht rückgängig gemacht werden.')) {
      return;
    }

    setClearingSimulations(true);
    setClearResult(null);

    try {
      const response = await fetch('/api/simulations/clear', {
        method: 'POST',
      });

      const data = await response.json();

      if (data.success) {
        setClearResult({
          success: true,
          message: `Erfolgreich gelöscht: ${data.deleted.runs} Runs, ${data.deleted.measurements} Messwerte, ${data.deleted.anomalies} Anomalien`,
        });
        setTimeout(() => {
          loadStatus();
        }, 1000);
      } else {
        setClearResult({
          success: false,
          message: data.error || 'Fehler beim Löschen',
        });
      }
    } catch (err) {
      setClearResult({
        success: false,
        message: err instanceof Error ? err.message : 'Unbekannter Fehler',
      });
    } finally {
      setClearingSimulations(false);
    }
  };


  const btnBase = 'py-2.5 px-4 font-medium rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed';
  const btnPrimary = `${btnBase} bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)] focus:ring-[var(--primary)]`;

  return (
    <div className="w-full max-w-2xl mx-auto space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <LanguageSwitcher />
          <h1 className="text-2xl font-bold text-[var(--text-primary)] tracking-tight">{t('settings.title')}</h1>
        </div>
        <Link
          href="/"
          className="text-[var(--primary)] hover:underline font-medium focus:outline-none focus:ring-2 focus:ring-[var(--primary)] focus:ring-offset-2 rounded"
        >
          {t('settings.backToHome')}
        </Link>
      </div>

      <section className="bg-white border border-[var(--border)] rounded-xl p-6 shadow-md space-y-4">
        <h2 className="text-lg font-semibold text-[var(--text-primary)]">{t('settings.databasePostgres')}</h2>
        {dbStatus === null ? (
          <p className="text-[var(--text-secondary)]">{t('settings.loadingStatus')}</p>
        ) : (
          <>
            <div className="flex items-center gap-2">
              <span
                className={`inline-block w-3 h-3 rounded-full shrink-0 ${
                  dbStatus.connected ? 'bg-[var(--success)]' : dbStatus.configured ? 'bg-[var(--warning)]' : 'bg-[var(--gray-400)]'
                }`}
              />
              <span className="text-sm text-[var(--text-secondary)]">
                {!dbStatus.configured && t('settings.notConfigured')}
                {dbStatus.configured && dbStatus.connected && t('settings.connected')}
                {dbStatus.configured && !dbStatus.connected && `${t('settings.error')}: ${dbStatus.error || t('settings.unknown')}`}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setShowDbOverview(true)}
                disabled={!dbStatus.connected}
                className={`${btnPrimary}`}
              >
                Database Overview
              </button>
              <button
                onClick={runMigrations}
                disabled={!dbStatus.connected || runningMigrations}
                className={`${btnPrimary}`}
              >
                {runningMigrations ? 'Führe aus…' : 'Migrationen ausführen'}
              </button>
              <button
                onClick={runSeed}
                disabled={!dbStatus.connected || seeding}
                className={`${btnPrimary}`}
              >
                {seeding ? 'Füge ein…' : 'Demo-Daten einfügen'}
              </button>
              <button
                onClick={clearAllSimulations}
                disabled={!dbStatus.connected || clearingSimulations}
                className={`${btnBase} bg-[var(--error)] text-white hover:opacity-90 focus:ring-[var(--error)]`}
              >
                {clearingSimulations ? 'Lösche...' : 'Alle Simulationen löschen'}
              </button>
            </div>
            {migrateResult && (
              <div className={`mt-2 p-3 rounded-lg ${migrateResult.success ? 'bg-green-50 border border-green-200' : 'bg-amber-50 border border-amber-200'}`}>
                <p className={`text-sm ${migrateResult.success ? 'text-green-800' : 'text-amber-800'}`}>
                  {migrateResult.success ? '✅ ' : '⚠️ '}
                  {migrateResult.message}
                </p>
                {migrateResult.results && migrateResult.results.length > 0 && (
                  <ul className="text-xs mt-2 text-[var(--text-secondary)] list-disc list-inside">
                    {migrateResult.results.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            {seedResult && (
              <div className={`mt-2 p-3 rounded-lg ${seedResult.success ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'}`}>
                <p className={`text-sm ${seedResult.success ? 'text-green-800' : 'text-red-800'}`}>
                  {seedResult.success ? '✅ ' : '❌ '}
                  {seedResult.message}
                </p>
              </div>
            )}
            {clearResult && (
              <div className={`mt-2 p-3 rounded-lg ${clearResult.success ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'}`}>
                <p className={`text-sm ${clearResult.success ? 'text-green-800' : 'text-red-800'}`}>
                  {clearResult.success ? '✅ ' : '❌ '}
                  {clearResult.message}
                </p>
              </div>
            )}
          </>
        )}
      </section>

      <section className="bg-white border border-[var(--border)] rounded-xl p-6 shadow-md space-y-4">
        <h2 className="text-lg font-semibold text-[var(--text-primary)]">{t('settings.observability')}</h2>
        <p className="text-sm text-[var(--text-secondary)]">
          {t('settings.langfuseDescription')}
        </p>
        <div className="flex flex-wrap gap-2">
          <a
            href={process.env.NEXT_PUBLIC_LANGFUSE_URL || (typeof window !== 'undefined' ? `${window.location.protocol}//${window.location.hostname}:3001` : 'http://localhost:3001')}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex ${btnPrimary}`}
          >
            {t('settings.openLangfuse')}
          </a>
        </div>
        <p className="text-xs text-[var(--text-tertiary)]">
          {t('settings.langfusePort')}
        </p>
      </section>

      <DatabaseOverviewModal
        isOpen={showDbOverview}
        onClose={() => setShowDbOverview(false)}
      />
    </div>
  );
}

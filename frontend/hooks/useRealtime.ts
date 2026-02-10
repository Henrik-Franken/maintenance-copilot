import { useEffect } from 'react';

const POLLING_INTERVAL = parseInt(process.env.NEXT_PUBLIC_POLLING_INTERVAL_MS || '2000', 10);

/**
 * Polling-basierter Hook für Daten-Updates
 * Ersetzt Supabase Realtime mit regelmäßigem Polling
 */
export function useRealtime<T>(
  simulationId: number,
  loadData: () => Promise<void>
) {
  useEffect(() => {
    // Polling für Daten-Updates
    const interval = setInterval(loadData, POLLING_INTERVAL);
    return () => clearInterval(interval);
  }, [simulationId, loadData]);
}

export function useSimulationRealtime(simulationId: number, loadData: () => Promise<void>) {
  useRealtime(simulationId, loadData);
}

export function useIncidentsRealtime(simulationId: number, loadData: () => Promise<void>) {
  useRealtime(simulationId, loadData);
}

export function useProposalsRealtime(simulationId: number, loadData: () => Promise<void>) {
  useRealtime(simulationId, loadData);
}

export function usePlansRealtime(simulationId: number, loadData: () => Promise<void>) {
  useRealtime(simulationId, loadData);
}

export function useEventLogRealtime(simulationId: number, loadData: () => Promise<void>) {
  useRealtime(simulationId, loadData);
}

export function useCalendarRealtime(simulationId: number, loadData: () => Promise<void>) {
  useRealtime(simulationId, loadData);
}

// Neue Hooks für scenario_run System
export function useRunRealtime(runId: number, loadData: () => Promise<void>) {
  useEffect(() => {
    const interval = setInterval(loadData, POLLING_INTERVAL);
    return () => clearInterval(interval);
  }, [runId, loadData]);
}

export function useDecisionContextRealtime(runId: number, loadData: () => Promise<void>) {
  useRunRealtime(runId, loadData);
}

export function useCasesRealtime(runId: number, loadData: () => Promise<void>) {
  useRunRealtime(runId, loadData);
}

export function useProposalsRunRealtime(runId: number, loadData: () => Promise<void>) {
  useRunRealtime(runId, loadData);
}

export function useCalendarRunRealtime(runId: number, loadData: () => Promise<void>) {
  useRunRealtime(runId, loadData);
}

export function useAIActivityRealtime(runId: number, loadData: () => Promise<void>) {
  useRunRealtime(runId, loadData);
}

import { useState, useEffect } from 'react';
import { getSimulationById } from '@/lib/api/client';
import { useSimulationRealtime } from './useRealtime';
import type { Simulation } from '@/lib/types';

export function useSimulation(simulationId: number) {
  const [simulation, setSimulation] = useState<Simulation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const loadSimulation = async () => {
    try {
      setLoading(true);
      const data = await getSimulationById(simulationId);
      setSimulation(data);
      setError(null);
    } catch (err) {
      setError(err as Error);
      console.error('Error loading simulation:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (simulationId) {
      loadSimulation();
    }
  }, [simulationId]);

  // Realtime subscription
  useSimulationRealtime(simulationId, loadSimulation);

  return { simulation, loading, error, refetch: loadSimulation };
}

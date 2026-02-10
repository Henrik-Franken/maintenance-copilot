'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getSimulationById } from '@/lib/api/client';
import { pauseSimulation, resumeSimulation, restartSimulation } from '@/lib/simulation';
import TriggerEventDialog from '@/components/shared/TriggerEventDialog';
import type { Simulation } from '@/lib/types';

interface TopBarProps {
  simulationId: number;
}

export default function TopBar({ simulationId }: TopBarProps) {
  const router = useRouter();
  const [simulation, setSimulation] = useState<Simulation | null>(null);
  const [showTriggerDialog, setShowTriggerDialog] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadSimulation();
    // Polling für Updates (falls Realtime nicht verfügbar)
    const interval = setInterval(loadSimulation, 2000);
    return () => clearInterval(interval);
  }, [simulationId]);

  const loadSimulation = async () => {
    try {
      const data = await getSimulationById(simulationId);
      setSimulation(data);
    } catch (err) {
      console.error('Error loading simulation:', err);
    }
  };

  const handlePause = async () => {
    setLoading(true);
    try {
      await pauseSimulation(simulationId.toString());
      await loadSimulation();
    } catch (err) {
      console.error('Error pausing simulation:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleResume = async () => {
    setLoading(true);
    try {
      await resumeSimulation(simulationId.toString());
      await loadSimulation();
    } catch (err) {
      console.error('Error resuming simulation:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleRestart = async () => {
    if (!confirm('Möchten Sie die Simulation wirklich neu starten?')) return;
    setLoading(true);
    try {
      await restartSimulation(simulationId.toString());
      await loadSimulation();
    } catch (err) {
      console.error('Error restarting simulation:', err);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'running':
        return 'bg-green-500';
      case 'paused':
        return 'bg-yellow-500';
      case 'finished':
        return 'bg-gray-500';
      default:
        return 'bg-gray-300';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'running':
        return 'Läuft';
      case 'paused':
        return 'Pausiert';
      case 'finished':
        return 'Beendet';
      default:
        return 'Unbekannt';
    }
  };

  if (!simulation) {
    return <div className="bg-white border-b-2 border-gray-200 p-4">Lade...</div>;
  }

  return (
    <>
      <div className="bg-white border-b-2 border-gray-200 p-4">
        <div className="container mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <div className={`w-3 h-3 rounded-full ${getStatusColor(simulation.status)}`} />
              <span className="font-semibold text-black">
                {getStatusText(simulation.status)}
              </span>
            </div>
            <span className="text-gray-600">|</span>
            <span className="text-sm text-gray-700">
              Simulation ID: {simulation.id}
            </span>
            <span className="text-gray-600">|</span>
            <span className="text-sm text-gray-700">
              Modus: {simulation.mode === 'comparison' ? 'Vergleich' : 'Nur Agentic AI'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {simulation.status === 'running' ? (
              <button
                onClick={handlePause}
                disabled={loading}
                className="px-4 py-2 bg-yellow-500 text-white rounded-lg hover:bg-yellow-600 transition-colors disabled:opacity-50"
              >
                Pause
              </button>
            ) : simulation.status === 'paused' ? (
              <button
                onClick={handleResume}
                disabled={loading}
                className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors disabled:opacity-50"
              >
                Fortsetzen
              </button>
            ) : null}
            
            <button
              onClick={handleRestart}
              disabled={loading}
              className="px-4 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors disabled:opacity-50"
            >
              Neustart
            </button>
            
            <button
              onClick={() => setShowTriggerDialog(true)}
              disabled={loading || simulation.status !== 'running'}
              className="px-4 py-2 bg-primary text-text-inverse rounded-lg hover:bg-primary-hover transition-colors disabled:opacity-50"
            >
              Ereignis auslösen
            </button>
          </div>
        </div>
      </div>

      {showTriggerDialog && (
        <TriggerEventDialog
          simulationId={simulationId}
          onClose={() => setShowTriggerDialog(false)}
        />
      )}
    </>
  );
}

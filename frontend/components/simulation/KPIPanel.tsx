'use client';

import { useState, useEffect } from 'react';
import { getEventLogsBySimulation, getEventLogsByIncident } from '@/lib/api/client';
import type { EventLog } from '@/lib/types';

interface KPIPanelProps {
  simulationId: number;
  incidentId?: number;
}

export default function KPIPanel({ simulationId, incidentId }: KPIPanelProps) {
  const [events, setEvents] = useState<EventLog[]>([]);
  const [scope, setScope] = useState<'incident' | 'overall'>('overall');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadEvents();
    const interval = setInterval(loadEvents, 2000);
    return () => clearInterval(interval);
  }, [simulationId, incidentId, scope]);

  const loadEvents = async () => {
    try {
      const data = scope === 'incident' && incidentId
        ? await getEventLogsByIncident(incidentId)
        : await getEventLogsBySimulation(simulationId);
      setEvents(data);
    } catch (err) {
      console.error('Error loading events for KPIs:', err);
    } finally {
      setLoading(false);
    }
  };

  const calculateKPIs = () => {
    if (events.length === 0) {
      return {
        timeToDetect: 0,
        timeToDiagnose: 0,
        timeToDecide: 0,
        timeToPlan: 0,
        timeToDispatch: 0,
        manualTouchpoints: 0,
        escalations: 0,
        riskExposure: 0,
      };
    }

    const detectEvents = events.filter(e => e.phase === 'detect');
    const diagnoseEvents = events.filter(e => e.phase === 'diagnose');
    const decideEvents = events.filter(e => e.phase === 'decide');
    const planEvents = events.filter(e => e.phase === 'plan');
    const executeEvents = events.filter(e => e.phase === 'execute');

    const timeToDetect = detectEvents.length > 0
      ? new Date(detectEvents[0].timestamp).getTime() - new Date(events[0].timestamp).getTime()
      : 0;

    const timeToDiagnose = diagnoseEvents.length > 0 && detectEvents.length > 0
      ? new Date(diagnoseEvents[0].timestamp).getTime() - new Date(detectEvents[0].timestamp).getTime()
      : 0;

    const timeToDecide = decideEvents.length > 0 && diagnoseEvents.length > 0
      ? new Date(decideEvents[0].timestamp).getTime() - new Date(diagnoseEvents[0].timestamp).getTime()
      : 0;

    const timeToPlan = planEvents.length > 0 && decideEvents.length > 0
      ? new Date(planEvents[0].timestamp).getTime() - new Date(decideEvents[0].timestamp).getTime()
      : 0;

    const timeToDispatch = executeEvents.length > 0 && planEvents.length > 0
      ? new Date(executeEvents[0].timestamp).getTime() - new Date(planEvents[0].timestamp).getTime()
      : 0;

    const manualTouchpoints = events.filter(e => e.source === 'rule').length;
    const escalations = events.filter(e => e.type?.toLowerCase().includes('escalation')).length;
    const riskExposure = events.length * 10; // Vereinfachte Berechnung

    return {
      timeToDetect: Math.round(timeToDetect / 1000 / 60), // Minuten
      timeToDiagnose: Math.round(timeToDiagnose / 1000 / 60),
      timeToDecide: Math.round(timeToDecide / 1000 / 60),
      timeToPlan: Math.round(timeToPlan / 1000 / 60),
      timeToDispatch: Math.round(timeToDispatch / 1000 / 60),
      manualTouchpoints,
      escalations,
      riskExposure,
    };
  };

  const kpis = calculateKPIs();

  const formatTime = (minutes: number) => {
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h ${mins}min`;
  };

  if (loading) {
    return <div className="p-8 text-center text-gray-600">Lade KPIs...</div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-black">KPI Panel</h2>
        <div className="flex gap-2">
          <button
            onClick={() => setScope('overall')}
            className={`px-3 py-1 rounded text-sm ${
              scope === 'overall'
                ? 'bg-primary text-text-inverse'
                : 'bg-gray-200 text-black'
            }`}
          >
            Gesamt
          </button>
          <button
            onClick={() => setScope('incident')}
            disabled={!incidentId}
            className={`px-3 py-1 rounded text-sm ${
              scope === 'incident'
                ? 'bg-primary text-text-inverse'
                : 'bg-gray-200 text-black'
            } disabled:opacity-50`}
          >
            Dieses Ereignis
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="bg-gray-50 p-4 rounded-lg border-2 border-gray-200">
          <div className="text-sm text-gray-600">Time to Detect</div>
          <div className="text-2xl font-bold text-black">{formatTime(kpis.timeToDetect)}</div>
        </div>
        <div className="bg-gray-50 p-4 rounded-lg border-2 border-gray-200">
          <div className="text-sm text-gray-600">Time to Diagnose</div>
          <div className="text-2xl font-bold text-black">{formatTime(kpis.timeToDiagnose)}</div>
        </div>
        <div className="bg-gray-50 p-4 rounded-lg border-2 border-gray-200">
          <div className="text-sm text-gray-600">Time to Decide</div>
          <div className="text-2xl font-bold text-black">{formatTime(kpis.timeToDecide)}</div>
        </div>
        <div className="bg-gray-50 p-4 rounded-lg border-2 border-gray-200">
          <div className="text-sm text-gray-600">Time to Plan</div>
          <div className="text-2xl font-bold text-black">{formatTime(kpis.timeToPlan)}</div>
        </div>
        <div className="bg-gray-50 p-4 rounded-lg border-2 border-gray-200">
          <div className="text-sm text-gray-600">Time to Dispatch</div>
          <div className="text-2xl font-bold text-black">{formatTime(kpis.timeToDispatch)}</div>
        </div>
        <div className="bg-gray-50 p-4 rounded-lg border-2 border-gray-200">
          <div className="text-sm text-gray-600">Manuelle Touchpoints</div>
          <div className="text-2xl font-bold text-black">{kpis.manualTouchpoints}</div>
        </div>
        <div className="bg-gray-50 p-4 rounded-lg border-2 border-gray-200">
          <div className="text-sm text-gray-600">Eskalationen</div>
          <div className="text-2xl font-bold text-black">{kpis.escalations}</div>
        </div>
        <div className="bg-gray-50 p-4 rounded-lg border-2 border-gray-200">
          <div className="text-sm text-gray-600">Risk Exposure Score</div>
          <div className="text-2xl font-bold text-black">{kpis.riskExposure}</div>
        </div>
      </div>
    </div>
  );
}

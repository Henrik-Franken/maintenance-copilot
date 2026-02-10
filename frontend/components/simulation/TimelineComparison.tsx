'use client';

import { useState, useEffect } from 'react';
import { getEventLogsBySimulation } from '@/lib/api/client';
import type { EventLog } from '@/lib/types';

interface TimelineComparisonProps {
  simulationId: number;
  onIncidentClick: (incident: any) => void;
}

export default function TimelineComparison({ simulationId, onIncidentClick }: TimelineComparisonProps) {
  const [events, setEvents] = useState<EventLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadEvents();
    // Polling für Updates
    const interval = setInterval(loadEvents, 2000);
    return () => clearInterval(interval);
  }, [simulationId]);

  const loadEvents = async () => {
    try {
      const data = await getEventLogsBySimulation(simulationId);
      setEvents(data);
    } catch (err) {
      console.error('Error loading events:', err);
    } finally {
      setLoading(false);
    }
  };

  const ruleEvents = events.filter(e => e.source === 'rule');
  const agentEvents = events.filter(e => e.source === 'agent');

  const getPhaseColor = (phase?: string) => {
    switch (phase) {
      case 'detect':
        return 'bg-blue-500';
      case 'diagnose':
        return 'bg-yellow-500';
      case 'decide':
        return 'bg-orange-500';
      case 'plan':
        return 'bg-purple-500';
      case 'execute':
        return 'bg-green-500';
      default:
        return 'bg-gray-500';
    }
  };

  const getPhaseLabel = (phase?: string) => {
    switch (phase) {
      case 'detect':
        return 'Erkannt';
      case 'diagnose':
        return 'Diagnose';
      case 'decide':
        return 'Entscheidung';
      case 'plan':
        return 'Planung';
      case 'execute':
        return 'Durchführung';
      default:
        return 'Unbekannt';
    }
  };

  if (loading) {
    return <div className="p-8 text-center text-gray-600">Lade Timeline...</div>;
  }

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-bold text-black">Timeline Vergleich</h2>
      
      {/* Regelprozess Timeline */}
      <div>
        <h3 className="text-lg font-semibold text-black mb-2">Regelprozess (Sequenziell)</h3>
        <div className="space-y-2">
          {ruleEvents.length === 0 ? (
            <div className="text-gray-500 text-sm p-4">Keine Events</div>
          ) : (
            ruleEvents.map((event) => (
              <div
                key={event.id}
                className="flex items-center gap-4 p-2 hover:bg-gray-50 rounded cursor-pointer"
                onClick={() => event.incident_id && onIncidentClick({ id: event.incident_id })}
              >
                <div className={`w-4 h-4 rounded ${getPhaseColor(event.phase)}`} />
                <span className="text-sm text-gray-700">
                  {new Date(event.timestamp).toLocaleTimeString()}
                </span>
                <span className="text-sm font-medium text-black">
                  {getPhaseLabel(event.phase)}
                </span>
                {event.type && (
                  <span className="text-xs text-gray-500">({event.type})</span>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Agentic AI Timeline */}
      <div>
        <h3 className="text-lg font-semibold text-black mb-2">Agentic AI (Parallelisiert)</h3>
        <div className="space-y-2">
          {agentEvents.length === 0 ? (
            <div className="text-gray-500 text-sm p-4">Keine Events</div>
          ) : (
            agentEvents.map((event) => (
              <div
                key={event.id}
                className="flex items-center gap-4 p-2 hover:bg-gray-50 rounded cursor-pointer"
                onClick={() => event.incident_id && onIncidentClick({ id: event.incident_id })}
              >
                <div className={`w-4 h-4 rounded ${getPhaseColor(event.phase)}`} />
                <span className="text-sm text-gray-700">
                  {new Date(event.timestamp).toLocaleTimeString()}
                </span>
                <span className="text-sm font-medium text-black">
                  {getPhaseLabel(event.phase)}
                </span>
                {event.type && (
                  <span className="text-xs text-gray-500">({event.type})</span>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

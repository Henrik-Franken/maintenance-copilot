'use client';

import { useState, useEffect } from 'react';
import { getIncidentById, getProposalsByIncident, getPlansBySimulation, getEventLogsByIncident } from '@/lib/api/client';
import ProposalCard from '@/components/shared/ProposalCard';
import SparePartsStatus from '@/components/shared/SparePartsStatus';
import type { Incident, MaintenanceProposal, MaintenancePlan, EventLog } from '@/lib/types';

interface IncidentDrawerProps {
  incident: { id: number };
  simulationId: number;
  onClose: () => void;
}

export default function IncidentDrawer({ incident, simulationId, onClose }: IncidentDrawerProps) {
  const [incidentData, setIncidentData] = useState<Incident | null>(null);
  const [proposals, setProposals] = useState<MaintenanceProposal[]>([]);
  const [plans, setPlans] = useState<MaintenancePlan[]>([]);
  const [events, setEvents] = useState<EventLog[]>([]);
  const [activeTab, setActiveTab] = useState<'summary' | 'actions' | 'evidence' | 'proposals' | 'plan' | 'log'>('summary');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 2000);
    return () => clearInterval(interval);
  }, [incident.id, simulationId]);

  const loadData = async () => {
    try {
      const [incidentData, proposalsData, plansData, eventsData] = await Promise.all([
        getIncidentById(incident.id),
        getProposalsByIncident(incident.id),
        getPlansBySimulation(simulationId),
        getEventLogsByIncident(incident.id),
      ]);
      setIncidentData(incidentData);
      setProposals(proposalsData);
      setPlans(plansData.filter(p => p.incident_id === incident.id));
      setEvents(eventsData);
    } catch (err) {
      console.error('Error loading incident data:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading || !incidentData) {
    return (
      <div className="fixed right-0 top-0 h-full w-96 bg-white border-l-2 border-gray-200 shadow-xl z-40">
        <div className="p-8 text-center text-gray-600">Lade...</div>
      </div>
    );
  }

  const tabs = [
    { id: 'summary', label: 'Summary' },
    { id: 'actions', label: 'Actions' },
    { id: 'evidence', label: 'Evidence' },
    { id: 'proposals', label: 'Proposals' },
    { id: 'plan', label: 'Plan' },
    { id: 'log', label: 'Log' },
  ];

  return (
    <div className="fixed right-0 top-0 h-full w-96 bg-white border-l-2 border-gray-200 shadow-xl z-40 overflow-y-auto">
      <div className="sticky top-0 bg-white border-b-2 border-gray-200 p-4 flex items-center justify-between">
        <h2 className="text-xl font-bold text-black">Incident Details</h2>
        <button
          onClick={onClose}
          className="text-gray-600 hover:text-black text-2xl"
        >
          ×
        </button>
      </div>

      <div className="p-4">
        <div className="mb-4">
          <div className="text-sm text-gray-600">Incident ID</div>
          <div className="text-lg font-semibold text-black">{incidentData.id}</div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 mb-4 border-b-2 border-gray-200 pb-2">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-3 py-1 rounded text-sm transition-colors ${
                activeTab === tab.id
                  ? 'bg-primary text-text-inverse'
                  : 'bg-gray-100 text-black hover:bg-gray-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        <div className="space-y-4">
          {activeTab === 'summary' && (
            <div>
              <h3 className="font-semibold text-black mb-2">Beschreibung</h3>
              <p className="text-gray-700">{incidentData.Description || 'Keine Beschreibung'}</p>
              {incidentData.event_type && (
                <div className="mt-2">
                  <span className="text-sm text-gray-600">Typ: </span>
                  <span className="text-sm font-medium text-black">{incidentData.event_type}</span>
                </div>
              )}
              {incidentData.severity && (
                <div className="mt-2">
                  <span className="text-sm text-gray-600">Schweregrad: </span>
                  <span className="text-sm font-medium text-black capitalize">{incidentData.severity}</span>
                </div>
              )}
            </div>
          )}

          {activeTab === 'actions' && (
            <div>
              <h3 className="font-semibold text-black mb-2">Aktuelle Aktionen</h3>
              <div className="space-y-2">
                {events.filter(e => e.phase === 'execute').length > 0 ? (
                  events
                    .filter(e => e.phase === 'execute')
                    .map((event) => (
                      <div key={event.id} className="bg-gray-50 p-2 rounded">
                        <div className="text-sm font-medium text-black">{event.type}</div>
                        <div className="text-xs text-gray-600">
                          {new Date(event.timestamp).toLocaleString()}
                        </div>
                      </div>
                    ))
                ) : (
                  <p className="text-gray-500 text-sm">Keine aktiven Aktionen</p>
                )}
              </div>
            </div>
          )}

          {activeTab === 'evidence' && (
            <div>
              <h3 className="font-semibold text-black mb-2">Evidence</h3>
              <p className="text-gray-500 text-sm mb-4">
                Sensorwerte und Trends (Dummy-Daten für V1.0)
              </p>
              <div className="bg-gray-50 p-4 rounded">
                <div className="text-sm text-gray-600 mb-2">Sensorwerte</div>
                <div className="space-y-1 text-sm">
                  <div>Öl-Temperatur: {incidentData.params?.oil_temp || 'N/A'}°C</div>
                  <div>Vibration: {incidentData.params?.vibration || 'N/A'} g RMS</div>
                  <div>Leistung: {incidentData.params?.power_mw || 'N/A'} MW</div>
                </div>
              </div>
              {proposals.length > 0 && (
                <div className="mt-4">
                  <h4 className="text-sm font-semibold text-black mb-2">Ersatzteil Status</h4>
                  {proposals.map((proposal) => (
                    proposal.spare_parts_class && (
                      <div key={proposal.id} className="bg-gray-50 p-3 rounded mb-2">
                        <div className="text-xs text-gray-600 mb-1">
                          Proposal #{proposal.id} - {proposal.spare_parts_class}
                        </div>
                        <SparePartsStatus
                          sparePartsClass={proposal.spare_parts_class}
                          proposalId={proposal.id}
                        />
                      </div>
                    )
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'proposals' && (
            <div>
              <h3 className="font-semibold text-black mb-2">Maintenance Proposals</h3>
              <div className="space-y-4">
                {proposals.length === 0 ? (
                  <p className="text-gray-500 text-sm">Keine Proposals vorhanden</p>
                ) : (
                  proposals.map((proposal) => (
                    <ProposalCard
                      key={proposal.id}
                      proposal={proposal}
                      simulationId={simulationId}
                      onUpdate={loadData}
                    />
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'plan' && (
            <div>
              <h3 className="font-semibold text-black mb-2">Maintenance Plan</h3>
              {plans.length === 0 ? (
                <p className="text-gray-500 text-sm">Kein Plan vorhanden</p>
              ) : (
                plans.map((plan) => (
                  <div key={plan.id} className="bg-gray-50 p-4 rounded space-y-2">
                    <div>
                      <span className="text-sm text-gray-600">Status: </span>
                      <span className="text-sm font-medium text-black capitalize">{plan.status}</span>
                    </div>
                    <div>
                      <span className="text-sm text-gray-600">Team: </span>
                      <span className="text-sm font-medium text-black">{plan["maintenance_team_id"]}</span>
                    </div>
                    <div>
                      <span className="text-sm text-gray-600">Geplant: </span>
                      <span className="text-sm font-medium text-black">
                        {new Date(plan["scheduled_start"]).toLocaleString()}
                      </span>
                    </div>
                    {plan.eta && (
                      <div>
                        <span className="text-sm text-gray-600">ETA: </span>
                        <span className="text-sm font-medium text-black">
                          {new Date(plan.eta).toLocaleString()}
                        </span>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'log' && (
            <div>
              <h3 className="font-semibold text-black mb-2">Event Log</h3>
              <div className="space-y-2">
                {events.length === 0 ? (
                  <p className="text-gray-500 text-sm">Keine Events</p>
                ) : (
                  events.map((event) => (
                    <div key={event.id} className="bg-gray-50 p-2 rounded text-sm">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-medium text-black">{event.type}</span>
                        <span className="text-xs text-gray-600">
                          {new Date(event.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                      <div className="text-xs text-gray-600">
                        {event.phase && `Phase: ${event.phase} | `}
                        Source: {event.source}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

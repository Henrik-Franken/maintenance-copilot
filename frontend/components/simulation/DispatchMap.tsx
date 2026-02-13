'use client';

import { useState, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, CircleMarker, useMap } from 'react-leaflet';
import { getDevices, getMaintenanceTeams, getTurbineStates, getTeamPositions, getScenarioRunById, getIndustries } from '@/lib/api/client';
import { useRunRealtime } from '@/hooks/useRealtime';
import { useIndustry, useIndustryConfig } from '@/lib/industry';
import type { Device, MaintenanceTeam, TurbineRunState, TeamPosition } from '@/lib/types';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Komponente zum Zentrieren der Karte auf eine Turbine
function MapCenter({ center, zoom }: { center: [number, number]; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom);
  }, [map, center, zoom]);
  return null;
}

// Custom Icons für Transportmittel
function createTransportIcon(transportMode: string) {
  const iconUrl = transportMode === 'helicopter' 
    ? '🚁' 
    : transportMode === 'boat' 
    ? '⛵' 
    : '🚗';
  
  return L.divIcon({
    className: 'custom-transport-icon',
    html: `<div style="font-size: 24px; text-align: center;">${iconUrl}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

// Custom Icon für Turbinen-Status
function createTurbineIcon(color: string, blinking: boolean) {
  return L.divIcon({
    className: `custom-turbine-icon ${blinking ? 'blinking' : ''}`,
    html: `<div style="
      width: 20px;
      height: 20px;
      background-color: ${color};
      border: 2px solid white;
      border-radius: 50%;
      box-shadow: 0 0 10px ${color};
    "></div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  });
}

// Custom Icon für statische Teams (Theme-Primärfarbe)
function createStaticTeamIcon() {
  return L.divIcon({
    className: 'custom-team-icon',
    html: `<div style="
      width: 18px;
      height: 18px;
      background-color: var(--primary);
      border: 2px solid white;
      border-radius: 2px;
      box-shadow: 0 0 8px var(--primary);
      transform: rotate(45deg);
    "></div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

interface DispatchMapProps {
  runId: number;
  selectedDeviceId?: number;
  onDeviceClick?: (deviceId: number) => void;
}

export default function DispatchMap({ runId, selectedDeviceId, onDeviceClick }: DispatchMapProps) {
  const { industryCode } = useIndustry();
  const config = useIndustryConfig();
  const [devices, setDevices] = useState<Device[]>([]);
  const [teams, setTeams] = useState<MaintenanceTeam[]>([]);
  const [turbineStates, setTurbineStates] = useState<TurbineRunState[]>([]);
  const [teamPositions, setTeamPositions] = useState<TeamPosition[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusChanges, setStatusChanges] = useState<Map<number, number>>(new Map());
  const [mapCenter, setMapCenter] = useState<[number, number] | null>(null);
  const [mapZoom, setMapZoom] = useState(7);

  const loadData = async () => {
    try {
      // Industrie für Geräte: aus Kontext oder aus Run (wichtig für Telco, falls Kontext noch nicht gesetzt)
      let deviceIndustryCode = industryCode ?? undefined;
      if ((deviceIndustryCode == null || deviceIndustryCode === '') && runId) {
        const run = await getScenarioRunById(runId);
        if (run?.industry_id) {
          const industries = await getIndustries();
          const ind = industries.find((i: { id: number }) => i.id === run.industry_id);
          deviceIndustryCode = ind?.code ?? undefined;
        }
      }
      const [devicesData, teamsData, statesData, positionsData] = await Promise.all([
        getDevices(deviceIndustryCode),
        getMaintenanceTeams(runId),
        getTurbineStates(runId),
        getTeamPositions(runId),
      ]);
      
      // Track Status-Änderungen für Blink-Effekt
      const newStatusChanges = new Map<number, number>();
      statesData.forEach((state) => {
        const oldState = turbineStates.find(s => s.device_id === state.device_id);
        if (oldState && (
          oldState.mode !== state.mode ||
          oldState.fault_mode !== state.fault_mode ||
          oldState.repair_status !== state.repair_status
        )) {
          newStatusChanges.set(state.device_id, Date.now());
        }
      });
      if (newStatusChanges.size > 0) {
        setStatusChanges(newStatusChanges);
        // Blink-Effekt nach 3 Sekunden entfernen
        setTimeout(() => {
          setStatusChanges(new Map());
        }, 3000);
      }

      // Sicherstellen, dass Arrays nie undefined sind
      setDevices(Array.isArray(devicesData) ? devicesData : []);
      setTeams(Array.isArray(teamsData) ? teamsData : []);
      setTurbineStates(Array.isArray(statesData) ? statesData : []);
      setTeamPositions(Array.isArray(positionsData) ? positionsData : []);
      
      // Debug: Log Teams und Positionen
      console.log('Teams geladen:', teamsData.length, teamsData);
      console.log('Team Positionen:', positionsData.length, positionsData);
      
      // Prüfe Teams mit gültigen Koordinaten
      const teamsWithCoords = teamsData.filter(t => 
        t.lat != null && t.lon != null && 
        !isNaN(Number(t.lat)) && !isNaN(Number(t.lon))
      );
      console.log('Teams mit gültigen Koordinaten:', teamsWithCoords.length);
    } catch (err) {
      console.error('Error loading map data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [runId, industryCode]);

  // Polling alle 2 Sekunden
  useRunRealtime(runId, loadData);

  // Zentriere Karte auf ausgewählte Turbine
  useEffect(() => {
    if (selectedDeviceId) {
      console.log('DispatchMap: selectedDeviceId changed:', selectedDeviceId, typeof selectedDeviceId);
      console.log('DispatchMap: available devices:', devices.map(d => ({ id: d.id, name: d.name || d.Name, type: typeof d.id })));
      const device = devices.find(d => {
        const deviceId = Number(d.id);
        const selectedId = Number(selectedDeviceId);
        const match = deviceId === selectedId;
        console.log('DispatchMap: comparing device', deviceId, typeof deviceId, 'with selected', selectedId, typeof selectedId, 'match:', match);
        return match;
      });
      if (device) {
        const lat = parseFloat(device.latitude || device.Latitude || '0');
        const lon = parseFloat(device.Longitude || '0');
        console.log('DispatchMap: found device', device.name || device.Name, 'centering on:', lat, lon);
        if (!isNaN(lat) && !isNaN(lon)) {
          setMapCenter([lat, lon]);
          setMapZoom(12); // Zoom auf Turbine
        } else {
          console.error('DispatchMap: invalid coordinates for device', device.id, lat, lon);
        }
      } else {
        console.error('DispatchMap: device not found for selectedDeviceId:', selectedDeviceId, 'Available device IDs:', devices.map(d => d.id));
      }
    } else {
      // Zurück zur Übersicht
      setMapCenter(null);
      setMapZoom(7);
    }
  }, [selectedDeviceId, devices]);

  const getTurbineStatus = (deviceId: number) => {
    const state = turbineStates.find(s => s.device_id === deviceId);
    if (!state) return { color: '#9ca3af', blinking: false, label: 'Unbekannt' };
    
    // Rot = Blockiert/Fehler (fault, nicht repariert)
    if (state.mode === 'fault' && state.fault_mode !== 'none' && state.repair_status !== 'done') {
      const isBlinking = statusChanges.has(deviceId) && 
        (Date.now() - (statusChanges.get(deviceId) || 0)) < 3000;
      return { color: '#dc2626', blinking: isBlinking, label: 'Blockiert' };
    }
    
    // Orange = Wartung erforderlich / in Arbeit
    if (state.repair_status === 'in_progress' || (state.mode === 'fault' && state.fault_mode !== 'none')) {
      const isBlinking = statusChanges.has(deviceId) && 
        (Date.now() - (statusChanges.get(deviceId) || 0)) < 3000;
      return { color: '#ea580c', blinking: isBlinking, label: 'Wartung erforderlich' };
    }
    
    // Grün = Normalbetrieb
    return { color: '#16a34a', blinking: false, label: 'Normal' };
  };

  if (loading) {
    return <div className="h-96 flex items-center justify-center text-[var(--text-tertiary)]">Lade Karte...</div>;
  }

  // Zentrum auf Norddeutschland oder ausgewählte Turbine
  const center: [number, number] = mapCenter || [53.5, 9.0];

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold text-[var(--text-primary)]">Dispatch Karte</h2>
      {!loading && (!devices || devices.length === 0) && (
        <div className="rounded-xl px-4 py-2 text-sm border border-[var(--warning)]/50 bg-[var(--warning)]/10 text-[var(--warning)]">
          Keine {config.assetLabelPlural}/Geräte in der Datenbank. Unter <a href="/settings" className="underline font-medium text-[var(--primary)] hover:no-underline">Einstellungen</a> Demo-Daten einfügen oder Geräte anlegen, damit sie hier erscheinen.
        </div>
      )}
      <div className="h-96 w-full rounded-xl overflow-hidden border border-[var(--border)] relative">
        <style jsx>{`
          .blinking {
            animation: blink 1s infinite;
          }
          @keyframes blink {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.3; }
          }
        `}</style>
        <MapContainer
          center={center}
          zoom={mapZoom}
          style={{ height: '100%', width: '100%' }}
        >
          {mapCenter && <MapCenter center={mapCenter} zoom={mapZoom} />}
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          />
          
          {/* Device Markers mit Status-Farben */}
          {devices && Array.isArray(devices) && devices.map((device) => {
            const lat = parseFloat(device.latitude || device.Latitude || '0');
            const lon = parseFloat(device.Longitude || '0');
            if (isNaN(lat) || isNaN(lon)) return null;
            
            const status = getTurbineStatus(device.id);
            const icon = createTurbineIcon(status.color, status.blinking);
            
            // Vergleiche als Numbers für korrektes Matching
            const deviceIdNum = Number(device.id);
            const selectedIdNum = selectedDeviceId ? Number(selectedDeviceId) : null;
            const isSelected = selectedIdNum !== null && deviceIdNum === selectedIdNum;
            
            return (
              <Marker 
                key={device.id} 
                position={[lat, lon]} 
                icon={icon}
                eventHandlers={{
                  click: () => {
                    if (onDeviceClick) {
                      onDeviceClick(device.id);
                    }
                  }
                }}
              >
                <Popup>
                  <div>
                    <strong>{device.name || device.Name || `Device ${device.id}`}</strong>
                    <br />
                    {device["Device Type"] || device["Device Type"]}
                    <br />
                    <span style={{ color: status.color, fontWeight: 'bold' }}>
                      Status: {status.label}
                    </span>
                    {onDeviceClick && (
                      <>
                        <br />
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                            if (onDeviceClick) {
                              onDeviceClick(device.id);
                            }
                          }}
                          className="mt-2 px-3 py-1 bg-[var(--primary)] text-white rounded-lg text-xs hover:opacity-90 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/50"
                        >
                          Details anzeigen
                        </button>
                      </>
                    )}
                  </div>
                </Popup>
              </Marker>
            );
          })}

          {/* Team Markers mit Transportmittel-Icons */}
          {teamPositions && Array.isArray(teamPositions) && teamPositions.map((position) => {
            const team = teams.find(t => t.id === position.team_id);
            if (!team) return null;

            const icon = createTransportIcon(position.transport_mode);
            
            return (
              <div key={position.id}>
                <Marker
                  position={[position.current_lat, position.current_lon]}
                  icon={icon}
                >
                  <Popup>
                    <div>
                      <strong>{position.team_id}</strong>
                      <br />
                      Transport: {position.transport_mode}
                      <br />
                      Fortschritt: {Math.round(position.route_progress * 100)}%
                      {position.estimated_arrival && (
                        <>
                          <br />
                          ETA: {new Date(position.estimated_arrival).toLocaleTimeString('de-DE')}
                        </>
                      )}
                    </div>
                  </Popup>
                </Marker>
                
                {/* Route-Visualisierung */}
                {position.route_start_lat != null && position.route_end_lat != null && 
                 position.route_start_lon != null && position.route_end_lon != null && (
                  <Polyline
                    positions={[
                      [position.route_start_lat, position.route_start_lon!],
                      [position.current_lat, position.current_lon],
                      [position.route_end_lat, position.route_end_lon!],
                    ]}
                    color={position.transport_mode === 'helicopter' ? 'blue' : 
                           position.transport_mode === 'boat' ? 'cyan' : 'orange'}
                    weight={3}
                    opacity={0.7}
                  />
                )}
              </div>
            );
          })}

          {/* Statische Team-Marker (wenn nicht in Bewegung oder an ursprünglicher Position) */}
          {teams && Array.isArray(teams) && teams
            .filter(team => {
              // Prüfe ob Team gültige Koordinaten hat
              const lat = Number(team.lat);
              const lon = Number(team.lon);
              if (isNaN(lat) || isNaN(lon)) {
                console.log('Team ohne gültige Koordinaten:', team.id, team.lat, team.lon);
                return false;
              }
              
              // Zeige Team immer an, wenn es gültige Koordinaten hat
              // Wenn es eine aktive Position gibt, wird diese verwendet, sonst die ursprüngliche Position
              return true;
            })
            .filter(team => team != null)
            .map((team) => {
              // Verwende aktuelle Position falls vorhanden, sonst ursprüngliche Position
              const teamPosition = teamPositions.find(tp => tp.team_id === team.id);
              const lat = Number(team.lat);
              const lon = Number(team.lon);
              const position: [number, number] = teamPosition 
                ? [teamPosition.current_lat, teamPosition.current_lon]
                : [lat, lon];
              
              return (
                <Marker key={team.id} position={position} icon={createStaticTeamIcon()}>
                  <Popup>
                    <div>
                      <strong>{team.id}</strong>
                      <br />
                      Status: {team.status || 'idle'}
                      {teamPosition && (
                        <>
                          <br />
                          <span className="text-xs text-[var(--text-tertiary)]">
                            Position: {teamPosition.current_lat.toFixed(4)}, {teamPosition.current_lon.toFixed(4)}
                          </span>
                        </>
                      )}
                    </div>
                  </Popup>
                </Marker>
              );
            })}
        </MapContainer>
      </div>
      
      {/* Legende */}
      <div className="flex flex-wrap gap-4 text-sm text-[var(--text-secondary)]">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-full shrink-0" style={{ backgroundColor: 'var(--success)' }}></div>
          <span>Normal</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-full shrink-0" style={{ backgroundColor: 'var(--warning)' }}></div>
          <span>Wartung erforderlich</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-full shrink-0" style={{ backgroundColor: 'var(--error)' }}></div>
          <span>Blockiert</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 shrink-0" style={{ backgroundColor: 'var(--primary)', transform: 'rotate(45deg)', borderRadius: '2px' }}></div>
          <span>Wartungsteamstandort</span>
        </div>
        <div className="flex items-center gap-2">
          <span>🚗</span>
          <span>Auto</span>
        </div>
        <div className="flex items-center gap-2">
          <span>🚁</span>
          <span>Helikopter</span>
        </div>
        <div className="flex items-center gap-2">
          <span>⛵</span>
          <span>Boot</span>
        </div>
      </div>
    </div>
  );
}

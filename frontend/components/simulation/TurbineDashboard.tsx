'use client';

import { useState, useEffect } from 'react';
import { getDeviceById, getTelemetry, getTurbineStates, getAnomalyEvents } from '@/lib/api/client';
import { useRunRealtime } from '@/hooks/useRealtime';
import { useIndustryConfig } from '@/lib/industry';
import type { Device, TurbineMeasurement, TurbineRunState, AnomalyEvent } from '@/lib/types';

// Timeline Chart Komponente
function TimelineChart({ data }: { data: TurbineMeasurement[] }) {
  if (data.length === 0) return null;

  const width = 800;
  const height = 200;
  const padding = { top: 20, right: 20, bottom: 40, left: 60 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  // Sortiere Daten nach Timestamp (älteste zuerst für Chart)
  const sortedData = [...data].sort((a, b) => 
    new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );

  // Berechne Min/Max für Normalisierung
  const powerValues = sortedData.map(d => Number(d.power) || 0);
  const vibrationValues = sortedData.map(d => Number(d.vibration) || 0);
  const tempValues = sortedData.map(d => Number(d.temperature) || 0);

  const powerMax = Math.max(...powerValues, 1);
  const vibrationMax = Math.max(...vibrationValues, 1);
  const tempMax = Math.max(...tempValues, 1);

  // Konvertiere Daten zu Koordinaten
  const getX = (index: number) => (index / (sortedData.length - 1 || 1)) * chartWidth;
  const getPowerY = (value: number) => chartHeight - (value / powerMax) * chartHeight;
  const getVibrationY = (value: number) => chartHeight - (value / vibrationMax) * chartHeight;
  const getTempY = (value: number) => chartHeight - (value / tempMax) * chartHeight;

  // Erstelle Pfade für die Linien
  const powerPath = sortedData
    .map((d, i) => {
      const x = getX(i);
      const y = getPowerY(Number(d.power) || 0);
      return i === 0 ? `M ${x} ${y}` : `L ${x} ${y}`;
    })
    .join(' ');

  const vibrationPath = sortedData
    .map((d, i) => {
      const x = getX(i);
      const y = getVibrationY(Number(d.vibration) || 0);
      return i === 0 ? `M ${x} ${y}` : `L ${x} ${y}`;
    })
    .join(' ');

  const tempPath = sortedData
    .map((d, i) => {
      const x = getX(i);
      const y = getTempY(Number(d.temperature) || 0);
      return i === 0 ? `M ${x} ${y}` : `L ${x} ${y}`;
    })
    .join(' ');

  // Zeit-Labels
  const timeLabels = sortedData.filter((_, i) => 
    i === 0 || i === sortedData.length - 1 || i % Math.ceil(sortedData.length / 4) === 0
  );

  return (
    <div className="w-full overflow-x-auto">
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="w-full">
        <g transform={`translate(${padding.left}, ${padding.top})`}>
          {/* Grid-Linien */}
          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
            const y = chartHeight * (1 - ratio);
            return (
              <line
                key={ratio}
                x1={0}
                y1={y}
                x2={chartWidth}
                y2={y}
                stroke="#e5e7eb"
                strokeWidth="1"
                strokeDasharray="2,2"
              />
            );
          })}

          {/* Y-Achsen Labels (Power) */}
          {[0, 0.5, 1].map((ratio) => {
            const y = chartHeight * (1 - ratio);
            const value = powerMax * ratio;
            return (
              <text
                key={`power-${ratio}`}
                x={-10}
                y={y + 4}
                textAnchor="end"
                fontSize="10"
                fill="#666"
              >
                {value.toFixed(0)}
              </text>
            );
          })}

          {/* Zeit-Labels auf X-Achse */}
          {timeLabels.map((d, idx) => {
            const i = sortedData.indexOf(d);
            const x = getX(i);
            return (
              <g key={idx}>
                <line
                  x1={x}
                  y1={chartHeight}
                  x2={x}
                  y2={chartHeight + 5}
                  stroke="#666"
                  strokeWidth="1"
                />
                <text
                  x={x}
                  y={chartHeight + 20}
                  textAnchor="middle"
                  fontSize="9"
                  fill="#666"
                  transform={`rotate(-45 ${x} ${chartHeight + 20})`}
                >
                  {new Date(d.timestamp).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}
                </text>
              </g>
            );
          })}

          {/* Power-Linie (Blau) */}
          <path
            d={powerPath}
            fill="none"
            stroke="#3B82F6"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Vibration-Linie (Orange) */}
          <path
            d={vibrationPath}
            fill="none"
            stroke="#F59E0B"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Temperatur-Linie (Rot) */}
          <path
            d={tempPath}
            fill="none"
            stroke="#EF4444"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      </svg>

      {/* Legende */}
      <div className="flex items-center justify-center gap-6 mt-4 text-sm">
        <div className="flex items-center gap-2">
          <div className="w-4 h-0.5 bg-blue-500"></div>
          <span>Leistung (kW)</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-0.5 bg-orange-500"></div>
          <span>Vibration (mm/s)</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-0.5 bg-red-500"></div>
          <span>Temperatur (°C)</span>
        </div>
      </div>
    </div>
  );
}

interface TurbineDashboardProps {
  runId: number;
  deviceId: number;
  onClose: () => void;
}

export default function TurbineDashboard({ runId, deviceId, onClose }: TurbineDashboardProps) {
  const config = useIndustryConfig();
  const [device, setDevice] = useState<Device | null>(null);
  const [currentState, setCurrentState] = useState<TurbineRunState | null>(null);
  const [telemetry, setTelemetry] = useState<TurbineMeasurement[]>([]);
  const [anomalies, setAnomalies] = useState<AnomalyEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState<'1h' | '6h' | '24h' | '7d'>('24h');

  const loadData = async () => {
    try {
      const [deviceData, statesData, telemetryData, anomaliesData] = await Promise.all([
        getDeviceById(deviceId),
        getTurbineStates(runId),
        getTelemetry(runId, deviceId, undefined, 100),
        getAnomalyEvents(runId, deviceId),
      ]);

      setDevice(deviceData);
      const safeStates = Array.isArray(statesData) ? statesData : [];
      setCurrentState(safeStates.find(s => s.device_id === deviceId) || null);
      setTelemetry(Array.isArray(telemetryData) ? telemetryData : []);
      const safeAnomalies = Array.isArray(anomaliesData) ? anomaliesData : [];
      setAnomalies(safeAnomalies.filter(a => !a.resolved));
    } catch (err) {
      console.error('Error loading turbine data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [runId, deviceId, timeRange]);

  // Auto-Refresh alle 3 Sekunden
  useRunRealtime(runId, loadData);

  if (loading) {
    return (
      <div className="bg-white border-2 border-gray-200 rounded-lg p-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-gray-500">Lade {config.assetLabelPlural}-Daten...</div>
        </div>
      </div>
    );
  }

  if (!device) {
    return (
      <div className="bg-white border-2 border-gray-200 rounded-lg p-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-gray-500">{config.assetLabel} nicht gefunden</div>
        </div>
      </div>
    );
  }

  const latestMeasurement = telemetry[0] || null;
  const statusColor = currentState?.mode === 'fault' ? 'red' : 
                     currentState?.repair_status === 'in_progress' ? 'yellow' : 'green';

  return (
    <div className="bg-white border-2 border-gray-200 rounded-lg p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-black">
            {device.name || device.Name || `${config.assetLabel} #${deviceId}`}
          </h2>
          <p className="text-sm text-gray-600 mt-1">
            {device["Device Type"] || config.assetLabel}
          </p>
        </div>
        <button
          onClick={onClose}
          className="px-4 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300"
        >
          ✕ Schließen
        </button>
      </div>

      {/* Status Badge */}
      <div className="mb-6">
        <span
          className={`inline-block px-4 py-2 rounded-full text-white font-semibold ${
            statusColor === 'red' ? 'bg-red-500' :
            statusColor === 'yellow' ? 'bg-yellow-500' : 'bg-green-500'
          }`}
        >
          {currentState?.mode === 'fault' ? 'Fehler' :
           currentState?.repair_status === 'in_progress' ? 'Wartung' : 'Normal'}
        </span>
      </div>

      {/* Aktuelle Werte */}
      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-4">Aktuelle Werte</h3>
        {latestMeasurement ? (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div className="bg-gray-50 p-4 rounded-lg">
              <div className="text-sm text-gray-600">Leistung</div>
              <div className="text-2xl font-bold text-gray-900">
                {latestMeasurement.power != null ? Number(latestMeasurement.power).toFixed(1) : 'N/A'} kW
              </div>
            </div>
            <div className="bg-gray-50 p-4 rounded-lg">
              <div className="text-sm text-gray-600">Drehzahl</div>
              <div className="text-2xl font-bold text-gray-900">
                {latestMeasurement.rpm != null ? Number(latestMeasurement.rpm).toFixed(0) : 'N/A'} rpm
              </div>
            </div>
            <div className="bg-gray-50 p-4 rounded-lg">
              <div className="text-sm text-gray-600">Vibration</div>
              <div className="text-2xl font-bold text-gray-900">
                {latestMeasurement.vibration != null ? Number(latestMeasurement.vibration).toFixed(2) : 'N/A'} mm/s
              </div>
            </div>
            <div className="bg-gray-50 p-4 rounded-lg">
              <div className="text-sm text-gray-600">Temperatur</div>
              <div className="text-2xl font-bold text-gray-900">
                {latestMeasurement.temperature != null ? Number(latestMeasurement.temperature).toFixed(1) : 'N/A'} °C
              </div>
            </div>
            <div className="bg-gray-50 p-4 rounded-lg">
              <div className="text-sm text-gray-600">Öldruck</div>
              <div className="text-2xl font-bold text-gray-900">
                {latestMeasurement.oil_pressure != null ? Number(latestMeasurement.oil_pressure).toFixed(1) : 'N/A'} bar
              </div>
            </div>
            <div className="bg-gray-50 p-4 rounded-lg">
              <div className="text-sm text-gray-600">Windgeschwindigkeit</div>
              <div className="text-2xl font-bold text-gray-900">
                {latestMeasurement.wind_speed != null ? Number(latestMeasurement.wind_speed).toFixed(1) : 'N/A'} m/s
              </div>
            </div>
          </div>
        ) : (
          <div className="text-gray-500">Keine Messwerte verfügbar</div>
        )}
      </div>

      {/* Historische Werte */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">Historische Werte</h3>
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value as any)}
            className="px-3 py-1 border border-gray-300 rounded text-sm"
          >
            <option value="1h">Letzte Stunde</option>
            <option value="6h">Letzte 6 Stunden</option>
            <option value="24h">Letzte 24 Stunden</option>
            <option value="7d">Letzte 7 Tage</option>
          </select>
        </div>
        {telemetry.length > 0 ? (
          <div className="bg-gray-50 p-4 rounded-lg">
            <div className="text-sm text-gray-600 mb-4">
              {telemetry.length} Messungen verfügbar
            </div>
            {/* Timeline Chart */}
            <TimelineChart data={telemetry.slice(0, 50)} />
          </div>
        ) : (
          <div className="text-gray-500">Keine historischen Daten verfügbar</div>
        )}
      </div>

      {/* Anomalien */}
      {anomalies.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold mb-4">Aktive Anomalien</h3>
          <div className="space-y-2">
            {anomalies.map((anomaly) => (
              <div
                key={anomaly.id}
                className={`p-3 rounded-lg border-l-4 ${
                  anomaly.severity === 'high' ? 'border-red-500 bg-red-50' :
                  anomaly.severity === 'medium' ? 'border-yellow-500 bg-yellow-50' :
                  'border-blue-500 bg-blue-50'
                }`}
              >
                <div className="font-semibold">{anomaly.event_type}</div>
                <div className="text-sm text-gray-600">
                  {new Date(anomaly.detected_at).toLocaleString('de-DE')}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

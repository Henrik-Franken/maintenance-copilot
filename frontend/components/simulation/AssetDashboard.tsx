'use client';

import { useState, useEffect } from 'react';
import { getDeviceById, getTelemetry, getTurbineStates, getAnomalyEvents } from '@/lib/api/client';
import { useRunRealtime } from '@/hooks/useRealtime';
import { useIndustryConfig } from '@/lib/industry';
import type { Device, TurbineMeasurement, TurbineRunState, AnomalyEvent } from '@/lib/types';

function TimelineChart({ data }: { data: TurbineMeasurement[] }) {
  if (data.length === 0) return null;
  const width = 800;
  const height = 200;
  const padding = { top: 20, right: 20, bottom: 40, left: 60 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  const sortedData = [...data].sort((a, b) =>
    new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );
  const powerValues = sortedData.map((d) => Number(d.power) ?? 0);
  const powerMax = Math.max(...powerValues, 1);
  const getX = (index: number) => (index / (sortedData.length - 1 || 1)) * chartWidth;
  const getPowerY = (value: number) => chartHeight - (value / powerMax) * chartHeight;
  const powerPath = sortedData
    .map((d, i) => {
      const x = getX(i);
      const y = getPowerY(Number(d.power) ?? 0);
      return i === 0 ? `M ${x} ${y}` : `L ${x} ${y}`;
    })
    .join(' ');
  return (
    <div className="w-full overflow-x-auto">
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="w-full">
        <g transform={`translate(${padding.left}, ${padding.top})`}>
          <path d={powerPath} fill="none" stroke="#3B82F6" strokeWidth="2" />
        </g>
      </svg>
    </div>
  );
}

interface AssetDashboardProps {
  runId: number;
  deviceId: number;
  onClose: () => void;
}

export default function AssetDashboard({ runId, deviceId, onClose }: AssetDashboardProps) {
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
      setCurrentState(safeStates.find((s) => s.device_id === deviceId) || null);
      setTelemetry(Array.isArray(telemetryData) ? telemetryData : []);
      const safeAnomalies = Array.isArray(anomaliesData) ? anomaliesData : [];
      setAnomalies(safeAnomalies.filter((a) => !a.resolved));
    } catch (err) {
      console.error('Error loading asset data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [runId, deviceId, timeRange]);

  useRunRealtime(runId, loadData);

  if (loading) {
    return (
      <div className="bg-white border-2 border-gray-200 rounded-lg p-6">
        <div className="flex items-center justify-center h-64">
          <div className="text-gray-500">Lade {config.assetLabel}-Daten...</div>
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
  const statusColor =
    currentState?.mode === 'fault'
      ? 'red'
      : currentState?.repair_status === 'in_progress'
        ? 'yellow'
        : 'green';

  const getValue = (code: string) => {
    if (!latestMeasurement) return null;
    const m = latestMeasurement as unknown as Record<string, unknown>;
    const v = m[code];
    if (v != null) return Number(v);
    const meas = m.measurements as Record<string, unknown> | undefined;
    const w = meas?.[code];
    return w != null ? Number(w) : null;
  };

  return (
    <div className="bg-white border-2 border-gray-200 rounded-lg p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-black">
            {device.name || device.Name || `${config.assetLabel} #${deviceId}`}
          </h2>
          <p className="text-sm text-gray-600 mt-1">
            {device['Device Type'] || config.assetLabel}
          </p>
        </div>
        <button
          onClick={onClose}
          className="px-4 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300"
        >
          ✕ Schließen
        </button>
      </div>

      <div className="mb-6">
        <span
          className={`inline-block px-4 py-2 rounded-full text-white font-semibold ${
            statusColor === 'red' ? 'bg-red-500' : statusColor === 'yellow' ? 'bg-yellow-500' : 'bg-green-500'
          }`}
        >
          {currentState?.mode === 'fault'
            ? 'Fehler'
            : currentState?.repair_status === 'in_progress'
              ? 'Wartung'
              : 'Normal'}
        </span>
      </div>

      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-4">Aktuelle Werte</h3>
        {latestMeasurement ? (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {config.telemetryParams.map((param) => {
              const val = getValue(param.code);
              return (
                <div key={param.code} className="bg-gray-50 p-4 rounded-lg">
                  <div className="text-sm text-gray-600">{param.label}</div>
                  <div className="text-2xl font-bold text-gray-900">
                    {val != null ? val.toFixed(2) : 'N/A'} {param.unit}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-gray-500">Keine Messwerte verfügbar</div>
        )}
      </div>

      <div className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">Historische Werte</h3>
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value as '1h' | '6h' | '24h' | '7d')}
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
            <div className="text-sm text-gray-600 mb-4">{telemetry.length} Messungen verfügbar</div>
            <TimelineChart data={telemetry.slice(0, 50)} />
          </div>
        ) : (
          <div className="text-gray-500">Keine historischen Daten verfügbar</div>
        )}
      </div>

      {anomalies.length > 0 && (
        <div>
          <h3 className="text-lg font-semibold mb-4">Aktive Anomalien</h3>
          <div className="space-y-2">
            {anomalies.map((anomaly) => (
              <div
                key={anomaly.id}
                className={`p-3 rounded-lg border-l-4 ${
                  anomaly.severity === 'high'
                    ? 'border-red-500 bg-red-50'
                    : anomaly.severity === 'medium'
                      ? 'border-yellow-500 bg-yellow-50'
                      : 'border-blue-500 bg-blue-50'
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

'use client';

import { useState, useEffect } from 'react';
import { getDevices } from '@/lib/api/client';
import { useIndustryConfig } from '@/lib/industry';
import { injectIncident } from '@/lib/simulation';
import type { Device } from '@/lib/types';

interface TriggerEventDialogProps {
  simulationId: number;
  onClose: () => void;
}

const EVENT_TYPES = [
  'Oil Temperature Spike',
  'Vibration Anomaly',
  'Gearbox Degradation',
  'Sensor Drift',
  'Power Output Drop',
];

const SEVERITY_LEVELS = ['low', 'medium', 'high'] as const;

export default function TriggerEventDialog({ simulationId, onClose }: TriggerEventDialogProps) {
  const config = useIndustryConfig();
  const [devices, setDevices] = useState<Device[]>([]);
  const [selectedDevice, setSelectedDevice] = useState<number | null>(null);
  const [eventType, setEventType] = useState<string>('');
  const [severity, setSeverity] = useState<'low' | 'medium' | 'high'>('medium');
  const [params, setParams] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadDevices();
  }, []);

  const loadDevices = async () => {
    try {
      const data = await getDevices();
      setDevices(data);
      if (data.length > 0) {
        setSelectedDevice(data[0].id);
      }
    } catch (err) {
      console.error('Error loading devices:', err);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!selectedDevice || !eventType) {
      setError(`Bitte wählen Sie eine ${config.assetLabel} und einen Ereignistyp aus`);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await injectIncident({
        deviceId: selectedDevice.toString(),
        eventType,
        severity,
        params: Object.keys(params).length > 0 ? params : undefined,
        simulationId: simulationId.toString(),
      });
      onClose();
    } catch (err: any) {
      setError(err.message || 'Fehler beim Auslösen des Ereignisses');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
        <h2 className="text-2xl font-bold text-black mb-4">Ereignis auslösen</h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-black mb-2">
              {config.assetLabel}
            </label>
            <select
              value={selectedDevice || ''}
              onChange={(e) => setSelectedDevice(parseInt(e.target.value))}
              className="w-full py-2 px-3 border-2 border-gray-300 rounded-lg bg-white text-black focus:border-primary focus:outline-none"
              required
            >
              {devices.map((device) => (
                <option key={device.id} value={device.id}>
                  {device.name || device.Name || `Device ${device.id}`} ({device["Device Type"] || device["Device Type"]})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-black mb-2">
              Ereignistyp
            </label>
            <select
              value={eventType}
              onChange={(e) => setEventType(e.target.value)}
              className="w-full py-2 px-3 border-2 border-gray-300 rounded-lg bg-white text-black focus:border-primary focus:outline-none"
              required
            >
              <option value="">Bitte wählen...</option>
              {EVENT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-black mb-2">
              Schweregrad
            </label>
            <div className="flex gap-2">
              {SEVERITY_LEVELS.map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setSeverity(level)}
                  className={`flex-1 py-2 px-3 rounded-lg border-2 transition-colors ${
                    severity === level
                      ? 'bg-primary text-text-inverse border-primary'
                      : 'bg-white text-black border-gray-300 hover:border-primary'
                  }`}
                >
                  {level.charAt(0).toUpperCase() + level.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border-2 border-red-200 text-red-800 py-2 px-3 rounded-lg text-sm">
              {error}
            </div>
          )}

          <div className="flex gap-2 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2 px-4 bg-gray-200 text-black rounded-lg hover:bg-gray-300 transition-colors"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-2 px-4 bg-primary text-text-inverse rounded-lg hover:bg-primary-hover transition-colors disabled:opacity-50"
            >
              {loading ? 'Wird ausgelöst...' : 'Ereignis auslösen'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

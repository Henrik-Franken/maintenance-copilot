'use client';

import { useState, useEffect } from 'react';
import { getSparesByProposal } from '@/lib/api/client';
import type { Spares } from '@/lib/types';

interface SparePartsStatusProps {
  sparePartsClass: 'small' | 'medium' | 'large';
  proposalId: number;
}

const DELIVERY_TIMES = {
  small: 1, // Tage
  medium: 2,
  large: 3,
};

export default function SparePartsStatus({ sparePartsClass, proposalId }: SparePartsStatusProps) {
  const [spare, setSpare] = useState<Spares | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSpare();
    const interval = setInterval(loadSpare, 2000);
    return () => clearInterval(interval);
  }, [proposalId]);

  const loadSpare = async () => {
    try {
      const data = await getSparesByProposal(proposalId);
      setSpare(data);
    } catch (err) {
      console.error('Error loading spare parts:', err);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status?: string) => {
    switch (status) {
      case 'required':
        return 'bg-yellow-500';
      case 'ordered':
        return 'bg-blue-500';
      case 'in_transit':
        return 'bg-purple-500';
      case 'available':
        return 'bg-green-500';
      default:
        return 'bg-gray-500';
    }
  };

  const getStatusLabel = (status?: string) => {
    switch (status) {
      case 'required':
        return 'Required';
      case 'ordered':
        return 'Ordered';
      case 'in_transit':
        return 'In Transit';
      case 'available':
        return 'Available';
      default:
        return 'Unknown';
    }
  };

  if (loading) {
    return <div className="text-xs text-gray-500 mt-1">Lade Status...</div>;
  }

  const status = spare?.status || 'required';
  const estimatedArrival = spare?.estimated_arrival 
    ? new Date(spare.estimated_arrival).toLocaleDateString()
    : null;

  return (
    <div className="mt-2 space-y-1">
      <div className="flex items-center gap-2">
        <div className={`w-2 h-2 rounded-full ${getStatusColor(status)}`} />
        <span className="text-xs text-gray-600">{getStatusLabel(status)}</span>
      </div>
      {estimatedArrival && status !== 'available' && (
        <div className="text-xs text-gray-500">
          ETA: {estimatedArrival} ({DELIVERY_TIMES[sparePartsClass]} Tag{DELIVERY_TIMES[sparePartsClass] > 1 ? 'e' : ''})
        </div>
      )}
    </div>
  );
}

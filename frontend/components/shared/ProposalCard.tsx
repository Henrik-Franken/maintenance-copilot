'use client';

import { useState } from 'react';
import { approveProposal, denyProposal, proposalQA } from '@/lib/proposals';
import SparePartsStatus from './SparePartsStatus';
import type { MaintenanceProposal } from '@/lib/types';

interface ProposalCardProps {
  proposal: MaintenanceProposal;
  simulationId: number;
  onUpdate: () => void;
}

export default function ProposalCard({ proposal, simulationId, onUpdate }: ProposalCardProps) {
  const [loading, setLoading] = useState(false);
  const [showQA, setShowQA] = useState(false);
  const [question, setQuestion] = useState('');

  const handleApprove = async () => {
    setLoading(true);
    try {
      await approveProposal({
        proposalId: proposal.id.toString(),
      });
      onUpdate();
    } catch (err) {
      console.error('Error approving proposal:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDeny = async () => {
    setLoading(true);
    try {
      await denyProposal({
        proposalId: proposal.id.toString(),
      });
      onUpdate();
    } catch (err) {
      console.error('Error denying proposal:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleQA = async () => {
    if (!question.trim()) return;
    setLoading(true);
    try {
      await proposalQA({
        proposalId: proposal.id.toString(),
        question,
      });
      setQuestion('');
      setShowQA(false);
      onUpdate();
    } catch (err) {
      console.error('Error sending question:', err);
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = () => {
    if (proposal.approval_status === 'approved') {
      return <span className="px-2 py-1 bg-green-500 text-white text-xs rounded">Approved</span>;
    }
    if (proposal.approval_status === 'denied') {
      return <span className="px-2 py-1 bg-red-500 text-white text-xs rounded">Denied</span>;
    }
    return <span className="px-2 py-1 bg-yellow-500 text-white text-xs rounded">Pending</span>;
  };

  return (
    <div className="bg-white border-2 border-gray-200 rounded-lg p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="font-semibold text-black">Proposal #{proposal.id}</div>
        {getStatusBadge()}
      </div>

      {proposal.source === 'rule' && (
        <div className="bg-yellow-50 border border-yellow-200 text-yellow-800 text-xs px-2 py-1 rounded">
          Manual Action Needed
        </div>
      )}

      <div>
        <div className="text-sm text-gray-600 mb-1">Problem</div>
        <div className="text-sm text-black">{proposal["problem description"]}</div>
      </div>

      <div>
        <div className="text-sm text-gray-600 mb-1">Empfohlene Maßnahme</div>
        <div className="text-sm text-black">{proposal["Proposed Activities"]}</div>
      </div>

      <div className="grid grid-cols-2 gap-2 text-sm">
        <div>
          <span className="text-gray-600">Team: </span>
          <span className="text-black font-medium">{proposal["Proposed Team"]}</span>
        </div>
        <div>
          <span className="text-gray-600">Dauer: </span>
          <span className="text-black font-medium">{proposal["Proposed Duration"]}h</span>
        </div>
        <div>
          <span className="text-gray-600">Start: </span>
          <span className="text-black font-medium">
            {new Date(proposal["Proposed Start"]).toLocaleString()}
          </span>
        </div>
        {proposal.spare_parts_class && (
          <div>
            <span className="text-gray-600">Ersatzteile: </span>
            <span className="text-black font-medium capitalize">{proposal.spare_parts_class}</span>
          </div>
        )}
      </div>
      
      {proposal.spare_parts_class && (
        <div>
          <SparePartsStatus 
            sparePartsClass={proposal.spare_parts_class}
            proposalId={proposal.id}
          />
        </div>
      )}

      {proposal.confidence !== undefined && (
        <div>
          <span className="text-sm text-gray-600">Confidence: </span>
          <span className="text-sm font-medium text-black">
            {Math.round(proposal.confidence * 100)}%
          </span>
        </div>
      )}

      {proposal.approval_status === 'pending' && (
        <div className="flex gap-2 pt-2">
          <button
            onClick={handleApprove}
            disabled={loading}
            className="flex-1 py-2 px-3 bg-green-500 text-white rounded hover:bg-green-600 transition-colors disabled:opacity-50 text-sm"
          >
            Approve
          </button>
          <button
            onClick={handleDeny}
            disabled={loading}
            className="flex-1 py-2 px-3 bg-red-500 text-white rounded hover:bg-red-600 transition-colors disabled:opacity-50 text-sm"
          >
            Deny
          </button>
          <button
            onClick={() => setShowQA(!showQA)}
            disabled={loading}
            className="flex-1 py-2 px-3 bg-primary text-text-inverse rounded hover:bg-primary-hover transition-colors disabled:opacity-50 text-sm"
          >
            Ask
          </button>
        </div>
      )}

      {showQA && (
        <div className="pt-2 space-y-2">
          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Stellen Sie eine Frage..."
            className="w-full py-2 px-3 border-2 border-gray-300 rounded-lg text-sm focus:border-primary focus:outline-none"
            rows={3}
          />
          <button
            onClick={handleQA}
            disabled={loading || !question.trim()}
            className="w-full py-2 px-3 bg-primary text-text-inverse rounded hover:bg-primary-hover transition-colors disabled:opacity-50 text-sm"
          >
            Frage senden
          </button>
        </div>
      )}
    </div>
  );
}

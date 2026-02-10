/**
 * Proposal-Aktionen (Ersatz für ehemalige n8n-Webhooks).
 * Nutzt die API PATCH /api/proposals/[id].
 */

const API_BASE = typeof window !== 'undefined' ? '' : 'http://localhost:6715';

async function patchProposal(proposalId: string, body: { approval_status: string } | { question: string }) {
  const url = `${API_BASE}/api/proposals/${encodeURIComponent(proposalId)}`;
  const res = await fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || res.statusText);
  }
  return res.json();
}

export async function approveProposal(params: { proposalId: string }) {
  return patchProposal(params.proposalId, { approval_status: 'approved' });
}

export async function denyProposal(params: { proposalId: string }) {
  return patchProposal(params.proposalId, { approval_status: 'denied' });
}

/** QA: aktuell Platzhalter (kein Backend), verhält sich wie Erfolg. */
export async function proposalQA(params: { proposalId: string; question: string }) {
  return patchProposal(params.proposalId, { question: params.question });
}

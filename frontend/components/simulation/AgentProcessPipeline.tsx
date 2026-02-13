'use client';

import { useTranslation } from '@/hooks/useTranslation';
import AgentNetworkGraph from '@/components/simulation/AgentNetworkGraph';

interface AgentProcessPipelineProps {
  runId: number;
}

/**
 * Zeigt den KI-Agenten-Prozess als Obsidian-ähnliches Netzwerk (Knoten + Kanten),
 * nicht als lineare Reihe von Karten.
 */
export default function AgentProcessPipeline({ runId }: AgentProcessPipelineProps) {
  const { t } = useTranslation();

  return (
    <div className="bg-white border border-[var(--border)] rounded-xl shadow-[var(--shadow-md)] p-6">
      <h3 className="text-lg font-semibold text-[var(--text-primary)] mb-4">{t('simulation.agentProcessPipeline')}</h3>
      <div className="rounded-xl overflow-hidden border border-[var(--border)] bg-[var(--background-secondary)]">
        <AgentNetworkGraph />
      </div>
    </div>
  );
}

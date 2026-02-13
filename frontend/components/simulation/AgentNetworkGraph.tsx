'use client';

import { useState, useEffect, useMemo } from 'react';
import { useTranslation } from '@/hooks/useTranslation';

const AGENT_ORDER = ['watchdog', 'scheduler', 'planner', 'field_technician', 'inventory', 'procurement'] as const;

interface StepItem {
  agent?: string;
  step?: string;
  ts?: string;
}

/** Kraftsimulation: Knoten stoßen stark ab, Kanten ziehen – Netz weit auseinander (auch für parallele Agenten). */
function runForceLayout(
  nodes: { id: string; x: number; y: number }[],
  links: { source: number; target: number }[],
  width: number,
  height: number,
  iterations = 180
) {
  const centerX = width / 2;
  const centerY = height / 2;
  const n = nodes.length;
  const strength = 0.6;
  const linkDistance = Math.min(width, height) * 0.38;
  const charge = -1200;

  for (let iter = 0; iter < iterations; iter++) {
    const fx = new Float64Array(n);
    const fy = new Float64Array(n);

    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const dx = nodes[j].x - nodes[i].x;
        const dy = nodes[j].y - nodes[i].y;
        const d = Math.sqrt(dx * dx + dy * dy) || 0.01;
        const f = (charge * charge) / (d * d);
        const ax = (f * dx) / d;
        const ay = (f * dy) / d;
        fx[i] -= ax;
        fy[i] -= ay;
        fx[j] += ax;
        fy[j] += ay;
      }
    }

    for (const link of links) {
      const a = nodes[link.source];
      const b = nodes[link.target];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.sqrt(dx * dx + dy * dy) || 0.01;
      const k = (d - linkDistance) * strength;
      const ax = (k * dx) / d;
      const ay = (k * dy) / d;
      fx[link.source] += ax;
      fy[link.source] += ay;
      fx[link.target] -= ax;
      fy[link.target] -= ay;
    }

    for (let i = 0; i < n; i++) {
      const cx = nodes[i].x - centerX;
      const cy = nodes[i].y - centerY;
      fx[i] -= cx * 0.02;
      fy[i] -= cy * 0.02;
      nodes[i].x += fx[i] * 0.1;
      nodes[i].y += fy[i] * 0.1;
      nodes[i].x = Math.max(50, Math.min(width - 50, nodes[i].x));
      nodes[i].y = Math.max(50, Math.min(height - 50, nodes[i].y));
    }
  }
}

export default function AgentNetworkGraph() {
  const { t } = useTranslation();
  const [currentAgent, setCurrentAgent] = useState<string | undefined>();
  const [activeAgentIds, setActiveAgentIds] = useState<string[]>([]);
  const [steps, setSteps] = useState<StepItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const fetchStatus = async () => {
      try {
        const base = typeof window !== 'undefined' ? window.location.origin : '';
        const res = await fetch(`${base}/api/agents/status`);
        const data = await res.json();
        const lastState = data.last_state || {};
        const stepsArr = Array.isArray(data.steps) ? data.steps : [];
        if (!cancelled) {
          setCurrentAgent(lastState.current_agent);
          setActiveAgentIds(
            Array.isArray(lastState.current_agents)
              ? lastState.current_agents
              : lastState.current_agent
                ? [lastState.current_agent]
                : []
          );
          setSteps(stepsArr);
        }
      } catch {
        if (!cancelled) setCurrentAgent(undefined);
        if (!cancelled) setActiveAgentIds([]);
        if (!cancelled) setSteps([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchStatus();
    const interval = setInterval(fetchStatus, 3000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  const currentIndex = currentAgent ? AGENT_ORDER.indexOf(currentAgent as typeof AGENT_ORDER[number]) : -1;
  const activeEdgeFrom = currentIndex > 0 ? currentIndex - 1 : -1;
  const activeSet = useMemo(() => new Set(activeAgentIds), [activeAgentIds]);
  const highlightedNodeIds = useMemo(() => {
    const set = new Set(activeAgentIds);
    if (activeEdgeFrom >= 0 && currentIndex >= 0) {
      set.add(AGENT_ORDER[activeEdgeFrom]);
      set.add(AGENT_ORDER[currentIndex]);
    }
    return set;
  }, [activeAgentIds, activeEdgeFrom, currentIndex]);

  const { nodes, links, width, height } = useMemo(() => {
    const w = 680;
    const h = 440;
    const centerX = w / 2;
    const centerY = h / 2 - 24;
    const radius = Math.min(w, h) * 0.4;
    const nodeList = AGENT_ORDER.map((id, i) => {
      const angle = (i / AGENT_ORDER.length) * 2 * Math.PI - Math.PI / 2;
      return {
        id,
        x: centerX + radius * Math.cos(angle),
        y: centerY + radius * Math.sin(angle),
      };
    });
    const linkList: { source: number; target: number }[] = [];
    for (let i = 0; i < AGENT_ORDER.length; i++) {
      for (let j = i + 1; j < AGENT_ORDER.length; j++) {
        linkList.push({ source: i, target: j });
      }
    }
    runForceLayout(nodeList, linkList, w, h - 60);
    return { nodes: nodeList, links: linkList, width: w, height: h };
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[320px] text-[var(--text-tertiary)] text-sm">
        {t('agentReasoning.loadingStatus')}
      </div>
    );
  }

  const r = 28;
  const labelOffset = r + 14;

  return (
    <div className="p-4 min-h-[320px] flex flex-col items-center justify-center bg-[var(--background-tertiary)]/50 rounded-lg">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full max-w-full h-[min(440px,55vh)] text-[var(--text-primary)]"
        aria-label={t('simulation.agentNetwork')}
      >
        <defs>
          <filter id="agent-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <marker
            id="arrowhead"
            markerWidth="8"
            markerHeight="6"
            refX="7"
            refY="3"
            orient="auto"
          >
            <polygon points="0 0, 8 3, 0 6" fill="var(--border)" />
          </marker>
          <marker
            id="arrowhead-active"
            markerWidth="8"
            markerHeight="6"
            refX="7"
            refY="3"
            orient="auto"
          >
            <polygon points="0 0, 8 3, 0 6" fill="var(--primary)" />
          </marker>
        </defs>
        {/* Kanten: voll vermasht (jeder Knoten mit jedem verbunden) */}
        {links.map((link, i) => {
          const a = nodes[link.source];
          const b = nodes[link.target];
          const isFlowEdge = activeEdgeFrom === link.source && link.target === currentIndex;
          const stroke = isFlowEdge ? 'var(--primary)' : 'var(--border)';
          const strokeWidth = isFlowEdge ? 2.5 : 1;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const len = Math.sqrt(dx * dx + dy * dy) || 1;
          const ux = dx / len;
          const uy = dy / len;
          const startX = a.x + ux * r;
          const startY = a.y + uy * r;
          const endX = b.x - ux * r;
          const endY = b.y - uy * r;
          return (
            <line
              key={`edge-${link.source}-${link.target}`}
              x1={startX}
              y1={startY}
              x2={endX}
              y2={endY}
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              markerEnd={isFlowEdge ? 'url(#arrowhead-active)' : undefined}
              filter={isFlowEdge ? 'url(#agent-glow)' : undefined}
            />
          );
        })}
        {/* Knoten: Beide Enden einer aktiven Kante (Kommunikation) leuchten */}
        {nodes.map((node) => {
          const isActive = highlightedNodeIds.has(node.id);
          const label = t(`agentReasoning.${node.id}` as 'agentReasoning.watchdog');
          return (
            <g key={node.id}>
              <circle
                cx={node.x}
                cy={node.y}
                r={r}
                fill="var(--background)"
                stroke={isActive ? 'var(--primary)' : 'var(--border)'}
                strokeWidth={isActive ? 3 : 1.5}
                filter={isActive ? 'url(#agent-glow)' : undefined}
                className="drop-shadow-sm"
              />
              <text
                x={node.x}
                y={node.y + labelOffset}
                textAnchor="middle"
                className="font-medium fill-[var(--text-primary)] pointer-events-none"
                style={{ fontSize: 11 }}
              >
                {label}
              </text>
            </g>
          );
        })}
      </svg>
      {(activeAgentIds.length > 0) && (
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          {t('agentReasoning.currentStep')}: {activeAgentIds.map((id) => t(`agentReasoning.${id}` as 'agentReasoning.watchdog')).join(', ')}
        </p>
      )}
    </div>
  );
}

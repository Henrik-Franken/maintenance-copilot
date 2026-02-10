import { useMemo } from 'react';
import type { EventLog } from '@/lib/types';

export interface KPIMetrics {
  timeToDetect: number;
  timeToDiagnose: number;
  timeToDecide: number;
  timeToPlan: number;
  timeToDispatch: number;
  manualTouchpoints: number;
  escalations: number;
  riskExposure: number;
}

export function useKPIs(events: EventLog[]): KPIMetrics {
  return useMemo(() => {
    if (events.length === 0) {
      return {
        timeToDetect: 0,
        timeToDiagnose: 0,
        timeToDecide: 0,
        timeToPlan: 0,
        timeToDispatch: 0,
        manualTouchpoints: 0,
        escalations: 0,
        riskExposure: 0,
      };
    }

    const detectEvents = events.filter(e => e.phase === 'detect');
    const diagnoseEvents = events.filter(e => e.phase === 'diagnose');
    const decideEvents = events.filter(e => e.phase === 'decide');
    const planEvents = events.filter(e => e.phase === 'plan');
    const executeEvents = events.filter(e => e.phase === 'execute');

    const getTimeDiff = (start: Date, end: Date): number => {
      return Math.round((end.getTime() - start.getTime()) / 1000 / 60); // Minuten
    };

    const firstEventTime = new Date(events[0].timestamp);
    const timeToDetect = detectEvents.length > 0
      ? getTimeDiff(firstEventTime, new Date(detectEvents[0].timestamp))
      : 0;

    const timeToDiagnose = diagnoseEvents.length > 0 && detectEvents.length > 0
      ? getTimeDiff(new Date(detectEvents[0].timestamp), new Date(diagnoseEvents[0].timestamp))
      : 0;

    const timeToDecide = decideEvents.length > 0 && diagnoseEvents.length > 0
      ? getTimeDiff(new Date(diagnoseEvents[0].timestamp), new Date(decideEvents[0].timestamp))
      : 0;

    const timeToPlan = planEvents.length > 0 && decideEvents.length > 0
      ? getTimeDiff(new Date(decideEvents[0].timestamp), new Date(planEvents[0].timestamp))
      : 0;

    const timeToDispatch = executeEvents.length > 0 && planEvents.length > 0
      ? getTimeDiff(new Date(planEvents[0].timestamp), new Date(executeEvents[0].timestamp))
      : 0;

    const manualTouchpoints = events.filter(e => e.source === 'rule').length;
    const escalations = events.filter(e => e.type?.toLowerCase().includes('escalation')).length;
    const riskExposure = events.length * 10; // Vereinfachte Berechnung

    return {
      timeToDetect,
      timeToDiagnose,
      timeToDecide,
      timeToPlan,
      timeToDispatch,
      manualTouchpoints,
      escalations,
      riskExposure,
    };
  }, [events]);
}

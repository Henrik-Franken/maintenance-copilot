import { z } from 'zod';

// Multi-Industry: Run-Erstellung mit optionaler industry_id (1 Run = 1 Industrie)
export const scenarioRunCreateSchema = z.object({
  scenario_id: z.number().int().positive('scenario_id muss eine positive Zahl sein'),
  industry_id: z.number().int().positive().optional().nullable(),
  mode: z.enum(['comparison', 'agentic_only']).default('agentic_only'),
  seed: z.string().optional(),
  intensity: z.number().min(0.1, 'Intensität muss mindestens 0.1 sein').max(5.0, 'Intensität darf maximal 5.0 sein').default(1.0),
  tick_interval_ms: z.number().int().min(100, 'Tick-Intervall muss mindestens 100ms sein').max(10000, 'Tick-Intervall darf maximal 10000ms sein').default(1000),
  simulated_time_per_tick: z.string().default('1 minute'),
  time_speed_mode: z.enum(['fast', 'slow']).default('fast'),
  affected_turbines: z.array(z.number().int().positive()).default([]),
  fault_probabilities: z.record(z.string(), z.number().min(0).max(1)).default({}),
  params: z.record(z.string(), z.unknown()).default({}),
});

// Schema für Scenario Run Update
export const scenarioRunUpdateSchema = z.object({
  status: z.enum(['running', 'paused', 'finished', 'stopped']).optional(),
  mode: z.enum(['comparison', 'agentic_only']).optional(),
  intensity: z.number().min(0.1).max(5.0).optional(),
  tick_interval_ms: z.number().int().min(100).max(10000).optional(),
  simulated_time_per_tick: z.string().optional(),
  time_speed_mode: z.enum(['fast', 'slow']).optional(),
  current_time: z.string().optional(),
});

// Schema für Proposal Query Parameters
export const proposalQuerySchema = z.object({
  runId: z.string().regex(/^\d+$/, 'runId muss eine Zahl sein').transform(Number).optional(),
  incidentId: z.string().regex(/^\d+$/, 'incidentId muss eine Zahl sein').transform(Number).optional(),
  simulationId: z.string().regex(/^\d+$/, 'simulationId muss eine Zahl sein').transform(Number).optional(),
  approvalStatus: z.enum(['pending', 'approved', 'denied']).optional(),
});

// Schema für Telemetry Query Parameters
export const telemetryQuerySchema = z.object({
  runId: z.string().regex(/^\d+$/, 'runId muss eine Zahl sein').transform(Number),
  deviceId: z.string().regex(/^\d+$/, 'deviceId muss eine Zahl sein').transform(Number).optional(),
  start: z.string().datetime().optional(),
  end: z.string().datetime().optional(),
  limit: z.string().regex(/^\d+$/, 'limit muss eine Zahl sein').transform(Number).optional(),
});

// Maintenance Report (Agent Reports)
export const maintenanceReportStatusSchema = z.enum(['pending', 'accepted', 'modified', 'resolved']);
export const maintenanceReportQuerySchema = z.object({
  runId: z.string().regex(/^\d+$/).transform(Number).optional(),
  status: maintenanceReportStatusSchema.optional(),
});

// Agent Chat (Inline-Chat in Reports)
export const agentChatMessageSchema = z.object({
  report_id: z.number().int().positive(),
  message: z.string().min(1, 'Nachricht darf nicht leer sein'),
});

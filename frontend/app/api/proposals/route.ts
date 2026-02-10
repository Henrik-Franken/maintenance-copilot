import { NextResponse } from 'next/server';
import { query, isDbConfigured } from '@/lib/db';
import { getProposalsByRun, getProposalsByIncident, getProposalsBySimulation } from '@/lib/db/queries';
import { proposalQuerySchema } from '@/lib/validation/schemas';

export async function GET(request: Request) {
  if (!isDbConfigured()) {
    return NextResponse.json(
      { error: 'Datenbank nicht konfiguriert' },
      { status: 503 }
    );
  }
  
  try {
    const { searchParams } = new URL(request.url);
    
    // Input-Validierung mit Zod
    const queryParams = {
      runId: searchParams.get('runId') || undefined,
      incidentId: searchParams.get('incidentId') || undefined,
      simulationId: searchParams.get('simulationId') || undefined,
      approvalStatus: searchParams.get('approvalStatus') || undefined,
    };

    const validationResult = proposalQuerySchema.safeParse(queryParams);
    if (!validationResult.success) {
      const issues = validationResult.error?.issues || [];
      return NextResponse.json(
        { 
          error: 'Ungültige Query-Parameter',
          details: Array.isArray(issues) ? issues.map(issue => ({
            path: Array.isArray(issue.path) ? issue.path.join('.') : String(issue.path || ''),
            message: issue.message || 'Unbekannter Validierungsfehler',
          })) : [],
        },
        { status: 400 }
      );
    }

    const { runId, incidentId, simulationId, approvalStatus } = validationResult.data;
    
    if (runId) {
      // Neue run_id-basierte Abfrage
      const proposals = await getProposalsByRun(runId, approvalStatus);
      return NextResponse.json(proposals);
    } else if (incidentId) {
      // Legacy: incident_id-basierte Abfrage
      const proposals = await getProposalsByIncident(incidentId);
      return NextResponse.json(proposals);
    } else if (simulationId) {
      // Legacy: simulation_id-basierte Abfrage
      const proposals = await getProposalsBySimulation(simulationId);
      return NextResponse.json(proposals);
    }
    
    return NextResponse.json(
      { error: 'runId, incidentId oder simulationId query parameter erforderlich' },
      { status: 400 }
    );
  } catch (err) {
    console.error('Fehler beim Laden der Proposals:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

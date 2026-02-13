import { NextResponse } from 'next/server';
import { query, isDbConfigured } from '@/lib/db';
import { getScenarioRuns, getRunningRunId } from '@/lib/db/queries';
import { scenarioRunCreateSchema } from '@/lib/validation/schemas';

export async function GET() {
  if (!isDbConfigured()) {
    return NextResponse.json(
      { error: 'Datenbank nicht konfiguriert (DATABASE_URL fehlt). Unter /settings prüfen.' },
      { status: 503 }
    );
  }
  try {
    const runs = await getScenarioRuns();
    return NextResponse.json(runs);
  } catch (err) {
    console.error('Fehler beim Laden der Scenario Runs:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  if (!isDbConfigured()) {
    return NextResponse.json(
      { error: 'Datenbank nicht konfiguriert' },
      { status: 503 }
    );
  }
  try {
    const runningRunId = await getRunningRunId();
    if (runningRunId !== null) {
      return NextResponse.json(
        { error: 'Ein Run läuft bereits. Maximal ein Run gleichzeitig erlaubt.', runningRunId },
        { status: 409 }
      );
    }

    const body = await request.json();
    console.log('POST /api/scenario-runs: Received body:', JSON.stringify(body, null, 2));
    
    // Preprocess: optionale Felder + industry_id als Zahl (JSON kann string liefern)
    const industryIdRaw = body.industry_id;
    const industryIdProcessed =
      industryIdRaw == null || industryIdRaw === ''
        ? undefined
        : Number(industryIdRaw);

    const processedBody = {
      ...body,
      industry_id: typeof industryIdProcessed === 'number' && !Number.isNaN(industryIdProcessed) ? industryIdProcessed : undefined,
      mode: body.mode ?? 'agentic_only',
      intensity: body.intensity ?? 1.0,
      tick_interval_ms: body.tick_interval_ms ?? 1000,
      simulated_time_per_tick: body.simulated_time_per_tick ?? '1 minute',
      time_speed_mode: body.time_speed_mode ?? 'fast',
      affected_turbines: body.affected_turbines ?? [],
      fault_probabilities: body.fault_probabilities ?? {},
      params: body.params ?? {},
    };
    console.log('POST /api/scenario-runs: Processed body:', JSON.stringify(processedBody, null, 2));
    
    // Input-Validierung mit Zod
    const validationResult = scenarioRunCreateSchema.safeParse(processedBody);
    if (!validationResult.success) {
      console.error('POST /api/scenario-runs: Validation failed');
      console.error('POST /api/scenario-runs: Validation error:', JSON.stringify(validationResult.error, null, 2));
      console.error('POST /api/scenario-runs: Validation error.issues:', validationResult.error.issues);
      
      // Zod verwendet 'issues', nicht 'errors'
      const issues = validationResult.error?.issues || [];
      const errorDetails = Array.isArray(issues) && issues.length > 0 ? issues.map(issue => {
        console.log('Processing issue:', issue);
        return {
          path: Array.isArray(issue.path) ? issue.path.join('.') : String(issue.path || ''),
          message: issue.message || 'Unbekannter Validierungsfehler',
        };
      }) : [];
      
      console.error('POST /api/scenario-runs: Error details:', JSON.stringify(errorDetails, null, 2));
      
      // Falls keine Details vorhanden sind, versuche die gesamte Fehlermeldung zu extrahieren
      if (errorDetails.length === 0) {
        const errorMessage = validationResult.error.message || 'Validierungsfehler';
        console.error('POST /api/scenario-runs: No error details, using message:', errorMessage);
        return NextResponse.json(
          { 
            error: 'Ungültige Eingabedaten',
            details: [{ path: 'unknown', message: errorMessage }],
          },
          { status: 400 }
        );
      }
      
      return NextResponse.json(
        { 
          error: 'Ungültige Eingabedaten',
          details: errorDetails,
        },
        { status: 400 }
      );
    }

    const {
      scenario_id,
      industry_id: bodyIndustryId,
      mode,
      seed,
      intensity,
      tick_interval_ms,
      simulated_time_per_tick,
      time_speed_mode,
      affected_turbines = [],
      fault_probabilities = {},
      params = {},
    } = validationResult.data;

    let resolvedIndustryId: number | null =
      bodyIndustryId != null
        ? bodyIndustryId
        : (await query<{ industry_id: number | null }>(
            'SELECT industry_id FROM "Scenario" WHERE "Scenario id" = $1',
            [scenario_id]
          )).rows[0]?.industry_id ?? null;

    // Wenn weder Body noch Scenario eine industry_id haben: erste verfügbare Industrie verwenden (vermeidet NULL → Agenten-Fallback "energy")
    if (resolvedIndustryId == null) {
      const firstIndustry = await query<{ id: number }>('SELECT id FROM industry ORDER BY code LIMIT 1');
      resolvedIndustryId = firstIndustry.rows[0]?.id ?? null;
    }

    // Wenn keine Geräte übergeben: alle Geräte der Run-Industrie verwenden (damit Aktivitätslog und Simulation laufen)
    let resolvedAffectedTurbines: number[];
    if (Array.isArray(affected_turbines) && affected_turbines.length > 0) {
      // Nur Geräte zulassen, die zur Run-Industrie gehören (Energy/Telco-Trennung)
      const { rows: allowedDevices } = await query<{ id: number }>(
        'SELECT id FROM "Device" WHERE id = ANY($1::BIGINT[]) AND (industry_id IS NOT DISTINCT FROM $2)',
        [affected_turbines, resolvedIndustryId] as (string | number | boolean | null)[]
      );
      resolvedAffectedTurbines = allowedDevices.map((r) => r.id);
      if (resolvedAffectedTurbines.length === 0 && affected_turbines.length > 0) {
        return NextResponse.json(
          { error: 'Keine der übergebenen Geräte gehört zur gewählten Industrie. Bitte nur Geräte dieser Branche auswählen.' },
          { status: 400 }
        );
      }
    } else {
      const { rows } = await query<{ id: number }>(
        'SELECT id FROM "Device" WHERE industry_id IS NOT DISTINCT FROM $1 ORDER BY id',
        [resolvedIndustryId]
      );
      resolvedAffectedTurbines = rows.map((r) => r.id);
    }

    // Generiere Seed falls nicht vorhanden
    const finalSeed = seed || `run-${Date.now()}-${Math.random().toString(36).substring(7)}`;

    const { rows } = await query(
      `INSERT INTO scenario_run (
        scenario_id, industry_id, status, mode, seed, start_time, "current_time",
        intensity, tick_interval_ms, simulated_time_per_tick, time_speed_mode,
        affected_turbines, fault_probabilities, params
      )
      VALUES ($1, $2, 'running', $3, $4, now(), now(), $5, $6, $7::INTERVAL, $8, $9, $10, $11)
      RETURNING run_id, scenario_id, industry_id, status, mode, seed, start_time, "current_time"`,
      [
        scenario_id,
        resolvedIndustryId,
        mode,
        finalSeed,
        intensity,
        tick_interval_ms,
        simulated_time_per_tick,
        time_speed_mode,
        (resolvedAffectedTurbines.length > 0 ? resolvedAffectedTurbines : null) as unknown as string | number | boolean | null,
        (fault_probabilities && typeof fault_probabilities === 'object' && Object.keys(fault_probabilities).length > 0) ? JSON.stringify(fault_probabilities) : null,
        (params && typeof params === 'object' && Object.keys(params).length > 0) ? JSON.stringify(params) : null,
      ]
    );

    const runId = (rows[0] as { run_id: number }).run_id;

    const industryCodeResult = await query<{ code: string }>(
      'SELECT code FROM industry WHERE id = $1 LIMIT 1',
      [resolvedIndustryId]
    );
    const industryCode = industryCodeResult.rows[0]?.code ?? 'energy';

    // turbine_run_state: nur bei Energy mit Getriebe-Fault; bei Telco alle Geräte normal
    if (resolvedAffectedTurbines.length > 0) {
      if (industryCode === 'energy') {
        const numFaults = resolvedAffectedTurbines.length >= 2
          ? 1 + Math.floor(Math.random() * 2)
          : 1;
        const shuffled = [...resolvedAffectedTurbines].sort(() => Math.random() - 0.5);
        const faultDeviceIds = shuffled.slice(0, numFaults);
        const nowIso = new Date().toISOString();
        const faultModelState = JSON.stringify({
          fault_start_time: nowIso,
          fault_progress: 0.15,
          initial_values: { power: 1000, rpm: 1500, vibration: 5, temperature: 60 },
        });
        await query(
          `INSERT INTO turbine_run_state (run_id, device_id, mode, fault_mode, repair_status, model_state)
           SELECT $1, id,
             CASE WHEN id = ANY($2::BIGINT[]) THEN 'fault' ELSE 'normal' END,
             CASE WHEN id = ANY($2::BIGINT[]) THEN 'gearbox' ELSE 'none' END,
             'none',
             CASE WHEN id = ANY($2::BIGINT[]) THEN $3::JSONB ELSE '{}'::JSONB END
           FROM "Device"
           WHERE id = ANY($4::BIGINT[])
           ON CONFLICT (run_id, device_id) DO NOTHING`,
          [runId, faultDeviceIds as unknown as string | number | boolean | null, faultModelState, resolvedAffectedTurbines as unknown as string | number | boolean | null]
        );
      } else {
        await query(
          `INSERT INTO turbine_run_state (run_id, device_id, mode, fault_mode, repair_status, model_state)
           SELECT $1, id, 'normal', 'none', 'none', '{}'::JSONB
           FROM "Device"
           WHERE id = ANY($2::BIGINT[])
           ON CONFLICT (run_id, device_id) DO NOTHING`,
          [runId, resolvedAffectedTurbines as unknown as string | number | boolean | null]
        );
      }
    }

    // Kalender: branchenspezifische Wartungstitel (Energy vs. Telco)
    const calendarLanguage = body.language === 'en' || body.language === 'de' ? body.language : 'de';
    const titlePoolDeEnergy = [
      'Inspektion Getriebe T12', 'Routinewartung Park Nord', 'Sensorenprüfung T05', 'Ölwechsel T08', 'Lagerkontrolle T03',
      'Reparatur Rotor T07', 'Blattkontrolle Park Süd', 'Nacelle-Check T11', 'Notfall-Einsatz T02', 'Planmäßige Wartung T09',
      'Hydraulik-Check T01', 'Generator-Inspektion T06', 'Nachstellung Pitch T04', 'Schaltschrank-Prüfung T10', 'Jahreswartung T15',
    ];
    const titlePoolEnEnergy = [
      'Gearbox inspection T12', 'Routine maintenance North Park', 'Sensor check T05', 'Oil change T08', 'Bearing check T03',
      'Rotor repair T07', 'Blade inspection South Park', 'Nacelle check T11', 'Emergency deployment T02', 'Scheduled maintenance T09',
      'Hydraulics check T01', 'Generator inspection T06', 'Pitch adjustment T04', 'Control cabinet check T10', 'Annual maintenance T15',
    ];
    const titlePoolDeTelco = [
      'VSWR-Prüfung Site A', 'RRU-Tausch Berlin Mitte', 'Batterie-Check Cell-Site', 'Connector-Inspektion',
      'Antennen-Check Hamburg', 'Rectifier-Check München', 'Kabelprüfung Köln', 'Cell-Site-Wartung',
      'Notfall-Einsatz Frankfurt', 'Planmäßige Wartung Düsseldorf', 'DC-Spannungscheck', 'PRB-Auslastungsprüfung',
      'Kabinett-Temperaturkontrolle', 'RSRP-Messung', 'Jahreswartung Cell-Site',
    ];
    const titlePoolEnTelco = [
      'VSWR check Site A', 'RRU replacement Berlin', 'Battery check Cell Site', 'Connector inspection',
      'Antenna check Hamburg', 'Rectifier check Munich', 'Cable test Cologne', 'Cell site maintenance',
      'Emergency deployment Frankfurt', 'Scheduled maintenance Düsseldorf', 'DC voltage check', 'PRB utilization check',
      'Cabinet temperature check', 'RSRP measurement', 'Annual cell site maintenance',
    ];
    const titlePool =
      industryCode === 'telco'
        ? (calendarLanguage === 'en' ? titlePoolEnTelco : titlePoolDeTelco)
        : (calendarLanguage === 'en' ? titlePoolEnEnergy : titlePoolDeEnergy);
    const teamsResult = await query<{ id: string }>(
      'SELECT id FROM "Maintenance Team" WHERE industry_id = $1',
      [resolvedIndustryId]
    );
    const baseDate = new Date();
    let entryIndex = 0;
    // Testwartungstermine für alle Teams, ca. 50 % Auslastung (1–2 Einträge pro Team statt 3–6)
    for (const team of teamsResult.rows) {
      const numEntries = 1 + (entryIndex % 2);
      for (let i = 0; i < numEntries; i++) {
        const start = new Date(baseDate);
        start.setDate(start.getDate() + Math.floor((entryIndex + i) / 5));
        start.setHours(7 + (i % 4) * 3, (entryIndex % 2) * 30, 0, 0);
        const end = new Date(start.getTime() + (1.5 + (i % 2)) * 60 * 60 * 1000);
        const calId = `cal-${runId}-${team.id}-${entryIndex}-${Date.now()}`;
        const title = titlePool[(entryIndex + i) % titlePool.length];
        await query(
          `INSERT INTO "Calendar" (id, team_id, start, "end", title, kind, run_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (id) DO NOTHING`,
          [calId, team.id, start.toISOString(), end.toISOString(), title, 'maintenance', runId]
        );
        entryIndex++;
      }
    }

    // Agenten-Service starten (bei agentic_only), damit Watchdog/Planner/Procurement laufen
    const agentsUrl = process.env.AGENTS_URL || 'http://127.0.0.1:8000';
    const language = body.language === 'en' || body.language === 'de' ? body.language : 'de';
    // #region agent log
    fetch('http://127.0.0.1:7242/ingest/40c58b51-00e7-4136-9732-6c4224469587',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'scenario-runs/route.ts:mode-check',message:'mode vor Agenten-Check',data:{mode,runId,willCallAgents:mode==='agentic_only'},timestamp:Date.now(),hypothesisId:'H1'})}).catch(()=>{});
    // #endregion
    if (mode === 'agentic_only') {
      // #region agent log
      fetch('http://127.0.0.1:7242/ingest/40c58b51-00e7-4136-9732-6c4224469587',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'scenario-runs/route.ts:agents-call',message:'POST /run vor fetch',data:{agentsUrl,runId,mode},timestamp:Date.now(),hypothesisId:'H1'})}).catch(()=>{});
      // #endregion
      const controller = new AbortController();
      const timeoutMs = 120000; // 2 Min – Graph mit mehreren LLM-Aufrufen kann dauern
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
      fetch(`${agentsUrl}/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ run_id: runId, language }),
        signal: controller.signal,
      })
        .then(async (res) => {
          clearTimeout(timeoutId);
          // #region agent log
          const text = await res.text();
          fetch('http://127.0.0.1:7242/ingest/40c58b51-00e7-4136-9732-6c4224469587',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'scenario-runs/route.ts:agents-then',message:'POST /run response',data:{ok:res.ok,status:res.status,bodyPreview:text.slice(0,200)},timestamp:Date.now(),hypothesisId:'H2'})}).catch(()=>{});
          // #endregion
          if (!res.ok) {
            console.error('[scenario-runs] Agenten /run Fehler:', res.status, text.slice(0, 500));
            return;
          }
          const data = JSON.parse(text || '{}');
          console.log('[scenario-runs] Agenten /run OK, run_id:', runId, data?.state ? 'state vorhanden' : '');
        })
        .catch((e) => {
          clearTimeout(timeoutId);
          // #region agent log
          fetch('http://127.0.0.1:7242/ingest/40c58b51-00e7-4136-9732-6c4224469587',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'scenario-runs/route.ts:agents-catch',message:'POST /run failed',data:{error:String(e?.message||e)},timestamp:Date.now(),hypothesisId:'H1'})}).catch(()=>{});
          // #endregion
          const msg = e?.message || String(e);
          console.error('[scenario-runs] Agenten /run nicht erreichbar oder Timeout:', msg);
          if (msg.includes('fetch') || msg.includes('ECONNREFUSED')) {
            console.error('[scenario-runs] Hinweis: Agenten-Container starten mit: docker-compose up -d agents');
          }
        });
    }

    return NextResponse.json(rows[0]);
  } catch (err) {
    console.error('Fehler beim Erstellen des Scenario Runs:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unknown error' },
      { status: 500 }
    );
  }
}


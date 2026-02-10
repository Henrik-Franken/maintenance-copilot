import { NextResponse } from 'next/server';
import { query, isDbConfigured } from '@/lib/db';

const AGENTS_URL = process.env.AGENTS_URL || 'http://localhost:8000';
const AGENTS_TIMEOUT_MS = 3000;

/**
 * Qualitätsprüfung vor dem Start einer Simulation: DB und KI-Agenten erreichbar?
 * GET /api/health → { ok: boolean, db: boolean, agents: boolean, message?: string }
 */
export async function GET() {
  const result: { ok: boolean; db: boolean; agents: boolean; message?: string } = {
    ok: true,
    db: false,
    agents: false,
  };

  // DB-Check
  if (!isDbConfigured()) {
    result.message = 'Datenbank nicht konfiguriert (DATABASE_URL fehlt).';
    return NextResponse.json(result, { status: 200 });
  }
  try {
    await query('SELECT 1');
    result.db = true;
  } catch {
    result.ok = false;
    result.message = 'Datenbank nicht erreichbar. PostgreSQL starten (z. B. node scripts/start-dev.js).';
    return NextResponse.json(result, { status: 200 });
  }

  // Agenten-Check (kurzer Timeout)
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), AGENTS_TIMEOUT_MS);
  try {
    const res = await fetch(`${AGENTS_URL}/status`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    result.agents = res.ok;
  } catch {
    clearTimeout(timeout);
    result.agents = false;
  }

  if (!result.agents) {
    result.ok = false;
    if (!result.message) {
      result.message = 'KI-Agenten nicht erreichbar. Für KI-Funktionen: Agenten starten (z. B. node scripts/start-dev.js).';
    }
  }

  return NextResponse.json(result, { status: 200 });
}

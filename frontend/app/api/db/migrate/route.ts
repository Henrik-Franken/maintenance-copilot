import { NextResponse } from 'next/server';
import path from 'path';
import fs from 'fs';
import { query, isDbConfigured } from '@/lib/db';

function splitSqlStatements(sql: string): string[] {
  const out: string[] = [];
  let inDo = false;
  let current = '';
  const lines = sql.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('--')) continue;
    if (trimmed.startsWith('DO $$')) inDo = true;
    if (inDo) {
      current += (current ? '\n' : '') + line;
      if (trimmed.endsWith('$$;')) {
        out.push(current.trim());
        current = '';
        inDo = false;
      }
      continue;
    }
    if (!trimmed) continue;
    current += (current ? '\n' : '') + line;
    if (trimmed.endsWith(';')) {
      out.push(current.trim());
      current = '';
    }
  }
  if (current.trim()) out.push(current.trim());
  return out.filter(Boolean);
}

const MIGRATION_FILES = [
  '00_base_tables.sql',
  '01_simulation_eventlog.sql',
  '02_alter_tables.sql',
  '03_seed_demo.sql',
  '04_realtime_rls.sql',
  '05_scenario_run_overlay.sql',
  '06_seed_testdata_mid_scenario.sql',
  '07_seed_devices_germany.sql',
  '08_seed_maintenance_teams.sql',
  '09_multi_industry_schema.sql',
  '10_migrate_existing_data.sql',
  '11_seed_telco_industry.sql',
  '12_seed_telco_devices.sql',
  '13_seed_demo_scenarios.sql',
  '14_device_industry_id.sql',
  '15_seed_telco_more_cells.sql',
  '16_maintenance_team_industry.sql',
];

export async function POST() {
  if (!isDbConfigured()) {
    return NextResponse.json(
      { error: 'DATABASE_URL is not set' },
      { status: 400 }
    );
  }
  const migrationsDir = path.join(process.cwd(), '..', 'migrations');
  if (!fs.existsSync(migrationsDir)) {
    return NextResponse.json(
      { error: `Migrations directory not found: ${migrationsDir}` },
      { status: 500 }
    );
  }
  const results: string[] = [];
  for (const file of MIGRATION_FILES) {
    const filePath = path.join(migrationsDir, file);
    if (!fs.existsSync(filePath)) {
      results.push(`Skip (missing): ${file}`);
      continue;
    }
    try {
      const sql = fs.readFileSync(filePath, 'utf-8');
      const statements = splitSqlStatements(sql);
      for (const stmt of statements) {
        if (stmt.trim().length > 0) await query(stmt.trim());
      }
      results.push(`OK: ${file}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`Migration ${file}:`, err);
      results.push(`Skip (${msg.slice(0, 60)}): ${file}`);
    }
  }
  const anyOk = results.some((r) => r.startsWith('OK:'));
  return NextResponse.json({
    success: anyOk,
    results,
  });
}

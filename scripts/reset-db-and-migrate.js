/**
 * Setzt die Datenbank zurück (DROP SCHEMA public CASCADE) und führt alle
 * Migrationen 00–14 neu aus. Danach sind alle Seed-Daten wieder vorhanden.
 *
 * Aufruf: node scripts/reset-db-and-migrate.js (aus Projektroot)
 * Voraussetzung: .env mit DATABASE_URL
 */

const path = require('path');
const fs = require('fs');

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf8').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  content.split('\n').forEach((line) => {
    const m = line.match(/^\s*([^#=]+)=(.*)$/);
    if (m) {
      const key = m[1].trim();
      let val = m[2].trim().replace(/^["']|["']$/g, '').replace(/\r$/, '');
      if (key) process.env[key] = val;
    }
  });
}

const root = path.join(__dirname, '..');
loadEnvFile(path.join(root, '.env'));
loadEnvFile(path.join(root, 'frontend', '.env.local'));

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error('Fehler: DATABASE_URL muss in .env gesetzt sein.');
  process.exit(1);
}

const { Pool } = require('pg');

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
];

function splitSqlStatements(sql) {
  const out = [];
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

async function main() {
  const migrationsDir = path.join(root, 'migrations');
  if (!fs.existsSync(migrationsDir)) {
    console.error('Migrations-Ordner nicht gefunden:', migrationsDir);
    process.exit(1);
  }

  const pool = new Pool({ connectionString: DATABASE_URL, connectionTimeoutMillis: 10000 });

  try {
    console.log('Schema public wird zurückgesetzt (DROP SCHEMA public CASCADE)...');
    await pool.query('DROP SCHEMA IF EXISTS public CASCADE');
    await pool.query('CREATE SCHEMA public');
    await pool.query('GRANT ALL ON SCHEMA public TO public');
    console.log('Schema neu erstellt. Führe alle Migrationen aus...\n');

    for (const file of MIGRATION_FILES) {
      const filePath = path.join(migrationsDir, file);
      if (!fs.existsSync(filePath)) {
        console.log('  Skip (fehlt):', file);
        continue;
      }
      const sql = fs.readFileSync(filePath, 'utf-8');
      const statements = splitSqlStatements(sql);
      for (const stmt of statements) {
        if (stmt.trim().length > 0) await pool.query(stmt.trim());
      }
      console.log('  OK:', file);
    }

    console.log('\nAlle Migrationen erfolgreich. Datenbank enthält alle Seed-Daten.');
  } catch (err) {
    console.error('Fehler:', err.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

main();

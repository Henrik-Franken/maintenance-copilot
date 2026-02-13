/**
 * Führt nur die Telco-relevanten Migrationen 11–14 aus (Industry, Devices, Scenarios, Device.industry_id).
 * Aufruf: node scripts/run-migrate-telco-only.js (aus Projektroot)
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

const TELCO_MIGRATION_FILES = [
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
  const pool = new Pool({ connectionString: DATABASE_URL, connectionTimeoutMillis: 8000 });
  const results = [];

  try {
    for (const file of TELCO_MIGRATION_FILES) {
      const filePath = path.join(migrationsDir, file);
      if (!fs.existsSync(filePath)) {
        results.push(`Skip (fehlt): ${file}`);
        continue;
      }
      const sql = fs.readFileSync(filePath, 'utf-8');
      const statements = splitSqlStatements(sql);
      for (const stmt of statements) {
        if (stmt.trim().length > 0) await pool.query(stmt.trim());
      }
      results.push(`OK: ${file}`);
    }
    console.log('Telco-Migrationen (11–14) ausgeführt:');
    results.forEach((r) => console.log('  ', r));
  } catch (err) {
    console.error('Fehler:', err.message);
    console.log('Bisher:', results);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

main();

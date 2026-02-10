/**
 * Führt nur Migration 14_device_industry_id.sql aus (Device.industry_id).
 * Aufruf: node scripts/run-migrate-14-only.js (aus Projektroot oder scripts/)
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
  const filePath = path.join(migrationsDir, '14_device_industry_id.sql');
  if (!fs.existsSync(filePath)) {
    console.error('Datei nicht gefunden:', filePath);
    process.exit(1);
  }
  const sql = fs.readFileSync(filePath, 'utf-8');
  const statements = splitSqlStatements(sql);
  const pool = new Pool({ connectionString: DATABASE_URL, connectionTimeoutMillis: 8000 });
  try {
    for (const stmt of statements) {
      if (stmt.trim().length > 0) await pool.query(stmt.trim());
    }
    console.log('OK: 14_device_industry_id.sql ausgeführt');
  } catch (err) {
    console.error('Fehler:', err.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

main();

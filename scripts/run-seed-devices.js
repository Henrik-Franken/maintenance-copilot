/**
 * Führt nur die Geräte-Seed-Migration (20 Turbinen Deutschland) aus.
 * Aufruf: node scripts/run-seed-devices.js (aus Projektroot)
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

async function main() {
  const filePath = path.join(root, 'migrations', '07_seed_devices_germany.sql');
  if (!fs.existsSync(filePath)) {
    console.error('Datei nicht gefunden:', filePath);
    process.exit(1);
  }
  const sql = fs.readFileSync(filePath, 'utf-8');
  const pool = new Pool({ connectionString: DATABASE_URL, connectionTimeoutMillis: 8000 });
  try {
    await pool.query(sql);
    console.log('OK: 20 Geräte (Turbinen/Solar) eingefügt – falls noch nicht vorhanden.');
  } catch (err) {
    console.error('Fehler:', err.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

main();

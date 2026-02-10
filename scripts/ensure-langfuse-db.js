/**
 * Erstellt die Datenbank "langfuse" für den Langfuse-Container (Observability).
 * Verbindung zur gleichen Postgres-Instanz wie DATABASE_URL, aber zur DB "postgres".
 * Aufruf: node scripts/ensure-langfuse-db.js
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
  console.error('DATABASE_URL nicht gesetzt (.env)');
  process.exit(1);
}

// Verbinde zur Default-DB "postgres", um eine neue DB zu erstellen
const url = DATABASE_URL.replace(/\/[^/]+$/, '/postgres');
const { Pool } = require('pg');
const pool = new Pool({ connectionString: url, connectionTimeoutMillis: 5000 });

async function main() {
  try {
    await pool.query('CREATE DATABASE langfuse');
    console.log('Datenbank "langfuse" erstellt.');
  } catch (err) {
    if (err.code === '42P04') {
      console.log('Datenbank "langfuse" existiert bereits.');
    } else {
      console.error('Fehler:', err.message);
      process.exit(1);
    }
  } finally {
    await pool.end();
  }
}

main();

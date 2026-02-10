/**
 * Lädt alle Daten von Supabase in die lokale PostgreSQL-Datenbank und erstellt
 * parallel Backup-Dateien (JSON pro Tabelle + eine data.sql mit allen INSERTs).
 *
 * Voraussetzung: .env mit SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (oder NEXT_PUBLIC_*) und DATABASE_URL.
 * Aufruf: node scripts/sync-and-backup-from-supabase.js (aus Projektroot)
 *
 * Backup-Ordner: backups/supabase_YYYY-MM-DD_HH-mm-ss/
 *   - <TableName>.json     (Dateiname mit Unterstrichen statt Leerzeichen)
 *   - data.sql             (alle INSERT-Statements, Reihenfolge für Restore)
 *   - manifest.json        (Tabellen, Zeilenanzahl, Zeitstempel)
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

const { createClient } = require('@supabase/supabase-js');
const { Pool } = require('pg');

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const DATABASE_URL = process.env.DATABASE_URL;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Fehler: SUPABASE_URL und SUPABASE_SERVICE_ROLE_KEY (oder NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY) müssen in .env stehen.');
  process.exit(1);
}
if (!DATABASE_URL) {
  console.error('Fehler: DATABASE_URL muss in .env gesetzt sein (z.B. postgresql://postgres:postgres@localhost:5434/maintenance_copilot).');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
const pool = new Pool({ connectionString: DATABASE_URL });

const TABLE_ORDER = [
  'Scenario',
  'Device',
  'Maintenance Team',
  'Spares',
  'Incident',
  'Maintenance Proposal',
  'Maintenance Plan',
  'Calendar',
];

function quoteId(name) {
  return `"${name.replace(/"/g, '""')}"`;
}

function escapeValue(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (typeof v === 'number' && !Number.isNaN(v)) return String(v);
  if (typeof v === 'object' && v !== null) return "'" + JSON.stringify(v).replace(/'/g, "''") + "'::jsonb";
  return "'" + String(v).replace(/'/g, "''") + "'";
}

function tableToFileName(tableName) {
  return tableName.replace(/\s+/g, '_') + '.json';
}

/** Gibt { rows } zurück oder { skipped: true, message } wenn Tabelle in Supabase fehlt. */
async function fetchFromSupabase(tableName, progressCallback) {
  if (progressCallback) progressCallback(`Lade ${tableName}...`);
  let allData = [];
  let page = 0;
  const pageSize = 1000;
  let hasMore = true;

  while (hasMore) {
    const { data, error, count } = await supabase
      .from(tableName)
      .select('*', { count: 'exact' })
      .range(page * pageSize, (page + 1) * pageSize - 1);

    if (error) {
      const msg = (error.message || '').toLowerCase();
      const code = (error.code || '');
      const notFound = msg.includes('relation') || msg.includes('does not exist') || msg.includes('not found') || code === 'PGRST116' || code === '42P01';
      if (notFound) {
        return { skipped: true, message: error.message };
      }
      throw new Error(`Supabase ${tableName}: ${error.message}`);
    }
    if (data) allData = allData.concat(data);
    hasMore = data && data.length === pageSize;
    page++;
    if (progressCallback && count !== null) progressCallback(`  ${tableName}: ${allData.length} / ${count} Zeilen`);
  }
  return { rows: allData };
}

function buildInsertStatements(tableName, rows) {
  if (rows.length === 0) return '';
  const allKeys = new Set();
  rows.forEach((r) => Object.keys(r).forEach((k) => allKeys.add(k)));
  const cols = [...allKeys];
  const colList = cols.map(quoteId).join(', ');
  const lines = [];
  const batchSize = 50;
  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize);
    const valuesList = batch
      .map((row) => cols.map((c) => escapeValue(row[c])).join(', '))
      .map((v) => `(${v})`)
      .join(',\n  ');
    lines.push(`INSERT INTO ${quoteId(tableName)} (${colList}) VALUES\n  ${valuesList};`);
  }
  return lines.join('\n\n') + '\n';
}

async function getLocalColumnNames(client, tableName) {
  const { rows } = await client.query(
    `SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 ORDER BY ordinal_position`,
    [tableName]
  );
  return rows.map((r) => r.column_name);
}

function pickRowForLocalColumns(row, localCols) {
  const out = {};
  const rowKeysLower = {};
  Object.keys(row || {}).forEach((k) => { rowKeysLower[k.toLowerCase()] = k; });
  for (const col of localCols) {
    const key = rowKeysLower[col.toLowerCase()] ?? col;
    if (row.hasOwnProperty(key)) out[col] = row[key];
  }
  return out;
}

async function truncateLocal(client, tableNames) {
  const order = [...tableNames].reverse();
  for (const table of order) {
    try {
      await client.query(`TRUNCATE TABLE ${quoteId(table)} CASCADE`);
      console.log('  TRUNCATE', table);
    } catch (e) {
      if (e.code === '42P01') console.log('  Tabelle existiert noch nicht:', table);
      else throw e;
    }
  }
}

async function insertIntoLocal(client, tableName, rows) {
  if (rows.length === 0) {
    console.log('  Keine Zeilen für', tableName);
    return 0;
  }
  const localCols = await getLocalColumnNames(client, tableName);
  if (localCols.length === 0) {
    console.log('  Tabelle existiert nicht lokal:', tableName);
    return 0;
  }
  const cols = localCols;
  const colList = cols.map(quoteId).join(', ');
  let inserted = 0;
  const batchSize = 100;

  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize);
    const mapped = batch.map((row) => pickRowForLocalColumns(row, localCols));
    const valuesList = mapped.map((row) => cols.map((c) => escapeValue(row[c])).join(', ')).map((v) => `(${v})`).join(', ');
    const sql = `INSERT INTO ${quoteId(tableName)} (${colList}) VALUES ${valuesList}`;
    await client.query(sql);
    inserted += batch.length;
  }
  console.log(`  INSERT ${tableName}: ${inserted} Zeilen`);
  return inserted;
}

async function main() {
  const backupTimestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const backupDir = path.join(root, 'backups', `supabase_${backupTimestamp}`);
  fs.mkdirSync(backupDir, { recursive: true });
  console.log('Backup-Ordner:', backupDir);

  const manifest = { timestamp: new Date().toISOString(), tables: {}, skipped: [], totalRows: 0 };
  const sqlParts = [];
  const fetchedTables = [];

  console.log('\n=== 1/2 Daten von Supabase lesen und Backup schreiben ===\n');

  for (let i = 0; i < TABLE_ORDER.length; i++) {
    const tableName = TABLE_ORDER[i];
    const progress = `[${i + 1}/${TABLE_ORDER.length}]`;
    console.log(`${progress} ${tableName}`);

    const result = await fetchFromSupabase(tableName, (msg) => console.log(`  ${msg}`));

    if (result.skipped) {
      console.log(`  ⏭️  Übersprungen (nicht in Supabase): ${result.message || tableName}`);
      manifest.skipped.push(tableName);
      continue;
    }

    const rows = result.rows;
    fetchedTables.push({ tableName, rows });

    const jsonPath = path.join(backupDir, tableToFileName(tableName));
    fs.writeFileSync(jsonPath, JSON.stringify(rows, null, 2), 'utf8');
    console.log(`  → ${path.basename(jsonPath)} (${rows.length} Zeilen)`);

    sqlParts.push(buildInsertStatements(tableName, rows));
    manifest.tables[tableName] = rows.length;
    manifest.totalRows += rows.length;
  }

  const dataSqlPath = path.join(backupDir, 'data.sql');
  fs.writeFileSync(
    dataSqlPath,
    '-- Supabase-Daten-Export. Reihenfolge beachten bei Restore.\n\n' + sqlParts.join('\n'),
    'utf8'
  );
  console.log(`  → data.sql erstellt`);

  fs.writeFileSync(path.join(backupDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
  console.log(`  → manifest.json (${manifest.totalRows} Zeilen gesamt)`);
  if (manifest.skipped.length) console.log(`  Übersprungen (nicht in Supabase): ${manifest.skipped.join(', ')}\n`);

  console.log('=== 2/2 Lokale Datenbank füllen ===\n');
  const client = await pool.connect();
  try {
    const tablesToSync = fetchedTables.map((t) => t.tableName);
    if (tablesToSync.length === 0) {
      console.log('Keine Tabellen von Supabase geladen – nichts zum Synchronisieren.');
      return;
    }
    console.log('Lokale Tabellen leeren (CASCADE)...');
    await truncateLocal(client, tablesToSync);

    console.log('\nDaten in lokale DB einfügen...');
    let totalRows = 0;
    for (const { tableName, rows } of fetchedTables) {
      totalRows += await insertIntoLocal(client, tableName, rows);
    }
    console.log(`\n✅ Sync abgeschlossen. ${totalRows} Zeilen in lokale DB geschrieben.`);
    console.log(`✅ Backup in: ${backupDir}`);
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  if (err.code === 'ECONNREFUSED') {
    console.error('Lokale PostgreSQL nicht erreichbar. Bitte: docker-compose up -d postgres');
  } else {
    console.error(err);
  }
  process.exit(1);
});

/**
 * Synchronisiert Daten von Supabase direkt über Docker-Container
 * Umgeht lokale PostgreSQL-Konflikte
 */

const path = require('path');
const fs = require('fs');
const { execSync } = require('child_process');

const root = path.join(__dirname, '..');

// .env laden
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

loadEnvFile(path.join(root, '.env'));
loadEnvFile(path.join(root, 'frontend', '.env.local'));

const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Fehler: SUPABASE_URL und SUPABASE_SERVICE_ROLE_KEY müssen in .env stehen.');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const TABLE_ORDER = [
  'Scenario',
  'Device',
  'Maintenance Team',
  'Spares',
  'Incident',
  'Maintenance Proposal',
  'Maintenance Plan',
  'Calendar',
  'Simulation',
  'Event Log',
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

async function fetchFromSupabase(tableName) {
  console.log(`  Lade ${tableName}...`);
  let allData = [];
  let page = 0;
  const pageSize = 1000;
  let hasMore = true;

  while (hasMore) {
    const { data, error } = await supabase
      .from(tableName)
      .select('*')
      .range(page * pageSize, (page + 1) * pageSize - 1);
    
    if (error) {
      if (error.code === 'PGRST116') {
        console.log(`  ⚠️  Tabelle ${tableName} existiert nicht in Supabase`);
        return [];
      }
      throw new Error(`Supabase ${tableName}: ${error.message}`);
    }
    
    if (data) {
      allData = allData.concat(data);
    }
    
    hasMore = data && data.length === pageSize;
    page++;
  }
  
  return allData;
}

async function insertViaDocker(tableName, rows) {
  if (rows.length === 0) {
    console.log(`  Keine Zeilen für ${tableName}`);
    return 0;
  }

  // Erstelle temporäre SQL-Datei
  const tempFile = path.join(root, 'temp_insert.sql');
  const allKeys = new Set();
  rows.forEach((r) => Object.keys(r).forEach((k) => allKeys.add(k)));
  const cols = [...allKeys];
  const colList = cols.map(quoteId).join(', ');

  let sqlContent = `TRUNCATE TABLE ${quoteId(tableName)} CASCADE;\n\n`;
  
  const batchSize = 100;
  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize);
    const valuesList = batch.map(row => {
      const values = cols.map((c) => escapeValue(row[c])).join(', ');
      return `(${values})`;
    }).join(', ');
    
    sqlContent += `INSERT INTO ${quoteId(tableName)} (${colList}) VALUES ${valuesList};\n`;
  }

  fs.writeFileSync(tempFile, sqlContent, 'utf-8');

  try {
    // Führe SQL über Docker aus
    execSync(`docker exec -i maintenance-copilot-db psql -U postgres -d maintenance_copilot < "${tempFile}"`, {
      cwd: root,
      stdio: 'inherit',
    });
    console.log(`  ✅ ${tableName}: ${rows.length} Zeilen eingefügt`);
    return rows.length;
  } catch (err) {
    console.error(`  ❌ Fehler bei ${tableName}:`, err.message);
    throw err;
  } finally {
    // Lösche temporäre Datei
    try {
      fs.unlinkSync(tempFile);
    } catch (_) {}
  }
}

async function main() {
  console.log('=== Daten-Synchronisation von Supabase (via Docker) ===\n');

  let totalRows = 0;
  const startTime = Date.now();

  for (let i = 0; i < TABLE_ORDER.length; i++) {
    const tableName = TABLE_ORDER[i];
    const progress = `[${i + 1}/${TABLE_ORDER.length}]`;
    console.log(`${progress} ${tableName}`);

    try {
      const rows = await fetchFromSupabase(tableName);
      const inserted = await insertViaDocker(tableName, rows);
      totalRows += inserted;
    } catch (err) {
      console.error(`  ❌ Fehler bei ${tableName}:`, err.message);
    }
  }

  const duration = ((Date.now() - startTime) / 1000).toFixed(2);
  console.log(`\n✅ Sync abgeschlossen.`);
  console.log(`   ${totalRows} Zeilen synchronisiert in ${duration}s`);
}

main().catch((err) => {
  console.error('Fehler:', err);
  process.exit(1);
});


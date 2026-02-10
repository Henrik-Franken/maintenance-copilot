/**
 * Kopiert alle Daten aus Supabase in die lokale PostgreSQL-Datenbank.
 * Voraussetzung: .env im Projektroot mit SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY und DATABASE_URL.
 * Aufruf: node scripts/sync-supabase-to-local.js [--schema] [--validate] (aus Projektroot)
 * 
 * Optionen:
 *   --schema     Prüft auch Schema-Übereinstimmung (nutzt sync-schema-from-supabase.js)
 *   --validate   Validiert Schema vor dem Daten-Sync
 *   --dry-run    Zeigt was synchronisiert würde, ohne Änderungen vorzunehmen
 */

const path = require('path');
const fs = require('fs');

// .env laden (Projektroot + optional frontend/.env.local), ohne dotenv-Paket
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
  console.error('Fehler: SUPABASE_URL und SUPABASE_SERVICE_ROLE_KEY (oder NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY) müssen in .env oder frontend/.env.local stehen.');
  console.error('  SUPABASE_URL vorhanden:', !!process.env.SUPABASE_URL, '| NEXT_PUBLIC_SUPABASE_URL:', !!process.env.NEXT_PUBLIC_SUPABASE_URL);
  console.error('  SUPABASE_SERVICE_ROLE_KEY vorhanden:', !!process.env.SUPABASE_SERVICE_ROLE_KEY, '| NEXT_PUBLIC_SUPABASE_ANON_KEY:', !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  process.exit(1);
}
if (!DATABASE_URL) {
  console.error('Fehler: DATABASE_URL muss in .env gesetzt sein (z.B. postgresql://postgres:postgres@localhost:5432/maintenance_copilot).');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
const pool = new Pool({ connectionString: DATABASE_URL });

// Reihenfolge: zuerst Tabellen ohne FK-Abhängigkeit von anderen, dann abhängige.
// Beim Leeren: umgekehrte Reihenfolge (CASCADE).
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

// Parse Command-Line Arguments
const args = process.argv.slice(2);
const OPTIONS = {
  schema: args.includes('--schema'),
  validate: args.includes('--validate'),
  dryRun: args.includes('--dry-run'),
};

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

async function truncateLocal(client, tableNames) {
  const order = [...(tableNames || TABLE_ORDER)].reverse();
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

/** Gibt rows-Array zurück oder null wenn Tabelle in Supabase fehlt. */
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
      if (notFound) return null;
      throw new Error(`Supabase ${tableName}: ${error.message}`);
    }

    if (data) allData = allData.concat(data);
    hasMore = data && data.length === pageSize;
    page++;
    if (progressCallback && count !== null) progressCallback(`  ${tableName}: ${allData.length} / ${count} Zeilen geladen`);
  }
  return allData;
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
    if (Object.prototype.hasOwnProperty.call(row, key)) out[col] = row[key];
  }
  return out;
}

async function insertIntoLocal(client, tableName, rows, dryRun = false) {
  if (rows.length === 0) {
    console.log('  Keine Zeilen für', tableName);
    return 0;
  }
  if (dryRun) {
    console.log(`  [DRY-RUN] Würde ${rows.length} Zeilen in ${tableName} einfügen`);
    return rows.length;
  }

  const localCols = await getLocalColumnNames(client, tableName);
  if (localCols.length === 0) {
    console.log('  Tabelle existiert nicht lokal:', tableName);
    return 0;
  }
  const colList = localCols.map(quoteId).join(', ');
  let inserted = 0;
  const batchSize = 100;

  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize);
    const mapped = batch.map((row) => pickRowForLocalColumns(row, localCols));
    const valuesList = mapped.map((row) => localCols.map((c) => escapeValue(row[c])).join(', ')).map((v) => `(${v})`).join(', ');
    const sql = `INSERT INTO ${quoteId(tableName)} (${colList}) VALUES ${valuesList}`;
    try {
      await client.query(sql);
      inserted += batch.length;
    } catch (e) {
      console.error(`Insert fehlgeschlagen für ${tableName} (Batch ${Math.floor(i / batchSize) + 1}):`, e.message);
      throw e;
    }
  }
  console.log(`  INSERT ${tableName}: ${inserted} Zeilen`);
  return inserted;
}

/**
 * Validiert dass lokales Schema mit Supabase übereinstimmt
 */
async function validateSchema(client) {
  console.log('\nValidiere Schema...');
  const issues = [];
  
  for (const tableName of TABLE_ORDER) {
    // Prüfe ob Tabelle lokal existiert
    const { rows: tableExists } = await client.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_name = $1
      )
    `, [tableName]);

    if (!tableExists[0].exists) {
      issues.push(`Tabelle ${tableName} existiert nicht lokal`);
      continue;
    }

    // Prüfe ob Tabelle in Supabase existiert (durch Test-Query)
    try {
      const { error } = await supabase
        .from(tableName)
        .select('*')
        .limit(0);
      
      if (error && error.code === 'PGRST116') {
        issues.push(`Tabelle ${tableName} existiert nicht in Supabase`);
      }
    } catch (err) {
      issues.push(`Fehler beim Prüfen von ${tableName} in Supabase: ${err.message}`);
    }
  }

  if (issues.length > 0) {
    console.log('Schema-Validierung gefundene Probleme:');
    issues.forEach(issue => console.log(`  ⚠️  ${issue}`));
    return false;
  } else {
    console.log('✅ Schema-Validierung erfolgreich: Alle Tabellen vorhanden');
    return true;
  }
}

async function main() {
  const client = await pool.connect();
  try {
    console.log('=== Daten-Synchronisation von Supabase ===\n');
    
    if (OPTIONS.dryRun) {
      console.log('🔍 DRY-RUN Modus: Keine Änderungen werden vorgenommen\n');
    }

    // Schema-Validierung falls gewünscht
    if (OPTIONS.validate || OPTIONS.schema) {
      const isValid = await validateSchema(client);
      if (!isValid && OPTIONS.validate) {
        console.error('\n❌ Schema-Validierung fehlgeschlagen. Bitte zuerst Schema synchronisieren.');
        console.error('   Führe aus: node scripts/sync-schema-from-supabase.js');
        process.exit(1);
      }
    }

    // Schema-Sync falls gewünscht
    if (OPTIONS.schema) {
      console.log('\nFühre Schema-Sync aus...');
      const { execSync } = require('child_process');
      try {
        execSync('node scripts/sync-schema-from-supabase.js', {
          cwd: root,
          stdio: 'inherit',
        });
        console.log('Schema-Sync abgeschlossen.\n');
      } catch (err) {
        console.error('Schema-Sync fehlgeschlagen:', err.message);
        if (!OPTIONS.validate) {
          console.log('Fortfahren mit Daten-Sync...\n');
        } else {
          process.exit(1);
        }
      }
    }

    console.log('\nDaten aus Supabase lesen...');
    const startTime = Date.now();
    const toSync = [];

    for (let i = 0; i < TABLE_ORDER.length; i++) {
      const tableName = TABLE_ORDER[i];
      const progress = `[${i + 1}/${TABLE_ORDER.length}]`;
      console.log(`\n${progress} ${tableName}`);

      try {
        const rows = await fetchFromSupabase(tableName, (msg) => {
          if (!OPTIONS.dryRun) console.log(`  ${msg}`);
        });
        if (rows === null) {
          console.log('  ⏭️  Übersprungen (nicht in Supabase)');
          continue;
        }
        toSync.push({ tableName, rows });
      } catch (err) {
        console.error(`  ❌ Fehler bei ${tableName}:`, err.message);
        if (!OPTIONS.dryRun) throw err;
      }
    }

    if (!OPTIONS.dryRun && toSync.length > 0) {
      console.log('\nLokale Tabellen leeren (CASCADE)...');
      await truncateLocal(client, toSync.map((t) => t.tableName));
    } else if (OPTIONS.dryRun) {
      console.log('\n[DRY-RUN] Würde lokale Tabellen leeren...');
    }

    console.log('\nDaten lokal einfügen...');
    let totalRows = 0;
    for (const { tableName, rows } of toSync) {
      const inserted = await insertIntoLocal(client, tableName, rows, OPTIONS.dryRun);
      totalRows += inserted;
    }
    
    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log(`\n${OPTIONS.dryRun ? '[DRY-RUN] ' : ''}✅ Sync abgeschlossen.`);
    console.log(`   ${totalRows} Zeilen synchronisiert in ${duration}s`);
    
    if (OPTIONS.dryRun) {
      console.log('\n💡 Um tatsächlich zu synchronisieren, führe das Skript ohne --dry-run aus.');
    }
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((err) => {
  if (err.code === 'ECONNREFUSED' || (err.errors && err.errors.some((e) => e.code === 'ECONNREFUSED'))) {
    console.error('Lokale PostgreSQL ist nicht erreichbar (localhost:5432).');
    console.error('Bitte zuerst starten: docker compose up -d postgres');
    console.error('Dann unter http://localhost:6715/settings „Migrationen ausführen“, danach dieses Skript erneut starten.');
  } else {
    console.error(err);
  }
  process.exit(1);
});

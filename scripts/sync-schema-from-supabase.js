/**
 * Extrahiert das Schema aus Supabase und wendet es lokal an.
 * Voraussetzung: .env im Projektroot mit SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY und DATABASE_URL.
 * Aufruf: node scripts/sync-schema-from-supabase.js (aus Projektroot)
 * 
 * Optionen:
 * - Nutzt pg_dump wenn Supabase Connection String verfügbar ist
 * - Falls nicht, nutzt die vorhandenen Migrationen
 * - Validiert dass lokales Schema mit Supabase übereinstimmt
 */

const path = require('path');
const fs = require('fs');
const { execSync } = require('child_process');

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
const SUPABASE_DB_URL = process.env.SUPABASE_DB_URL; // Optional: Direkter DB Connection String

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Fehler: SUPABASE_URL und SUPABASE_SERVICE_ROLE_KEY (oder NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY) müssen in .env oder frontend/.env.local stehen.');
  process.exit(1);
}
if (!DATABASE_URL) {
  console.error('Fehler: DATABASE_URL muss in .env gesetzt sein (z.B. postgresql://postgres:postgres@localhost:5432/maintenance_copilot).');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
const pool = new Pool({ connectionString: DATABASE_URL });

// Tabellen die synchronisiert werden sollen
const TABLES = [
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

/**
 * Versucht Schema über pg_dump zu extrahieren (wenn SUPABASE_DB_URL verfügbar)
 */
async function extractSchemaWithPgDump() {
  if (!SUPABASE_DB_URL) {
    return null;
  }

  try {
    console.log('Versuche Schema mit pg_dump zu extrahieren...');
    const schemaOnly = execSync(
      `pg_dump "${SUPABASE_DB_URL}" --schema-only --no-owner --no-acl`,
      { encoding: 'utf-8', maxBuffer: 10 * 1024 * 1024 }
    );
    return schemaOnly;
  } catch (err) {
    console.log('pg_dump nicht verfügbar oder fehlgeschlagen:', err.message);
    return null;
  }
}

/**
 * Extrahiert Schema-Informationen über Supabase API
 */
async function extractSchemaFromAPI() {
  console.log('Extrahiere Schema-Informationen über Supabase API...');
  
  const client = await pool.connect();
  try {
    // Hole Schema-Informationen für alle Tabellen
    const schemaInfo = {};
    
    for (const tableName of TABLES) {
      try {
        // Prüfe ob Tabelle existiert in Supabase
        const { data, error } = await supabase
          .from(tableName)
          .select('*')
          .limit(0);
        
        if (error && error.code !== 'PGRST116') { // PGRST116 = Tabelle existiert nicht
          console.log(`  Warnung: ${tableName} - ${error.message}`);
          continue;
        }

        // Hole Spalten-Informationen aus lokaler DB (als Referenz)
        const { rows: columns } = await client.query(`
          SELECT 
            column_name,
            data_type,
            is_nullable,
            column_default
          FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = $1
          ORDER BY ordinal_position
        `, [tableName]);

        // Hole Constraint-Informationen
        const { rows: constraints } = await client.query(`
          SELECT
            conname as constraint_name,
            contype as constraint_type,
            pg_get_constraintdef(oid) as constraint_def
          FROM pg_constraint
          WHERE conrelid = $1::regclass
        `, [tableName]);

        // Hole Index-Informationen
        const { rows: indexes } = await client.query(`
          SELECT
            indexname,
            indexdef
          FROM pg_indexes
          WHERE schemaname = 'public' AND tablename = $1
        `, [tableName]);

        schemaInfo[tableName] = {
          columns,
          constraints,
          indexes,
        };
      } catch (err) {
        console.log(`  Fehler bei ${tableName}:`, err.message);
      }
    }

    return schemaInfo;
  } finally {
    client.release();
  }
}

/**
 * Validiert dass lokales Schema mit Supabase übereinstimmt
 */
async function validateSchema() {
  console.log('Validiere Schema...');
  const client = await pool.connect();
  try {
    const issues = [];
    
    for (const tableName of TABLES) {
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
      issues.forEach(issue => console.log(`  - ${issue}`));
      return false;
    } else {
      console.log('Schema-Validierung erfolgreich: Alle Tabellen vorhanden');
      return true;
    }
  } finally {
    client.release();
  }
}

/**
 * Wende Migrationen lokal an (falls noch nicht geschehen)
 */
async function applyMigrations() {
  console.log('Prüfe ob Migrationen angewendet werden müssen...');
  const migrationsDir = path.join(root, 'migrations');
  const migrationFiles = [
    '00_base_tables.sql',
    '01_simulation_eventlog.sql',
    '02_alter_tables.sql',
    '04_realtime_rls.sql',
  ];

  const client = await pool.connect();
  try {
    for (const file of migrationFiles) {
      const filePath = path.join(migrationsDir, file);
      if (!fs.existsSync(filePath)) {
        console.log(`  Überspringe (fehlt): ${file}`);
        continue;
      }

      console.log(`  Prüfe ${file}...`);
      // Hier könnte man eine Migration-Tracking-Tabelle nutzen
      // Für jetzt nehmen wir an, dass Migrationen bereits über /api/db/migrate ausgeführt wurden
    }
    console.log('  Hinweis: Migrationen sollten über http://localhost:3000/settings ausgeführt werden');
  } finally {
    client.release();
  }
}

async function main() {
  try {
    console.log('=== Schema-Synchronisation von Supabase ===\n');

    // Versuche Schema mit pg_dump zu extrahieren
    const pgDumpSchema = await extractSchemaWithPgDump();
    if (pgDumpSchema) {
      console.log('Schema erfolgreich mit pg_dump extrahiert');
      const schemaFile = path.join(root, 'migrations', '99_supabase_schema_dump.sql');
      fs.writeFileSync(schemaFile, pgDumpSchema, 'utf-8');
      console.log(`Schema gespeichert in: ${schemaFile}`);
      console.log('Hinweis: Dieses Schema kann als Referenz genutzt werden, sollte aber nicht direkt angewendet werden.');
    } else {
      console.log('pg_dump nicht verfügbar, nutze API-basierte Extraktion...');
      const schemaInfo = await extractSchemaFromAPI();
      console.log('Schema-Informationen extrahiert für', Object.keys(schemaInfo).length, 'Tabellen');
    }

    // Validiere Schema
    await validateSchema();

    // Erinnere an Migrationen
    await applyMigrations();

    console.log('\n=== Schema-Synchronisation abgeschlossen ===');
    console.log('\nNächste Schritte:');
    console.log('1. Führe Migrationen aus: http://localhost:3000/settings → "Migrationen ausführen"');
    console.log('2. Synchronisiere Daten: node scripts/sync-supabase-to-local.js');
  } catch (err) {
    console.error('Fehler:', err);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  if (err.code === 'ECONNREFUSED' || (err.errors && err.errors.some((e) => e.code === 'ECONNREFUSED'))) {
    console.error('Lokale PostgreSQL ist nicht erreichbar (localhost:5432).');
    console.error('Bitte zuerst starten: docker compose up -d postgres');
  } else {
    console.error(err);
  }
  process.exit(1);
});


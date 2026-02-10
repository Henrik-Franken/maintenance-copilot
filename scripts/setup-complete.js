/**
 * Vollständiges Setup: Docker starten, Migrationen ausführen, Schema und Daten von Supabase synchronisieren
 * Aufruf: node scripts/setup-complete.js [--skip-docker] [--skip-schema] [--skip-data]
 */

const path = require('path');
const fs = require('fs');
const { execSync, spawn } = require('child_process');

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

const args = process.argv.slice(2);
const OPTIONS = {
  skipDocker: args.includes('--skip-docker'),
  skipSchema: args.includes('--skip-schema'),
  skipData: args.includes('--skip-data'),
};

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function runCommand(cmd, options = {}) {
  try {
    const result = execSync(cmd, {
      encoding: 'utf-8',
      stdio: options.silent ? 'pipe' : 'inherit',
      cwd: options.cwd || root,
      ...options,
    });
    return { success: true, output: result };
  } catch (err) {
    return { success: false, error: err.message, output: err.stdout || err.stderr };
  }
}

async function checkDocker() {
  console.log('Prüfe Docker...');
  const result = runCommand('docker ps', { silent: true });
  if (!result.success) {
    console.error('❌ Docker läuft nicht oder ist nicht installiert.');
    console.error('   Bitte Docker Desktop starten und erneut versuchen.');
    return false;
  }
  console.log('✅ Docker läuft');
  return true;
}

async function startDocker() {
  if (OPTIONS.skipDocker) {
    console.log('⏭️  Docker-Start übersprungen (--skip-docker)');
    return true;
  }

  console.log('\n🐳 Starte Docker-Container (mind. Postgres; für Vollstack: docker compose up -d)...');
  const result = runCommand('docker compose up -d postgres');
  
  if (!result.success) {
    console.error('❌ Docker-Container konnten nicht gestartet werden');
    return false;
  }

  console.log('⏳ Warte auf PostgreSQL...');
  let retries = 30;
  while (retries > 0) {
    const check = runCommand('docker exec maintenance-copilot-db pg_isready -U postgres', { silent: true });
    if (check.success) {
      console.log('✅ PostgreSQL ist bereit');
      await sleep(2000); // Zusätzliche Wartezeit für vollständige Initialisierung
      return true;
    }
    await sleep(1000);
    retries--;
  }
  
  console.error('❌ PostgreSQL ist nicht bereit geworden');
  return false;
}

async function runMigrations() {
  console.log('\n📦 Führe Datenbank-Migrationen aus...');
  
  // Prüfe ob DATABASE_URL gesetzt ist
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    console.error('❌ DATABASE_URL ist nicht gesetzt in .env');
    return false;
  }

  try {
    const result = runCommand('node scripts/run-migrate.js', { cwd: root });
    if (result.success) {
      runCommand('node scripts/ensure-langfuse-db.js', { cwd: root });
      return true;
    }
    console.error('❌ Migrationen fehlgeschlagen. Bitte manuell: node scripts/run-migrate.js');
    return false;
  } catch (err) {
    console.error('❌ Fehler bei Migrationen:', err.message);
    console.error('   Bitte manuell: node scripts/run-migrate.js');
    return false;
  }
}

async function syncSchema() {
  if (OPTIONS.skipSchema) {
    console.log('\n⏭️  Schema-Sync übersprungen (--skip-schema)');
    return true;
  }

  console.log('\n📋 Synchronisiere Schema von Supabase...');
  
  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl) {
    console.log('⚠️  Supabase URL nicht gefunden, überspringe Schema-Sync');
    return true;
  }

  try {
    const result = runCommand('node scripts/sync-schema-from-supabase.js');
    return result.success;
  } catch (err) {
    console.error('❌ Schema-Sync fehlgeschlagen:', err.message);
    return false;
  }
}

async function syncData() {
  if (OPTIONS.skipData) {
    console.log('\n⏭️  Daten-Sync übersprungen (--skip-data)');
    return true;
  }

  console.log('\n💾 Synchronisiere Daten von Supabase...');
  
  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl) {
    console.log('⚠️  Supabase URL nicht gefunden, überspringe Daten-Sync');
    return true;
  }

  try {
    const result = runCommand('node scripts/sync-supabase-to-local.js --validate');
    return result.success;
  } catch (err) {
    console.error('❌ Daten-Sync fehlgeschlagen:', err.message);
    return false;
  }
}

async function main() {
  console.log('🚀 Vollständiges Setup für Maintenance Copilot\n');
  console.log('='.repeat(50));

  // 1. Docker prüfen
  if (!OPTIONS.skipDocker) {
    const dockerOk = await checkDocker();
    if (!dockerOk) {
      console.error('\n❌ Setup abgebrochen: Docker muss laufen');
      process.exit(1);
    }
  }

  // 2. Docker starten
  const dockerStarted = await startDocker();
  if (!dockerStarted && !OPTIONS.skipDocker) {
    console.error('\n❌ Setup abgebrochen: Docker-Container konnten nicht gestartet werden');
    process.exit(1);
  }

  // 3. Migrationen ausführen
  const migrationsOk = await runMigrations();
  if (!migrationsOk) {
    console.error('\n⚠️  Migrationen fehlgeschlagen, aber Setup wird fortgesetzt');
  }

  // 4. Schema synchronisieren
  await syncSchema();

  // 5. Daten synchronisieren
  await syncData();

  console.log('\n' + '='.repeat(50));
  console.log('✅ Setup abgeschlossen!\n');
  console.log('Nächste Schritte:');
  console.log('1. Frontend starten: npm run dev (im Root-Verzeichnis)');
  console.log('2. Oder: node scripts/start-dev.js');
  console.log('3. Im Browser öffnen: http://localhost:6715');
  console.log('4. Einstellungen prüfen: http://localhost:6715/settings');
}

main().catch((err) => {
  console.error('\n❌ Fehler beim Setup:', err);
  process.exit(1);
});


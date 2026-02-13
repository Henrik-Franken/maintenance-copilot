#!/usr/bin/env node
/**
 * Minimal-Setup für Produktion / neue Maschine:
 * - Legt .env aus .env.example an, falls .env fehlt
 * - Startet alle Docker-Container (docker compose up -d --build)
 * - Gibt die nächsten Schritte aus (Migrationen im Browser)
 *
 * Aufruf: node scripts/setup-production.js (aus Projektroot)
 * Voraussetzung: Docker und Docker Compose installiert
 */

const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');

const root = path.join(__dirname, '..');
const envPath = path.join(root, '.env');
const envExamplePath = path.join(root, '.env.example');

function run(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, {
      stdio: 'inherit',
      shell: true,
      cwd: opts.cwd || root,
      ...opts,
    });
    p.on('error', reject);
    p.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`Exit ${code}`))));
  });
}

async function main() {
  console.log('=== Maintenance Copilot – Setup für Produktion / neue Maschine ===\n');

  if (!fs.existsSync(envPath)) {
    if (fs.existsSync(envExamplePath)) {
      fs.copyFileSync(envExamplePath, envPath);
      console.log('  .env wurde aus .env.example erstellt.');
      console.log('  Für Produktion: POSTGRES_PASSWORD und ggf. API-Keys in .env anpassen.\n');
    } else {
      console.error('  Fehler: .env.example nicht gefunden.');
      process.exit(1);
    }
  } else {
    console.log('  .env vorhanden.\n');
  }

  console.log('  Starte alle Dienste mit Docker Compose…');
  try {
    const dockerCmd = process.platform === 'win32' ? 'docker.exe' : 'docker';
    await run(dockerCmd, ['compose', 'up', '-d', '--build']);
  } catch (e) {
    try {
      await run('docker-compose', ['up', '-d', '--build']);
    } catch (e2) {
      console.error('\n  Docker konnte nicht gestartet werden. Bitte prüfen:');
      console.error('  - Docker installiert und gestartet?');
      console.error('  - Im Projektroot ausgeführt?');
      process.exit(1);
    }
  }

  console.log('\n=== Nächste Schritte ===');
  console.log('  1. Im Browser öffnen: http://localhost:6715/settings');
  console.log('  2. Unter "Datenbank": auf "Migrationen ausführen" klicken.');
  console.log('  3. Optional: "Demo-Daten einfügen" klicken.');
  console.log('  4. App nutzen: http://localhost:6715\n');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

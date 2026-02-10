/**
 * Kopiert .env aus dem Projektroot nach frontend/.env.local,
 * damit Next.js (npm run dev) die gleichen Variablen wie die Skripte nutzt.
 * Aufruf: node scripts/setup-env.js (aus Projektroot)
 */

const path = require('path');
const fs = require('fs');

const rootEnv = path.join(__dirname, '..', '.env');
const frontendEnv = path.join(__dirname, '..', 'frontend', '.env.local');

if (!fs.existsSync(rootEnv)) {
  console.error('Keine .env im Projektroot gefunden. Bitte zuerst .env.example nach .env kopieren.');
  process.exit(1);
}

fs.copyFileSync(rootEnv, frontendEnv);
console.log('OK: .env nach frontend/.env.local kopiert.');
console.log('Starte danach: cd frontend && npm run dev');

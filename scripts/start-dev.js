/**
 * Startet alles für die lokale Entwicklung: .env übernehmen, Docker (Postgres), Frontend.
 * Aufruf: node scripts/start-dev.js (aus Projektroot)
 * Danach im Browser: http://localhost:6715
 */
const DEFAULT_PORT = 6715;

const path = require('path');
const fs = require('fs');
const { spawn, execSync } = require('child_process');

const root = path.join(__dirname, '..');
const frontendDir = path.join(root, 'frontend');
const nextDevDir = path.join(frontendDir, '.next', 'dev');
const lockFile = path.join(nextDevDir, 'lock');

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

/** Port freigeben: Prozess auf dem Port beenden (Windows + Linux/macOS). */
function freePort(port) {
  const portStr = String(port);
  if (process.platform === 'win32') {
    freePortWindows(port);
    return;
  }
  try {
    execSync(`fuser -k ${portStr}/tcp 2>/dev/null || true`, { encoding: 'utf-8', shell: true });
  } catch (_) {}
  try {
    const out = execSync(`lsof -ti :${portStr} 2>/dev/null || true`, { encoding: 'utf-8', shell: true });
    const pids = out.trim().split(/\s+/).filter(Boolean);
    for (const pid of pids) {
      if (/^\d+$/.test(pid)) {
        try {
          execSync(`kill ${pid} 2>/dev/null || true`, { shell: true });
        } catch (_) {}
      }
    }
  } catch (_) {}
}

/** Unter Windows: Alle Prozesse beenden, die den Frontend-Port belegen. */
function freePortWindows(port) {
  if (process.platform !== 'win32') return;
  const maxAttempts = 5;
  let attempts = 0;
  const portStr = ':' + port;
  while (attempts < maxAttempts) {
    try {
      const out = execSync('netstat -ano', { encoding: 'utf-8', windowsHide: true });
      const pids = new Set();
      for (const line of out.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (trimmed.includes(portStr) && trimmed.includes('LISTENING')) {
          const parts = trimmed.split(/\s+/);
          const pid = parts[parts.length - 1];
          if (/^\d+$/.test(pid)) pids.add(pid);
        }
      }
      if (pids.size === 0) {
        if (attempts > 0) console.log(`  Port ${port} ist jetzt frei.`);
        return;
      }
      for (const pid of pids) {
        try {
          execSync(`taskkill /PID ${pid} /F`, { windowsHide: true, stdio: 'ignore' });
          console.log(`  Prozess auf Port ${port} beendet (PID ${pid}).`);
        } catch (_) {}
      }
      attempts++;
      if (attempts < maxAttempts) execSync('timeout /t 1 /nobreak >nul', { windowsHide: true, stdio: 'ignore' });
    } catch (_) {
      attempts++;
      if (attempts < maxAttempts) execSync('timeout /t 1 /nobreak >nul', { windowsHide: true, stdio: 'ignore' });
    }
  }
  try {
    const finalCheck = execSync('netstat -ano', { encoding: 'utf-8', windowsHide: true });
    const stillOccupied = finalCheck.split(/\r?\n/).some(line => line.includes(portStr) && line.includes('LISTENING'));
    if (stillOccupied) console.warn(`  Warnung: Port ${port} könnte noch belegt sein.`);
    else console.log(`  Port ${port} ist frei.`);
  } catch (_) {}
}

async function main() {
  const envPath = path.join(root, '.env');
  const frontendEnvPath = path.join(frontendDir, '.env.local');

  const envExamplePath = path.join(root, '.env.example');
  if (!fs.existsSync(envPath)) {
    if (fs.existsSync(envExamplePath)) {
      console.log('Keine .env gefunden. Kopiere .env.example nach .env…');
      fs.copyFileSync(envExamplePath, envPath);
    } else {
      console.error('Keine .env gefunden. Bitte .env.example nach .env kopieren.');
      process.exit(1);
    }
  }

  console.log('1/4 .env nach frontend/.env.local übernehmen…');
  fs.copyFileSync(envPath, frontendEnvPath);

  console.log('2/4 Port ' + DEFAULT_PORT + ' freigeben und Next.js Lock aufräumen…');
  freePort(DEFAULT_PORT);
  if (process.platform !== 'win32') {
    await new Promise((r) => setTimeout(r, 500));
  }
  if (fs.existsSync(lockFile)) {
    try {
      fs.unlinkSync(lockFile);
    } catch (_) {}
  }
  if (fs.existsSync(nextDevDir)) {
    try {
      fs.rmSync(nextDevDir, { recursive: true });
    } catch (_) {}
  }

  console.log('3/4 Docker starten (Postgres, Agenten, Simulation-Worker, Team-Movement)…');
  try {
    const dockerCmd = process.platform === 'win32' ? 'docker.exe' : 'docker';
    await run(dockerCmd, ['compose', 'up', '-d', 'postgres', 'agents', 'simulation-worker', 'team-movement']);
  } catch (_) {
    try {
      await run('docker-compose', ['up', '-d', 'postgres', 'agents', 'simulation-worker', 'team-movement']);
    } catch (_2) {
      console.warn('Hinweis: Docker nicht gefunden oder nicht gestartet. Frontend starte trotzdem.');
    }
  }

  console.log('4/4 Warte 2 Sekunden, dann starte Frontend auf Port ' + DEFAULT_PORT + '…');
  await new Promise((r) => setTimeout(r, 2000));

  let portFree = true;
  try {
    if (process.platform === 'win32') {
      const checkOut = execSync('netstat -ano', { encoding: 'utf-8', windowsHide: true });
      portFree = !checkOut.split(/\r?\n/).some(line => line.includes(':' + DEFAULT_PORT) && line.includes('LISTENING'));
    } else {
      const checkOut = execSync('ss -tlnp 2>/dev/null || lsof -i :' + DEFAULT_PORT + ' 2>/dev/null || true', { encoding: 'utf-8', shell: true });
      portFree = !checkOut.includes(String(DEFAULT_PORT));
    }
  } catch (_) {
    portFree = true;
  }

  if (!portFree) {
    console.error('FEHLER: Port ' + DEFAULT_PORT + ' ist noch belegt! Bitte manuell prüfen.');
    process.exit(1);
  }

  console.log('✓ Port ' + DEFAULT_PORT + ' ist frei. Starte Frontend...');
  console.log('Im Browser öffnen: http://localhost:' + DEFAULT_PORT);
  console.log('Zum Beenden: Strg+C\n');

  // Immer über die Next-CLI starten (next dev -p PORT), nicht next-dev.js direkt –
  // next-dev.js ist nur ein Modul und beendet sich sofort.
  await run(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'dev'], { cwd: frontendDir });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

# Startet Umgebung und Frontend. Im Projektroot ausfuehren (Doppelklick oder: powershell -ExecutionPolicy Bypass -File start-dev.ps1)
Set-Location $PSScriptRoot
if (-not (Test-Path .env)) {
  Write-Host "Bitte zuerst .env anlegen: copy .env.example .env"
  Read-Host "Enter druecken"
  exit 1
}
Write-Host "1/4 .env nach frontend\.env.local kopieren..."
Copy-Item -Path .env -Destination frontend\.env.local -Force
Write-Host "2/4 Port 3000 freigeben und Next.js Lock aufraeumen..."
$maxAttempts = 5
$attempts = 0
while ($attempts -lt $maxAttempts) {
  $connections = netstat -ano | Select-String ":3000.*LISTENING"
  if (-not $connections) {
    if ($attempts -gt 0) {
      Write-Host "  Port 3000 ist jetzt frei (nach $attempts Versuch$(if ($attempts -gt 1) {'en'} else {''}))."
    }
    break
  }
  foreach ($conn in $connections) {
    $pid = ($conn -split '\s+')[-1]
    if ($pid -match '^\d+$') {
      try {
        Stop-Process -Id $pid -Force -ErrorAction SilentlyContinue
        Write-Host "  Prozess auf Port 3000 beendet (PID $pid)."
      } catch {}
    }
  }
  $attempts++
  if ($attempts -lt $maxAttempts) {
    Start-Sleep -Seconds 1
  }
}
if ($attempts -eq $maxAttempts) {
  $finalCheck = netstat -ano | Select-String ":3000.*LISTENING"
  if ($finalCheck) {
    Write-Host "  Warnung: Port 3000 könnte noch belegt sein. Versuche trotzdem zu starten..."
  } else {
    Write-Host "  Port 3000 ist frei."
  }
} else {
  Write-Host "  Port 3000 ist frei."
}
Start-Sleep -Seconds 1
if (Test-Path "frontend\.next\dev\lock") { Remove-Item "frontend\.next\dev\lock" -Force }
if (Test-Path "frontend\.next\dev") { Remove-Item "frontend\.next\dev" -Recurse -Force -ErrorAction SilentlyContinue }
Write-Host "3/4 Docker starten (Postgres + n8n)..."
try { & docker compose up -d postgres n8n 2>$null } catch { Write-Host "Hinweis: Docker nicht gestartet. Frontend startet trotzdem." }
Write-Host "4/4 Frontend starten..."
Write-Host ""
Write-Host "Im Browser oeffnen: http://localhost:3000"
Write-Host "Beenden mit Strg+C"
Write-Host ""
Set-Location frontend
& npm run dev -- --port 3000

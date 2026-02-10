# Portable PostgreSQL einrichten (ohne Admin-Rechte)
# Aufruf: PowerShell -ExecutionPolicy Bypass -File scripts/setup-postgres-portable.ps1
# Aus Projektroot: .\scripts\setup-postgres-portable.ps1

$ErrorActionPreference = "Stop"
$ProjectRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$PortableDir = Join-Path $ProjectRoot "postgres-portable"
$ZipPath = Join-Path $env:TEMP "postgresql-portable.zip"

# SourceForge: PostgreSQL Portable 16.1 (direkter Download)
$DownloadUrl = "https://downloads.sourceforge.net/project/pgsqlportable/16.1/postgresql-16.1-1-windows-x64-full.zip"

Write-Host "Portable PostgreSQL wird eingerichtet unter: $PortableDir" -ForegroundColor Cyan
Write-Host ""

if (Test-Path $PortableDir) {
    Write-Host "Ordner postgres-portable existiert bereits." -ForegroundColor Yellow
    $cont = Read-Host "Trotzdem neu herunterladen und entpacken? (j/n)"
    if ($cont -ne "j" -and $cont -ne "J") {
        Write-Host "Abgebrochen. Starten mit: .\scripts\start-postgres-portable.ps1"
        exit 0
    }
    Remove-Item -Recurse -Force $PortableDir -ErrorAction SilentlyContinue
}

New-Item -ItemType Directory -Path $PortableDir -Force | Out-Null

# Download
Write-Host "Download starten (ca. 100 MB)..." -ForegroundColor Cyan
try {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Invoke-WebRequest -Uri $DownloadUrl -OutFile $ZipPath -UseBasicParsing
} catch {
    Write-Host "Fehler beim Download: $_" -ForegroundColor Red
    Write-Host "Bitte manuell herunterladen:" -ForegroundColor Yellow
    Write-Host "  $DownloadUrl"
    Write-Host "Nach Download die ZIP nach $PortableDir entpacken (z.B. mit Rechtsklick -> Alle extrahieren)."
    exit 1
}

# Entpacken
Write-Host "Entpacken..." -ForegroundColor Cyan
Expand-Archive -Path $ZipPath -DestinationPath $PortableDir -Force
Remove-Item $ZipPath -Force -ErrorAction SilentlyContinue

# Struktur ermitteln (SourceForge: oft PostgreSQLPortable\App\PostgreSQL oder ähnlich)
$binInitdb = Get-ChildItem -Path $PortableDir -Recurse -Filter "initdb.exe" -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $binInitdb) {
    Write-Host "initdb.exe nicht gefunden. Pruefe Ordnerstruktur unter $PortableDir" -ForegroundColor Red
    Get-ChildItem $PortableDir -Recurse -Depth 3 | Select-Object FullName
    exit 1
}
$PgsqlBin = $binInitdb.DirectoryName
$PgsqlRoot = Split-Path -Parent (Split-Path -Parent $PgsqlBin)
if (-not (Test-Path (Join-Path $PgsqlRoot "bin"))) {
    $PgsqlRoot = Split-Path -Parent $PgsqlBin
}
$PgsqlBin = Join-Path $PgsqlRoot "bin"
$DataDir = Join-Path $PortableDir "data"

# Data-Verzeichnis anlegen und initialisieren (falls noch nicht vorhanden)
if (-not (Test-Path (Join-Path $DataDir "PG_VERSION"))) {
    Write-Host "Datenbank initialisieren (initdb)..." -ForegroundColor Cyan
    New-Item -ItemType Directory -Path $DataDir -Force | Out-Null
    & (Join-Path $PgsqlBin "initdb.exe") -U postgres -A trust -E UTF8 -D $DataDir
    if ($LASTEXITCODE -ne 0) {
        Write-Host "initdb fehlgeschlagen." -ForegroundColor Red
        exit 1
    }
} else {
    Write-Host "Datenverzeichnis existiert bereits." -ForegroundColor Green
}

# Start-Skript anlegen
$startScript = @"
# Portable PostgreSQL starten (aus Projektroot)
`$ProjectRoot = Split-Path -Parent (Split-Path -Parent `$PSScriptRoot)
`$PortableDir = Join-Path `$ProjectRoot "postgres-portable"
`$binDir = Get-ChildItem -Path `$PortableDir -Recurse -Filter "pg_ctl.exe" -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not `$binDir) { Write-Host "pg_ctl.exe nicht gefunden."; exit 1 }
`$PgsqlBin = `$binDir.DirectoryName
`$DataDir = Join-Path `$PortableDir "data"
`$env:PATH = "`$PgsqlBin;`$env:PATH"
& "`$PgsqlBin\pg_ctl.exe" -D "`$DataDir" -l "`$PortableDir\log.txt" start
Write-Host "PostgreSQL gestartet. Log: `$PortableDir\log.txt"
"@
$startScriptPath = Join-Path $ProjectRoot "scripts\start-postgres-portable.ps1"
Set-Content -Path $startScriptPath -Value $startScript -Encoding UTF8

# Stop-Skript anlegen
$stopScript = @"
# Portable PostgreSQL stoppen (aus Projektroot)
`$ProjectRoot = Split-Path -Parent (Split-Path -Parent `$PSScriptRoot)
`$PortableDir = Join-Path `$ProjectRoot "postgres-portable"
`$binDir = Get-ChildItem -Path `$PortableDir -Recurse -Filter "pg_ctl.exe" -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not `$binDir) { Write-Host "pg_ctl.exe nicht gefunden."; exit 1 }
`$PgsqlBin = `$binDir.DirectoryName
`$DataDir = Join-Path `$PortableDir "data"
`$env:PATH = "`$PgsqlBin;`$env:PATH"
& "`$PgsqlBin\pg_ctl.exe" -D "`$DataDir" stop -m fast
Write-Host "PostgreSQL gestoppt."
"@
$stopScriptPath = Join-Path $ProjectRoot "scripts\stop-postgres-portable.ps1"
Set-Content -Path $stopScriptPath -Value $stopScript -Encoding UTF8

Write-Host ""
Write-Host "Einrichtung abgeschlossen." -ForegroundColor Green
Write-Host ""
Write-Host "Naechste Schritte:" -ForegroundColor Cyan
Write-Host "  1. PostgreSQL starten:  .\scripts\start-postgres-portable.ps1"
Write-Host "  2. Datenbank anlegen:   .\scripts\create-db-portable.ps1  (oder manuell mit psql)"
Write-Host "  3. In .env:  DATABASE_URL=postgresql://postgres@localhost:5432/maintenance_copilot"
Write-Host "  4. Unter http://localhost:3000/settings -> Migrationen ausfuehren"
Write-Host "  5. Sync:  node scripts/sync-supabase-to-local.js"
Write-Host ""

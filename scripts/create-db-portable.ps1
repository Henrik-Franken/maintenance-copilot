# Datenbank maintenance_copilot in portable PostgreSQL anlegen (aus Projektroot)
$ProjectRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$PortableDir = Join-Path $ProjectRoot "postgres-portable"
$psqlExe = Get-ChildItem -Path $PortableDir -Recurse -Filter "psql.exe" -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $psqlExe) {
    Write-Host "psql.exe nicht gefunden. Zuerst setup-postgres-portable.ps1 ausfuehren." -ForegroundColor Red
    exit 1
}
$PgsqlBin = $psqlExe.DirectoryName
$env:PATH = "$PgsqlBin;$env:PATH"
$exists = & "$PgsqlBin\psql.exe" -U postgres -h localhost -p 5432 -t -A -c "SELECT 1 FROM pg_database WHERE datname = 'maintenance_copilot'" 2>$null
if ($exists -match "1") {
    Write-Host "Datenbank maintenance_copilot existiert bereits." -ForegroundColor Green
    exit 0
}
& "$PgsqlBin\psql.exe" -U postgres -h localhost -p 5432 -c "CREATE DATABASE maintenance_copilot;"
if ($LASTEXITCODE -eq 0) {
    Write-Host "Datenbank maintenance_copilot angelegt." -ForegroundColor Green
} else {
    Write-Host "Fehler (PostgreSQL laeuft? Start: .\scripts\start-postgres-portable.ps1)" -ForegroundColor Yellow
    exit 1
}

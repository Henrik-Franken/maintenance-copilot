# Portable PostgreSQL starten (aus Projektroot)
$ProjectRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$PortableDir = Join-Path $ProjectRoot "postgres-portable"
if (-not (Test-Path $PortableDir)) {
    Write-Host "postgres-portable nicht gefunden. Zuerst ausfuehren: .\scripts\setup-postgres-portable.ps1" -ForegroundColor Red
    exit 1
}
$binDir = Get-ChildItem -Path $PortableDir -Recurse -Filter "pg_ctl.exe" -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $binDir) {
    Write-Host "pg_ctl.exe nicht gefunden. Setup erneut ausfuehren: .\scripts\setup-postgres-portable.ps1" -ForegroundColor Red
    exit 1
}
$PgsqlBin = $binDir.DirectoryName
$DataDir = Join-Path $PortableDir "data"
$env:PATH = "$PgsqlBin;$env:PATH"
& "$PgsqlBin\pg_ctl.exe" -D "$DataDir" -l "$PortableDir\log.txt" start
Write-Host "PostgreSQL gestartet. Log: $PortableDir\log.txt"

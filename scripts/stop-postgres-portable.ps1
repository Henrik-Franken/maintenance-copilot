# Portable PostgreSQL stoppen (aus Projektroot)
$ProjectRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$PortableDir = Join-Path $ProjectRoot "postgres-portable"
$binDir = Get-ChildItem -Path $PortableDir -Recurse -Filter "pg_ctl.exe" -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $binDir) {
    Write-Host "pg_ctl.exe nicht gefunden." -ForegroundColor Yellow
    exit 0
}
$PgsqlBin = $binDir.DirectoryName
$DataDir = Join-Path $PortableDir "data"
$env:PATH = "$PgsqlBin;$env:PATH"
& "$PgsqlBin\pg_ctl.exe" -D "$DataDir" stop -m fast
Write-Host "PostgreSQL gestoppt."

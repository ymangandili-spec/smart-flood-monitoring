$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

Write-Host "Installing Node.js packages..."
& "C:\Program Files\nodejs\npm.cmd" install

Write-Host "Importing MySQL schema..."
mysql -u root -p < "$root\sql\001_schema.sql"
mysql -u root -p flood_monitoring < "$root\sql\002_seed.sql"

Write-Host "Starting Smart Flood Monitoring API..."
& "C:\Program Files\nodejs\npm.cmd" run dev

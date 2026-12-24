$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$stage = Join-Path $root (".tmp/pack-" + [Guid]::NewGuid().ToString("N"))
foreach ($folder in "dist","src","node_modules") {
    New-Item -Path (Join-Path $stage $folder) -ItemType Directory -Force | Out-Null
}
foreach ($file in "package.json","server.js","src/host.js","src/maps.js","src/sim.js","dist/Turno-Cero.html") {
    Copy-Item -LiteralPath (Join-Path $root $file) -Destination (Join-Path $stage $file)
}
Copy-Item -LiteralPath (Join-Path $root "node_modules/ws") -Destination (Join-Path $stage "node_modules/ws") -Recurse
Copy-Item -LiteralPath (Join-Path $PSScriptRoot "Iniciar-LAN.cmd") -Destination $stage
Copy-Item -LiteralPath (Join-Path $PSScriptRoot "LEEME.txt") -Destination $stage
Compress-Archive -Path (Join-Path $stage '*') -DestinationPath (Join-Path $root "dist/Turno-Cero-LAN.zip") -Force
Get-Item -LiteralPath (Join-Path $root "dist/Turno-Cero-LAN.zip") | Select-Object Name,Length

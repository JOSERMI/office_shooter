$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$stage = Join-Path $root (".tmp/pack-" + [Guid]::NewGuid().ToString("N"))
foreach ($folder in "dist","src","node_modules") {
    New-Item -Path (Join-Path $stage $folder) -ItemType Directory -Force | Out-Null
}
$runtime = @(
    "package.json", "server.js", "dist/Turno-Cero.html",
    "src/host.js", "src/maps.js", "src/sim.js", "src/room.js",
    "src/protocol.js", "src/names.js", "src/interpolation.js",
    "src/transport.js", "src/view.js"
)
foreach ($file in $runtime) {
    Copy-Item -LiteralPath (Join-Path $root $file) -Destination (Join-Path $stage $file)
}
Copy-Item -LiteralPath (Join-Path $root "node_modules/ws") -Destination (Join-Path $stage "node_modules/ws") -Recurse
Copy-Item -LiteralPath (Join-Path $PSScriptRoot "Iniciar-LAN.cmd") -Destination $stage
Copy-Item -LiteralPath (Join-Path $PSScriptRoot "LEEME.txt") -Destination $stage
Compress-Archive -Path (Join-Path $stage '*') -DestinationPath (Join-Path $root "dist/Turno-Cero-LAN.zip") -Force
$check = Join-Path $root (".tmp/check-" + [Guid]::NewGuid().ToString("N"))
Expand-Archive -LiteralPath (Join-Path $root "dist/Turno-Cero-LAN.zip") -DestinationPath $check
node (Join-Path $root "test/package.js") $check
if ($LASTEXITCODE -ne 0) { throw "Falló el arranque del ZIP extraído" }
Get-Item -LiteralPath (Join-Path $root "dist/Turno-Cero-LAN.zip") | Select-Object Name,Length

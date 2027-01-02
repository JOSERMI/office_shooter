param([switch]$Preview)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$stage = Join-Path $root (".tmp/pack-" + [Guid]::NewGuid().ToString("N"))
foreach ($folder in "dist","src","node_modules","assets","scripts") {
    New-Item -Path (Join-Path $stage $folder) -ItemType Directory -Force | Out-Null
}
$manifest = Get-Content -Raw -LiteralPath (Join-Path $root 'dist/manifest.json') | ConvertFrom-Json
$files=@('manifest.json') + $manifest.pages + $manifest.shared + @($manifest.audio,$manifest.notices,$manifest.offline,$manifest.localFaces,$manifest.worker,$manifest.cineLocal) + $manifest.rigs + $manifest.cine + $manifest.posters + @($manifest.movie)
foreach ($name in $files) {
    if ($name -notmatch '^[\w-]+\.(html|js|css|txt|json|glb|webp|png|mp4)$') { throw "Nombre de archivo no válido" }
    Copy-Item -LiteralPath (Join-Path $root "dist/$name") -Destination (Join-Path $stage "dist/$name")
}
# No se distribuye la biblioteca privada. El servidor busca los MP3 del anfitrión al iniciar.
Set-Content -LiteralPath (Join-Path $stage 'dist/musica.js') -Value 'window.TicketsMenuTrack="";window.TicketsTracks=[];' -Encoding ASCII
$runtime = @(
    "package.json", "server.js",
    "src/report.js", "src/recordings.js", "src/callouts.js",
    "scripts/voice-history.js", "scripts/alias-cache.js", "scripts/sound-client.js", "scripts/sound-clips.js", "scripts/voice-studio.js",
    "src/wire.js", "src/voice-relay.js", "src/voice-signal.js", "src/results.js", "src/ranking.js", "src/host.js", "src/music-library.js", "src/maps.js", "src/sim.js", "src/pickups.js", "src/deathmatch.js", "src/life.js", "src/room.js",
    "src/protocol.js", "src/names.js", "src/interpolation.js",
    "src/sector7g.js", "src/floor-weapons.js",
    "src/transport.js", "src/view.js", "src/bots.js", "src/arsenal.js",
    "src/utility.js", "src/beacon.js", "src/skin.js", "src/radio.js", "assets/CREDITOS.md"
)
foreach ($file in $runtime) {
    Copy-Item -LiteralPath (Join-Path $root $file) -Destination (Join-Path $stage $file)
}
Copy-Item -LiteralPath (Join-Path $root "node_modules/ws") -Destination (Join-Path $stage "node_modules/ws") -Recurse
Copy-Item -LiteralPath (Join-Path $PSScriptRoot "Iniciar-LAN.cmd") -Destination $stage
Copy-Item -LiteralPath (Join-Path $PSScriptRoot "LEEME.txt") -Destination $stage
foreach ($item in "models","pbr") {
    Copy-Item -LiteralPath (Join-Path $root "assets/$item") -Destination (Join-Path $stage "assets/$item") -Recurse
}
foreach ($item in "diagnose.js","host.example.json","Prueba-LAN.html") {
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot $item) -Destination $stage
}
$hashes=[ordered]@{}
foreach($file in Get-ChildItem -LiteralPath $stage -File -Recurse){
    $relative=$file.FullName.Substring($stage.Length+1).Replace('\','/')
    $hashes[$relative]=(Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
}
$hashes | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $stage 'hashes.json') -Encoding UTF8
$archive = if ($Preview) { Join-Path $root "dist/Cero-Tickets-LAN-preview.zip" } else { Join-Path $root "dist/Cero-Tickets-LAN.zip" }
Compress-Archive -Path (Join-Path $stage '*') -DestinationPath $archive -Force
$check = Join-Path $root (".tmp/check-" + [Guid]::NewGuid().ToString("N"))
Expand-Archive -LiteralPath $archive -DestinationPath $check
$version=(Get-Content -LiteralPath (Join-Path $stage 'package.json') -Raw | ConvertFrom-Json).version
Copy-Item -LiteralPath (Join-Path $check 'host.example.json') -Destination (Join-Path $check 'host.json')
foreach ($boot in 1,2) {
    node (Join-Path $root "test/package.js") $check
    if ($LASTEXITCODE -ne 0) { throw "Falló el arranque del ZIP extraído" }
}
if (!$Preview) {
    Copy-Item -LiteralPath $archive -Destination (Join-Path $root "dist/Cero-Tickets-LAN-$version.zip") -Force
}
# Si algo falla antes, las dos carpetas quedan para revisarlas. El ZIP ya está listo: no poder borrarlas solo avisa.
Remove-Item -LiteralPath $stage,$check -Recurse -Force -ErrorAction Continue
Get-Item -LiteralPath $archive | Select-Object Name,Length

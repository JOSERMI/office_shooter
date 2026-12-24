$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force assets/pbr | Out-Null
foreach ($texture in Get-ChildItem -LiteralPath assets/original -Filter '*.jpg') {
    if ($texture.BaseName -eq 'industrial_sunset') { continue }
    $target=Join-Path 'assets/pbr' ($texture.BaseName+'.webp')
    ffmpeg -v error -y -i $texture.FullName -vf scale=512:512 -quality 80 $target
    if ($LASTEXITCODE) {throw "No se pudo convertir $target"}
}

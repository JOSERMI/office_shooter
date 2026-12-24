param([string]$Foley,[string]$Breath)
$ErrorActionPreference='Stop'
New-Item -ItemType Directory -Force assets/audio | Out-Null
$clips=@(
 @('step0',0.21,0.33,9),@('step1',1.20,0.35,9),@('step2',0.23,0.27,11),
 @('metal0',2.04,0.31,-4),@('metal1',3.03,0.33,-4),@('metal2',4.04,0.33,-4),
 @('reload',15.82,0.46,-6),@('case',6.06,0.44,3),@('cloth',10.16,0.99,14),
 @('impact',8.05,0.34,-5),@('radio',12.0,0.4,1),@('wind',16.6,3.15,21),
 @('effort',0,0.57,-5),@('breath',0.63,2.75,-4)
)
$index=@()
foreach($clip in $clips){
  $name,$start,$seconds,$gain=$clip
  $source=if($name -in 'breath','effort'){$Breath}else{$Foley}
  $file="assets/audio/$name.mp3"
  $rate=if($name -eq 'step2'){20500}else{22050}
  ffmpeg -v error -y -ss $start -t $seconds -i $source -af "aresample=22050,asetrate=$rate,volume=${gain}dB,alimiter=limit=0.75:level=0" -ar 22050 -ac 1 -b:a 48k $file
  if($LASTEXITCODE){throw "Error de corte en $file"}
  $length=ffprobe -v error -show_entries format=duration -of csv=p=0 $file
  $index+=@{cue=$name;origin='Sound';start=$start;duration=[double]$length;bytes=(Get-Item $file).Length}
}
$index | ConvertTo-Json | Set-Content reports/audio.json -Encoding utf8NoBOM

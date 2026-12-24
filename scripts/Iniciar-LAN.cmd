@echo off
setlocal
pushd "%~dp0"
echo Turno Cero - Solo para una LAN privada autorizada.
echo Comparte la URL de tu tarjeta de red con los jugadores.
echo Para detener el servidor, pulsa Ctrl+C o cierra esta ventana.
if defined TC_CERT (
  node server.js --lan
) else (
  echo Modo laboratorio HTTP sin cifrar. Pulsa Ctrl+C para cancelar.
  pause
  node server.js --lan --lab
)
popd
pause

@echo off
setlocal
pushd "%~dp0"
echo Turno Cero - Solo para una LAN privada autorizada.
echo Comparte la URL de tu tarjeta de red con los jugadores.
echo Para detener el servidor, pulsa Ctrl+C o cierra esta ventana.
node server.js --lan
popd
pause

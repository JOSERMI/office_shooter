@echo off
setlocal
pushd "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Se necesita Node.js 22 o posterior en el anfitrion.
  goto fin
)
node -e "process.exit(Number(process.versions.node.split('.')[0])>=22?0:1)"
if errorlevel 1 (
  echo Instala Node.js 22 o posterior.
  goto fin
)
node diagnose.js --check
if errorlevel 1 goto fin
echo Solo para una red privada autorizada. Ctrl+C para detener.
echo Elige 1 para HTTPS con certificado o 2 para HTTP sin cifrado en laboratorio aislado.
choice /C 12 /M "Selecciona el modo"
if errorlevel 2 (
  node diagnose.js --lan --lab
) else (
  node diagnose.js --lan
)
:fin
popd
pause

@echo off
chcp 65001 >nul
title PDF Pro
cd /d "%~dp0"

echo.
echo   ========================================
echo    PDF Pro - iniciando
echo   ========================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo   [!] No encuentro Node.js en este equipo.
  echo.
  echo   PDF Pro necesita Node.js para compilarse. Es gratuito:
  echo.
  echo       https://nodejs.org    ^(descarga la version LTS^)
  echo.
  echo   Instalalo, CIERRA esta ventana y vuelve a ejecutar
  echo   este archivo. No hay que configurar nada mas.
  echo.
  pause
  exit /b 1
)

for /f "tokens=*" %%v in ('node -v') do echo   Node.js %%v detectado.

if not exist "node_modules\" (
  echo.
  echo   Primera vez: descargando dependencias.
  echo   Esto tarda 1-3 minutos y solo ocurre una vez.
  echo.
  call npm install
  if errorlevel 1 (
    echo.
    echo   [!] Fallo la instalacion. Revisa tu conexion a internet.
    pause
    exit /b 1
  )
)

echo.
echo   Abriendo PDF Pro en tu navegador...
echo   Deja ESTA VENTANA ABIERTA mientras uses la aplicacion.
echo   Para cerrar el programa: pulsa Ctrl+C aqui.
echo.
call npm run dev -- --open
pause

#!/bin/bash
# Equivalente de INICIAR.bat para macOS y Linux
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "No encuentro Node.js. Instálalo desde https://nodejs.org (versión LTS) y vuelve a ejecutar este archivo."
  read -r -p "Pulsa Enter para salir."
  exit 1
fi
echo "Node.js $(node -v) detectado."
[ -d node_modules ] || { echo "Primera vez: descargando dependencias (1-3 minutos)…"; npm install || exit 1; }
echo "Abriendo PDF Pro… deja esta ventana abierta mientras uses la aplicación."
npm run dev -- --open

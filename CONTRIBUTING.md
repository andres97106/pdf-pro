# Cómo contribuir

Gracias por ayudar a mejorar PDF Pro.

## Antes de empezar

- Para errores, abre un issue con los pasos para reproducirlo.
- Para funciones nuevas, abre un issue antes de programar y acordemos el alcance.
- **No adjuntes documentos reales o confidenciales.** Usa un PDF de ejemplo.

## Reglas del proyecto

1. Todo el procesamiento ocurre en el navegador. No se aceptan telemetría ni servicios que reciban documentos.
2. No hay botones decorativos: cada control debe funcionar.
3. Si una función tiene límites, la interfaz y el README lo dicen.
4. Las librerías nuevas deben permitir redistribución y quedar anotadas en `THIRD_PARTY.md`.

## Textos e idiomas

Los textos se escriben en español dentro de `tr("…")` y su traducción va en `src/i18n/en.ts`. Si falta una, `npm run typecheck` falla.

## Enviar un cambio

1. Crea una rama desde `main`.
2. Haz el cambio y ejecuta `npm test`.
3. Prueba a mano la función modificada en Chrome o Edge.
4. Abre un pull request que explique qué cambia y cómo lo probaste.

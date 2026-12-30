# Registro de cambios

## 2.1.0 — 2026-12-29

- Interfaz en inglés en la versión modular, según el idioma del navegador y con botón para cambiarlo.
- La limpieza que elimina de verdad el contenido borrado ahora es un paquete aparte, `pdf-lib-scrub`, que otros proyectos pueden usar.
- La barra superior ya no se corta en ventanas medianas.
- Demo en línea con GitHub Pages.
- README en inglés; el español pasa a `README.es.md`.

## 2.0.1 — 2026-12-29

### Seguridad

- **Redactar y eliminar páginas ya borran el contenido del archivo.** Antes, el texto
  dejaba de verse y de poder copiarse, pero seguía guardado en objetos internos sin
  usar y se podía recuperar. Afectaba a las dos versiones. Vuelve a redactar desde el
  original los documentos que hayas compartido.
- Dependencias de desarrollo actualizadas por vulnerabilidades conocidas.

### Corregido

- La versión modular se abría en blanco por un ciclo de renderizado.
- Deshacer durante una operación en curso podía revertir la acción equivocada.

### Agregado

- Pruebas en navegador real para las dos versiones.

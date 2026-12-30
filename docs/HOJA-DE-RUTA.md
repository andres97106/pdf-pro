# Plan de mejoras

Ordenado por valor sobre esfuerzo.

---

## Tanda 1 — alto valor, esfuerzo bajo

### 1. Fuentes incrustadas (`fontkit`)  ← siguiente

- [ ] Añadir `@pdf-lib/fontkit` y llamar a `registerFontkit(fontkit)`.
- [ ] Incrustar con `embedFont(bytes, { subset: true })` — el subsetting es lo que
      evita que un `.ttf` de 400 KB se pegue entero al PDF: solo van los glifos usados.
- [ ] **Camino A — cargar `.ttf`/`.otf` desde el disco** con un selector de
      archivos. Cero peso añadido al HTML, funciona sin internet, respeta la regla
      de procesamiento local. Empezar por aquí.
- [ ] **Camino B — descarga bajo demanda desde CDN** (Google Fonts o jsDelivr),
      reusando el mismo diálogo de consentimiento que ya existe para Tesseract y
      qpdf. Da un catálogo curado sin inflar el archivo.
- [ ] **Camino C — fuentes del sistema** vía `queryLocalFonts()` (Chrome/Edge
      103+). Encaja con la plataforma objetivo, pero pide permiso explícito y
      **hay que verificar si funciona abriendo el HTML desde `file://`** — puede
      que solo sirva en la versión alojada. No darlo por hecho.
- [ ] Registrar la tipografía también en el navegador con `FontFace` y medir con
      `font.widthOfTextAtSize()`, o la previsualización no coincidirá con el PDF.
- [ ] Guardar las fuentes cargadas en IndexedDB para no volver a pedirlas.

Dos cosas que suelen morder:

- **Negrita y cursiva sintéticas no sirven** — hace falta el archivo real de cada
  variante. Simular con doble trazo o inclinación queda feo e imprime peor.
- Al editar texto existente, detectar familia y tamaño originales y ofrecer la
  más parecida entre las disponibles, avisando de la sustitución.

### 2. Formularios (AcroForm)

- [ ] Rellenar campos existentes: texto, casillas, botones de opción, listas.
- [ ] Crear campos nuevos.
- [ ] **Aplanar** el formulario para dejarlo fijo.

pdf-lib lo soporta de forma nativa y completa. Es la función grande que falta y
de las más usadas en oficina.

### 3. Numeración, encabezados y pies

- [ ] Numeración de páginas con formato configurable.
- [ ] Encabezado y pie con plantillas guardadas (número, fecha, radicado).
- [ ] Numeración tipo Bates para expedientes.

### 4. Marcas de agua y sellos reutilizables

- [ ] Texto o imagen, con opacidad, rotación y posición.
- [ ] Guardar preajustes.

### 5. Propiedades del documento

- [ ] Editor de título, autor, asunto y palabras clave. Trivial con pdf-lib, y
      hace que los archivos sean buscables en el gestor documental.

### 6. Recuperación de sesión

- [ ] Guardar el documento en trabajo en IndexedDB u OPFS. Hoy, si se cierra la
      pestaña por accidente, se pierde todo.

---

## Tanda 2 — alto valor, esfuerzo medio

### 7. Procesamiento por lotes

- [ ] Aplicar la misma operación a varios PDF: sello, numeración, división,
      conversión, cifrado.

Convierte la app de editor en herramienta de trabajo.

### 8. Marcadores y enlaces

- [ ] Índice navegable. pdf-lib no tiene API de alto nivel: hay que escribir el
      diccionario de *outline* a mano, pero es mecánico.

### 9. Comparación de documentos

- [ ] Diff por palabras sobre el texto extraído, resaltado sobre ambas páginas.
      Comparar píxeles da mucho más ruido.

### 10. PWA instalable

- [ ] Manifiesto con `file_handlers` para registrar la app como manejador de
      `.pdf` en Windows. Recupera el doble clic que se perdió al migrar a Vite,
      esta vez de verdad, y con actualizaciones automáticas.

### 11. Rendimiento

- [ ] Miniaturas virtualizadas.
- [ ] Caché de renderizado.
- [ ] Trabajo pesado en un Web Worker. Un documento de 500 páginas hoy
      probablemente congela la interfaz.

---

## Tanda 3 — alto valor, esfuerzo alto o con límite real

### 12. Firma digital certificada (PAdES)

- [ ] Firmar con certificado `.p12` cargado por el usuario.

Se puede firmar en el navegador con WebCrypto, pero hay que manejar el
certificado, la estructura `ByteRange` y el sellado de tiempo. **Una firma que no
valide en Acrobat es peor que no tenerla**, así que el alcance debe declararse:
sin sellado de tiempo cualificado.

### 13. PDF/A y PDF etiquetado

- [ ] Estructura de accesibilidad y conformidad de archivo.

Exigido por normativa de archivo público en varios casos. Es trabajo serio de
estructura, no un botón.

---

## Calidad — no son funciones, pero evitan retrocesos

- [ ] Pruebas automáticas de las conversiones contra lectores independientes
      (como ya se venía haciendo a mano), pero ejecutables de una sola vez.
- [ ] Avisos previos por tamaño: decir "este archivo tiene 380 MB, la operación
      puede tardar" *antes*, no después.
- [ ] Mapa de atajos de teclado visible dentro de la app.

# PDF Pro

[English](README.md) · **Español**

Editor y gestor de PDF que funciona **por completo dentro del navegador**. Los
documentos no se suben a ningún servidor: se abren, se editan y se descargan en
la misma pestaña.

**[Probar la demo](https://andres97106.github.io/pdf-pro/)** – sin instalar nada ni crear una cuenta. Disponible en español e inglés.

![Redacción de datos personales en PDF Pro](docs/img/demo.gif)

**Qué hace:** organizar, combinar y dividir páginas · anotar · agregar y editar
texto e imágenes · buscar y reemplazar · OCR en 6 idiomas · firma visual ·
redacción permanente · cifrado AES-256 · convertir entre PDF e imágenes · comprimir
escaneos.

## Dos versiones

| | Dónde está | Cómo se abre | Conexión |
|---|---|---|---|
| **Modular** (React + TypeScript) | `src/` | con Node.js, ver abajo | solo para descargar el OCR |
| **Archivo único** | `archivo-unico/pdf-pro.html` | doble clic en Chrome o Edge | descarga pdf.js y pdf-lib de cdnjs al abrir; OCR y cifrado, de jsDelivr |

En las dos, lo que se descarga es el programa: tu documento no sale del equipo.
El archivo único también exporta a Word, Excel, CSV, HTML, Markdown y texto.

## Usar la versión modular

**No abras `index.html` haciendo doble clic: no funcionará.** Esto es código
fuente, no una aplicación compilada. Ese archivo sólo contiene una línea que
apunta a TypeScript con JSX, y ningún navegador sabe ejecutar eso sin el paso de
compilación.

Para usarla:

1. Instala **Node.js LTS** desde <https://nodejs.org> (gratuito, siguiente-siguiente).
2. Doble clic en **`INICIAR.bat`** (Windows) o **`INICIAR.command`** (macOS/Linux).

La primera vez tarda uno o dos minutos descargando dependencias; después abre
solo. Deja esa ventana negra abierta mientras uses la aplicación.

Si prefieres hacerlo a mano:

```bash
npm install
npm run dev
```

### Publicarla en un servidor

Si necesitas repartirlo a gente sin Node.js, compílalo con `npm run build` y
publica la carpeta `dist/` en cualquier alojamiento estático o en una carpeta
compartida servida por IIS o Apache. Desde un servidor sí funciona sin instalar
nada en el equipo de destino.

## Comandos

```bash
npm install
npm run dev      # servidor de desarrollo
npm run build    # compila a dist/
npm run preview  # sirve dist/ para probar la versión compilada
npm run typecheck

npx playwright install chromium   # solo la primera vez
npm test
```

`npm test` usa la aplicación en un navegador real: abre un PDF, lo modifica,
redacta, cifra y revisa los archivos descargados. También falla si la versión
modular intenta conectarse a internet durante la prueba, que no incluye el OCR.

Probado con Node 22. Pensado para Chrome y Edge en Windows.

## Arquitectura

```
src/
  types.ts              modelo de datos y convención de coordenadas
  store/
    useStore.ts         estado central (Zustand): una sola fuente de verdad
    history.ts          deshacer y rehacer por instantáneas
  services/             lógica pura, sin React
    pdfService          abrir, recargar, mutar y miniaturas
    pageService         eliminar, insertar, mover, duplicar, rotar, extraer
    objectService       objetos superpuestos (texto, imágenes, anotaciones)
    exportService       aplanado y descarga
    textService         lectura de la capa de texto con pdf.js
    findService         buscar y reemplazar
    editTextService     conversión de un renglón en bloque editable
    redactService       redacción permanente por rasterizado
    ocrService          Tesseract bajo demanda + capa de texto invisible
    cryptoService       cifrado AES-256 con qpdf-wasm
    signService         firma dibujada, escrita o cargada
    docTools            combinar y dividir
    convertService      PDF ↔ imágenes y compresión
  components/           React: sólo presentación e interacción
  ui/                   avisos y diálogos con API imperativa
  hooks/                teclado y conversión de coordenadas
  i18n/                 textos en inglés y cambio de idioma
  utils/                utilidades de PDF, archivos y muestreo de color
```

**Convención de coordenadas:** todos los objetos se guardan en espacio de usuario
del PDF (puntos, origen abajo-izquierda) con `y` en el borde superior de la caja.
La conversión a pantalla la hace el viewport de pdf.js, que ya incorpora zoom y
rotación. Por eso ni el zoom ni las páginas giradas descolocan nada.

## Lo que conviene saber antes de usarlo

**Editar texto y reemplazar no borran.** Un PDF no guarda párrafos editables. La
aplicación detecta el renglón, lo tapa con un rectángulo del color del fondo y
coloca encima un bloque nuevo. El texto original **sigue dentro del archivo** y
se puede recuperar copiando y pegando. Está comprobado con un extractor externo.
La aplicación lo advierte antes de dejarte usar la función.

**Redactar sí elimina.** Es el único método fiable con estas librerías: la página
se convierte en imagen y el negro se quema sobre los píxeles. A cambio, esa
página pierde el texto seleccionable y el archivo crece. También se quitan los
formularios, la estructura de accesibilidad y los metadatos XMP de todo el documento,
porque pueden repetir el texto. **Revisa aparte el título, los marcadores y los
archivos adjuntos**: la redacción no los toca.

**El OCR descarga el motor.** Tesseract (~5 MB) y cada modelo de idioma (~10 MB)
se bajan de un CDN la primera vez. Tu documento no viaja: lo que viaja es el
programa. Sin conexión, el resto de la aplicación funciona igual.

**La firma es visual, no certificada.** No lleva certificado ni sello de tiempo y
no detecta modificaciones posteriores.

**Los permisos del cifrado son una convención.** El cifrado AES-256 sí impide
abrir el archivo sin contraseña. Los permisos de impresión, copia y modificación
los respetan los lectores por acuerdo, no por criptografía.

**Comprimir sólo sirve en escaneos.** El único método que reduce de verdad es
rasterizar las páginas y bajar la resolución de las imágenes. En un PDF de texto
eso engorda el archivo y elimina la búsqueda, así que la aplicación cuenta cuántas
páginas tienen texto seleccionable y te avisa antes. Volver a guardar sin pérdida
con object streams ahorra alrededor de un 2 %: está medido y por eso no se ofrece
como si fuera una función. Al terminar se comparan los tamaños y, si el archivo
creció, se te pregunta antes de descargarlo.

**Fuentes:** las estándar del PDF usan WinAnsi. Acentos y ñ salen bien; los
caracteres fuera de Latin-1 (emojis, alfabetos no latinos) se exportan como `?`
y la aplicación avisa.

## Dos trampas del formato que costaron encontrar

1. `removePage` + `insertPage(objetoPágina)` informa el recuento correcto en
   memoria pero **pierde la página al guardar**. Reordenar copia la página al
   destino y borra la original.
2. Cargar con `ignoreEncryption` abre un PDF cifrado sin lanzar error y devuelve
   contenido ilegible. Se carga sin esa opción para que lance `EncryptedPDFError`
   y se pueda pedir la contraseña.

## Pendiente

Consulta la [hoja de ruta](docs/HOJA-DE-RUTA.md).

## Contribuir y licencia

Lee [CONTRIBUTING.md](CONTRIBUTING.md). Las vulnerabilidades se reportan como
indica [SECURITY.md](SECURITY.md). Código bajo licencia [MIT](LICENSE); las
librerías conservan las suyas, ver [THIRD_PARTY.md](THIRD_PARTY.md).

PDF Pro es un proyecto independiente, sin relación con Adobe.

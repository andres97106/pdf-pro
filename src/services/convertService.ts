import { tr } from "@/i18n";
import { PDFDocument } from "@cantoo/pdf-lib";
import { setSt, st } from "@/store/useStore";

import { bake } from "./exportService";
import { fragments } from "./textService";
import { toast } from "@/ui/toast";
import { dialog } from "@/ui/dialogs";
import { baseName, bytesToSize } from "@/utils/pdfUtils";
import { download, fromBase64, readBytes } from "@/utils/fileUtils";
import * as pdfjs from "pdfjs-dist";

export type ImgFormat = "image/jpeg" | "image/png";

/** Rasterizador compartido: es el mismo mecanismo que usa la redacción.
 *  `dpi` se traduce a escala sabiendo que un punto PDF son 1/72 de pulgada. */
async function renderPage(
  doc: pdfjs.PDFDocumentProxy,
  index: number,
  dpi: number,
  format: ImgFormat,
  quality: number,
): Promise<{ data: string; w: number; h: number }> {
  const page = await doc.getPage(index + 1);
  const scale = dpi / 72;
  const viewport = page.getViewport({ scale });
  const c = document.createElement("canvas");
  c.width = Math.ceil(viewport.width);
  c.height = Math.ceil(viewport.height);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, c.width, c.height);
  await page.render({ canvas: c, canvasContext: ctx, viewport }).promise;
  const url = c.toDataURL(format, quality);
  const out = { data: url.split(",")[1], w: viewport.width / scale, h: viewport.height / scale };
  c.width = c.height = 0;   // libera memoria antes de la página siguiente
  return out;
}

/** PDF → imágenes. Cada página se descarga como archivo independiente. */
export async function exportImages(pages: number[], dpi: number, format: ImgFormat, quality: number) {
  if (!pages.length) return;
  setSt({ busy: tr("Generando imágenes…") });
  let tmp: pdfjs.PDFDocumentProxy | null = null;
  try {
    const baked = await bake();
    tmp = await pdfjs.getDocument({ data: new Uint8Array(baked) }).promise;
    const ext = format === "image/png" ? "png" : "jpg";
    for (let k = 0; k < pages.length; k++) {
      const i = pages[k];
      setSt({ busy: tr("Generando imagen {0} de {1}…", k + 1, pages.length) });
      const img = await renderPage(tmp, i, dpi, format, quality);
      download(fromBase64(img.data), tr("{0}_pag{1}.{2}", baseName(st().name), i + 1, ext), format);
      await new Promise((r) => setTimeout(r, 200));   // el navegador limita descargas simultáneas
    }
    toast.ok(tr("Se generaron {0} imagen(es) a {1} DPI.", pages.length, dpi));
  } catch (e) {
    console.error(e);
    toast.error(tr("No se pudieron generar las imágenes: ") + ((e as Error).message ?? e));
  } finally {
    if (tmp) { try { await tmp.loadingTask.destroy(); } catch { /* noop */ } }
    setSt({ busy: null });
  }
}

/** Imágenes → PDF. Una página por imagen, del tamaño exacto de la imagen. */
export async function imagesToPdf(files: File[]) {
  const usable = files.filter((f) => /image\/(png|jpeg)/.test(f.type));
  if (!usable.length) { toast.error(tr("Selecciona imágenes PNG o JPG.")); return; }
  setSt({ busy: tr("Creando el PDF…") });
  try {
    const doc = await PDFDocument.create();
    let skipped = 0;
    for (const f of usable) {
      try {
        const bytes = await readBytes(f);
        const img = f.type === "image/png" ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
        // 96 DPI es la densidad habitual de una imagen de pantalla; convertir a
        // puntos evita que una foto grande produzca una página gigante.
        const w = (img.width * 72) / 96;
        const h = (img.height * 72) / 96;
        const page = doc.addPage([w, h]);
        page.drawImage(img, { x: 0, y: 0, width: w, height: h });
      } catch {
        skipped++;
      }
    }
    if (!doc.getPageCount()) { toast.error(tr("Ninguna imagen se pudo incrustar.")); return; }
    download(await doc.save(), tr("imagenes.pdf"));
    toast.ok(tr("PDF creado con {0} página(s){1}.", doc.getPageCount(), skipped ? tr(" · {0} imagen(es) omitida(s)", skipped) : ""));
  } catch (e) {
    console.error(e);
    toast.error(tr("No se pudo crear el PDF: ") + ((e as Error).message ?? e));
  } finally { setSt({ busy: null }); }
}

/** Comprimir rasterizando.
 *
 *  Medido: volver a guardar con object streams ahorra ~2 % en documentos de
 *  texto, así que no merece llamarse "compresión". Lo único que reduce de
 *  verdad es rebajar la resolución de las imágenes, y eso sólo compensa en
 *  escaneos: en un PDF de texto convierte letras en píxeles, engorda el archivo
 *  y destruye la búsqueda. Por eso se avisa antes y se compara el resultado. */
export async function compressPdf(dpi: number, quality: number) {
  const s = st();
  if (!s.bytes) return;
  setSt({ busy: tr("Comprimiendo…") });
  let tmp: pdfjs.PDFDocumentProxy | null = null;
  try {
    const baked = await bake();
    const before = baked.length;
    tmp = await pdfjs.getDocument({ data: new Uint8Array(baked) }).promise;
    const out = await PDFDocument.create();
    for (let i = 0; i < s.pageIds.length; i++) {
      setSt({ busy: tr("Comprimiendo página {0} de {1}…", i + 1, s.pageIds.length) });
      const img = await renderPage(tmp, i, dpi, "image/jpeg", quality);
      const embedded = await out.embedJpg(fromBase64(img.data));
      const page = out.addPage([img.w, img.h]);
      page.drawImage(embedded, { x: 0, y: 0, width: img.w, height: img.h });
    }
    const bytes = await out.save({ useObjectStreams: true });
    const after = bytes.length;
    setSt({ busy: null });

    const pct = ((1 - after / before) * 100).toFixed(1);
    if (after >= before) {
      const go = await dialog.confirm(
        tr("El archivo no se redujo"),
        tr("El resultado pesa {0} frente a los {1} originales: la compresión no sirvió aquí. Suele pasar en documentos de texto, donde convertir a imagen añade peso y además quita el texto buscable. ¿Descargarlo igualmente?", bytesToSize(after), bytesToSize(before)),
        tr("Descargar igualmente"),
      );
      if (!go) return;
    }
    download(bytes, `${baseName(s.name)}_comprimido.pdf`);
    toast.ok(after < before
      ? tr("Comprimido: {0} → {1} ({2} % menos).", bytesToSize(before), bytesToSize(after), pct)
      : tr("Descargado, pero sin reducción de tamaño."));
  } catch (e) {
    console.error(e);
    toast.error(tr("No se pudo comprimir: ") + ((e as Error).message ?? e));
  } finally {
    if (tmp) { try { await tmp.loadingTask.destroy(); } catch { /* noop */ } }
    setSt({ busy: null });
  }
}

/** Cuántas páginas tienen texto seleccionable: decide si comprimir es mala idea. */
export async function pagesWithText(): Promise<number> {
  let n = 0;
  for (let i = 0; i < st().pageIds.length; i++) {
    if ((await fragments(i)).length > 0) n++;
  }
  return n;
}


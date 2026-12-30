import { tr, type TextKey } from "@/i18n";
import { StandardFonts } from "@cantoo/pdf-lib";
import { setSt, st } from "@/store/useStore";
import { mutate } from "./pdfService";
import { toast } from "@/ui/toast";
import { sanitize } from "@/utils/pdfUtils";

export const OCR_LANGS: Array<[string, TextKey]> = [
  ["spa", "Español"], ["eng", "Inglés"], ["fra", "Francés"],
  ["por", "Portugués"], ["ita", "Italiano"], ["deu", "Alemán"],
];

interface OcrWord { text: string; x: number; y: number; w: number; h: number }

/** Reconocimiento de texto sobre páginas escaneadas.
 *  Tesseract se importa de forma diferida para no cargar ~5 MB en el arranque;
 *  las imágenes se procesan dentro del navegador, no se sube nada. */
export async function runOcr(pages: number[], langs: string) {
  setSt({ busy: tr("Cargando el motor de OCR…") });
  const results: Array<[number, OcrWord[]]> = [];
  let worker: Awaited<ReturnType<typeof import("tesseract.js").createWorker>> | null = null;
  try {
    const { createWorker } = await import("tesseract.js");
    worker = await createWorker(langs, 1, {
      logger: (m: { status?: string; progress?: number }) => {
        if (m.status && m.progress != null) {
          setSt({ busy: `OCR: ${m.status} ${Math.round(m.progress * 100)}%` });
        }
      },
    });
    for (let k = 0; k < pages.length; k++) {
      const i = pages[k];
      setSt({ busy: tr("OCR página {0} ({1}/{2})…", i + 1, k + 1, pages.length) });
      const page = await st().pdf!.getPage(i + 1);
      const viewport = page.getViewport({ scale: 2 });
      const c = document.createElement("canvas");
      c.width = Math.ceil(viewport.width);
      c.height = Math.ceil(viewport.height);
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, c.width, c.height);
      await page.render({ canvas: c, canvasContext: ctx, viewport }).promise;
      // v7 devuelve la jerarquía bloque > párrafo > línea > palabra,
      // y sólo si se pide explícitamente en las opciones de salida.
      const { data } = await worker.recognize(c, {}, { blocks: true });
      const flat = (data.blocks ?? []).flatMap((b) =>
        b.paragraphs.flatMap((par) => par.lines.flatMap((ln) => ln.words)));
      const words: OcrWord[] = flat
        .filter((w) => w.text?.trim() && w.confidence > 55)
        .map((w) => {
          // de píxeles del canvas a espacio PDF; convertToPdfPoint respeta la rotación
          const [ax, ay] = viewport.convertToPdfPoint(w.bbox.x0, w.bbox.y1);
          const [bx, by] = viewport.convertToPdfPoint(w.bbox.x1, w.bbox.y0);
          return {
            text: w.text.trim(),
            x: Math.min(ax, bx), y: Math.min(ay, by),
            w: Math.abs(bx - ax), h: Math.abs(by - ay),
          };
        });
      results.push([i, words]);
      c.width = c.height = 0;
    }
  } catch (e) {
    console.error(e);
    toast.error(tr("El OCR falló: ") + ((e as Error).message ?? e));
    setSt({ busy: null });
    if (worker) { try { await worker.terminate(); } catch { /* noop */ } }
    return;
  }
  if (worker) { try { await worker.terminate(); } catch { /* noop */ } }
  setSt({ busy: null });

  const total = results.reduce((a, [, w]) => a + w.length, 0);
  if (!total) { toast.warn(tr("El OCR no encontró texto legible en esas páginas.")); return; }

  await mutate(tr("Capa de texto OCR en {0} página(s)", results.length), async (doc) => {
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const dpages = doc.getPages();
    results.forEach(([i, words]) => {
      const page = dpages[i];
      words.forEach((wd) => {
        const sane = sanitize(wd.text);
        if (!sane.text.trim()) return;
        const unit = font.widthOfTextAtSize(sane.text, 1) || 1;
        const size = Math.max(1, Math.min(wd.h * 0.92, wd.w / unit));
        // opacidad 0: invisible en pantalla, pero seleccionable y buscable
        page.drawText(sane.text, { x: wd.x, y: wd.y + wd.h * 0.16, size, font, opacity: 0 });
      });
    });
  }, { busy: tr("Insertando la capa de texto…"), toast: false });

  toast.ok(tr("OCR terminado: {0} palabras añadidas como capa de texto invisible.", total));
}

import { tr } from "@/i18n";
import { pruneOrphans } from "@/utils/pdfCleanup";
import { PDFFont, StandardFonts, rgb } from "@cantoo/pdf-lib";
import { setSt, st } from "@/store/useStore";
import { loadLib } from "./pdfService";
import { hexToRgb, sanitize, baseName } from "@/utils/pdfUtils";
import { download, fromBase64 } from "@/utils/fileUtils";
import { toast } from "@/ui/toast";
import { dialog } from "@/ui/dialogs";
import type { FontId, PdfObject, TextObj } from "@/types";

function fontKey(o: { font: FontId; bold: boolean; italic: boolean }): keyof typeof StandardFonts {
  if (o.font === "Times") {
    return (o.bold && o.italic ? "TimesRomanBoldItalic" : o.bold ? "TimesRomanBold"
      : o.italic ? "TimesRomanItalic" : "TimesRoman") as keyof typeof StandardFonts;
  }
  if (o.font === "Courier") {
    return (o.bold && o.italic ? "CourierBoldOblique" : o.bold ? "CourierBold"
      : o.italic ? "CourierOblique" : "Courier") as keyof typeof StandardFonts;
  }
  return (o.bold && o.italic ? "HelveticaBoldOblique" : o.bold ? "HelveticaBold"
    : o.italic ? "HelveticaOblique" : "Helvetica") as keyof typeof StandardFonts;
}

/** Ajuste de línea al ancho del cuadro, midiendo con la fuente real. */
export function wrap(text: string, font: PDFFont, size: number, maxW: number): string[] {
  const out: string[] = [];
  (text || "").split("\n").forEach((par) => {
    if (par === "") { out.push(""); return; }
    let line = "";
    par.split(/(\s+)/).forEach((tok) => {
      const test = line + tok;
      if (font.widthOfTextAtSize(test.trimEnd(), size) > maxW && line.trim() !== "") {
        out.push(line.trimEnd());
        line = tok.trimStart();
      } else line = test;
    });
    out.push(line.trimEnd());
  });
  return out;
}

/** Aplana todos los objetos superpuestos dentro del PDF real. */
export async function bake(): Promise<Uint8Array> {
  const s = st();
  const doc = await loadLib(s.bytes!);
  const pages = doc.getPages();
  const fonts: Partial<Record<string, PDFFont>> = {};
  let dropped = false;
  const getFont = async (k: keyof typeof StandardFonts) =>
    fonts[k] ?? (fonts[k] = await doc.embedFont(StandardFonts[k]));

  for (let i = 0; i < s.pageIds.length; i++) {
    const objs = s.objects[s.pageIds[i]];
    if (!objs?.length) continue;
    const page = pages[i];
    for (const o of objs) {
      const op = o.opacity ?? 1;
      try {
        if (o.type === "text") {
          const t = o as TextObj;
          const font = await getFont(fontKey(t));
          const sane = sanitize(t.text);
          if (sane.dropped) dropped = true;
          const color = hexToRgb(t.textColor);
          const lh = t.size * 1.2;
          wrap(sane.text, font, t.size, t.w).forEach((ln, k) => {
            const w = font.widthOfTextAtSize(ln, t.size);
            const x = t.align === "center" ? t.x + (t.w - w) / 2
              : t.align === "right" ? t.x + (t.w - w) : t.x;
            const y = t.y - t.size - k * lh + t.size * 0.18;
            page.drawText(ln, { x, y, size: t.size, font, color, opacity: op });
            if (t.underline) {
              page.drawLine({
                start: { x, y: y - t.size * 0.14 }, end: { x: x + w, y: y - t.size * 0.14 },
                thickness: Math.max(0.6, t.size * 0.055), color, opacity: op,
              });
            }
          });
        } else if (o.type === "image") {
          const raw = fromBase64(o.data);
          const img = o.mime === "image/png" ? await doc.embedPng(raw) : await doc.embedJpg(raw);
          page.drawImage(img, { x: o.x, y: o.y - o.h, width: o.w, height: o.h, opacity: op });
        } else if (o.type === "cover") {
          page.drawRectangle({ x: o.x, y: o.y - o.h, width: o.w, height: o.h, color: hexToRgb(o.color), opacity: op });
        } else if (o.type === "highlight") {
          page.drawRectangle({ x: o.x, y: o.y - o.h, width: o.w, height: o.h, color: hexToRgb(o.color), opacity: 0.35 });
        } else if (o.type === "rect") {
          page.drawRectangle({
            x: o.x, y: o.y - o.h, width: o.w, height: o.h,
            borderColor: hexToRgb(o.color), borderWidth: o.stroke, opacity: op, borderOpacity: op,
          });
        } else if (o.type === "ellipse") {
          page.drawEllipse({
            x: o.x + o.w / 2, y: o.y - o.h / 2, xScale: Math.abs(o.w / 2), yScale: Math.abs(o.h / 2),
            borderColor: hexToRgb(o.color), borderWidth: o.stroke, opacity: op, borderOpacity: op,
          });
        } else if (o.type === "line" || o.type === "underline" || o.type === "strike") {
          page.drawLine({
            start: { x: o.x1, y: o.y1 }, end: { x: o.x2, y: o.y2},
            thickness: o.stroke, color: hexToRgb(o.color), opacity: op,
          });
        } else if (o.type === "arrow") {
          const color = hexToRgb(o.color);
          page.drawLine({ start: { x: o.x1, y: o.y1 }, end: { x: o.x2, y: o.y2 }, thickness: o.stroke, color, opacity: op });
          const ang = Math.atan2(o.y2 - o.y1, o.x2 - o.x1);
          const L = Math.max(8, o.stroke * 4.5);
          [ang + Math.PI * 0.82, ang - Math.PI * 0.82].forEach((a) => {
            page.drawLine({
              start: { x: o.x2, y: o.y2 },
              end: { x: o.x2 + Math.cos(a) * L, y: o.y2 + Math.sin(a) * L },
              thickness: o.stroke, color, opacity: op,
            });
          });
        } else if (o.type === "ink") {
          const color = hexToRgb(o.color);
          for (let k = 1; k < o.pts.length; k++) {
            page.drawLine({
              start: { x: o.pts[k - 1][0], y: o.pts[k - 1][1] },
              end: { x: o.pts[k][0], y: o.pts[k][1] },
              thickness: o.stroke, color, opacity: op,
            });
          }
        } else if (o.type === "note") {
          const font = await getFont("Helvetica");
          page.drawRectangle({
            x: o.x, y: o.y - o.h, width: o.w, height: o.h,
            color: rgb(1, 0.953, 0.769), borderColor: rgb(0.878, 0.757, 0.353), borderWidth: 1,
          });
          const sane = sanitize(o.text || "");
          if (sane.dropped) dropped = true;
          wrap(sane.text, font, 9, o.w - 12)
            .slice(0, Math.floor((o.h - 10) / 11))
            .forEach((ln, k) => page.drawText(ln, { x: o.x + 6, y: o.y - 14 - k * 11, size: 9, font, color: rgb(0.2, 0.19, 0.12) }));
        }
      } catch (e) {
        console.warn("Objeto omitido en la exportación:", (o as PdfObject).type, e);
      }
    }
  }
  if (dropped) toast.warn(tr("Algunos caracteres no existen en las fuentes estándar del PDF y se exportaron como “?”."));
  await pruneOrphans(doc);
  return doc.save();
}

export async function saveAs(askName: boolean) {
  const s = st();
  if (!s.bytes) { toast.warn(tr("Abre un PDF antes de guardar.")); return; }
  if (s.busy) { toast.info(tr("Espera a que termine la operación en curso.")); return; }
  let name = baseName(s.name) + tr("_editado.pdf");
  if (askName) {
    const v = await dialog.text(
      tr("Guardar como"),
      tr("Elige el nombre del archivo que se descargará. El original en tu disco no se modifica."),
      name,
    );
    if (!v) return;
    name = /\.pdf$/i.test(v) ? v : v + ".pdf";
  }
  setSt({ busy: tr("Generando PDF…") });
  try {
    download(await bake(), name);
    setSt({ dirty: false });
    toast.ok(tr("PDF guardado: ") + name);
  } catch (e) {
    console.error(e);
    toast.error(tr("Error al exportar: ") + ((e as Error).message ?? e));
  } finally { setSt({ busy: null }); }
}

export function saveOriginal() {
  const s = st();
  if (!s.origBytes) { toast.warn(tr("No hay documento abierto.")); return; }
  download(s.origBytes, baseName(s.name) + tr("_original.pdf"));
  toast.ok(tr("Se descargó una copia del archivo original sin cambios."));
}

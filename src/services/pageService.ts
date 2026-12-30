import { tr } from "@/i18n";
import { PDFDocument, degrees } from "@cantoo/pdf-lib";
import { setSt, st } from "@/store/useStore";
import { loadLib, mutate } from "./pdfService";
import { bake } from "./exportService";
import { dialog } from "@/ui/dialogs";
import { toast } from "@/ui/toast";
import { newPid, baseName, uid, clamp } from "@/utils/pdfUtils";
import { download, readBytes } from "@/utils/fileUtils";
import { removePageForGood } from "@/utils/pdfCleanup";
import type { PdfObject } from "@/types";

/** Páginas sobre las que actúan las operaciones: la selección, o la actual. */
export function targets(): number[] {
  const s = st();
  return s.sel.size ? [...s.sel].sort((a, b) => a - b) : [s.cur];
}

export const pageService = {
  async remove(indices: number[]) {
    const idx = [...new Set(indices)].sort((a, b) => a - b);
    if (!idx.length) return;
    if (idx.length >= st().pageIds.length) {
      toast.warn(tr("No puedes eliminar todas las páginas del documento."));
      return;
    }
    const ok = await dialog.confirm(
      tr("Eliminar páginas"),
      idx.length === 1
        ? tr("¿Está seguro de que desea eliminar la página {0}? Puede deshacerlo con Ctrl+Z.", idx[0] + 1)
        : tr("¿Está seguro de que desea eliminar las {0} páginas seleccionadas ({1})? Puede deshacerlo con Ctrl+Z.", idx.length, idx.map((i) => i + 1).join(", ")),
      tr("Eliminar"), "danger",
    );
    if (!ok) return;
    await mutate(tr("Eliminada(s) {0} página(s)", idx.length), (doc, ids) => {
      [...idx].reverse().forEach((i) => { removePageForGood(doc, i); ids.splice(i, 1); });
      return ids;
    });
    setSt({ sel: new Set<number>() });
  },

  async duplicate(indices: number[]) {
    const idx = [...new Set(indices)].sort((a, b) => b - a);
    await mutate(tr("Duplicada(s) {0} página(s)", idx.length), async (doc, ids) => {
      const rot = { ...st().rot };
      const objects = { ...st().objects };
      for (const i of idx) {
        const [copy] = await doc.copyPages(doc, [i]);
        doc.insertPage(i + 1, copy);
        const pid = newPid();
        const srcPid = st().pageIds[i];
        ids.splice(i + 1, 0, pid);
        rot[pid] = rot[srcPid] ?? 0;
        if (objects[srcPid]) {
          objects[pid] = structuredClone(objects[srcPid]).map(
            (o: PdfObject) => ({ ...o, id: uid() }),
          );
        }
      }
      setSt({ rot, objects });
      return ids;
    });
  },

  async rotate(indices: number[], delta: number) {
    const idx = [...new Set(indices)];
    await mutate(tr("Rotada(s) {0} página(s) {1}°", idx.length, delta), (doc, ids) => {
      const pages = doc.getPages();
      const rot = { ...st().rot };
      idx.forEach((i) => {
        const a = (pages[i].getRotation().angle + delta + 360) % 360;
        pages[i].setRotation(degrees(a));
        rot[ids[i]] = a;
      });
      setSt({ rot });
      return ids;
    }, { toast: false });
  },

  async move(from: number, to: number) {
    if (from === to || to < 0 || to >= st().pageIds.length) return;
    await mutate(tr("Página {0} movida a la posición {1}", from + 1, to + 1), async (doc, ids) => {
      // OJO: removePage + insertPage(objetoPágina) informa el recuento correcto
      // en memoria pero pierde la página al guardar. Copiar al destino y borrar
      // el original produce el mismo resultado sin perder nada.
      const [copy] = await doc.copyPages(doc, [from]);
      doc.insertPage(to > from ? to + 1 : to, copy);
      removePageForGood(doc, to > from ? from : from + 1);
      const [pid] = ids.splice(from, 1);
      ids.splice(to, 0, pid);
      return ids;
    }, { toast: false });
    setSt({ cur: to, sel: new Set<number>() });
  },

  async insertFrom(file: File, at: number) {
    let src: PDFDocument;
    try { src = await loadLib(await readBytes(file)); }
    catch { toast.error(tr("No se pudo leer el PDF a insertar (¿protegido o dañado?).")); return; }
    const n = src.getPageCount();
    const where = clamp(at, 0, st().pageIds.length);
    await mutate(tr("Insertada(s) {0} página(s) de {1}", n, file.name), async (doc, ids) => {
      const copies = await doc.copyPages(src, src.getPageIndices());
      const rot = { ...st().rot };
      copies.forEach((p, k) => {
        doc.insertPage(where + k, p);
        const pid = newPid();
        ids.splice(where + k, 0, pid);
        rot[pid] = p.getRotation().angle % 360;
      });
      setSt({ rot });
      return ids;
    }, { busy: tr("Insertando páginas…") });
    setSt({ cur: where });
  },

  async replace(index: number, file: File) {
    let src: PDFDocument;
    try { src = await loadLib(await readBytes(file)); }
    catch { toast.error(tr("No se pudo leer el PDF de reemplazo.")); return; }
    const total = src.getPageCount();
    let pick = 1;
    if (total > 1) {
      const v = await dialog.number(
        tr("Elegir página de reemplazo"),
        tr("“{0}” tiene {1} páginas. Indica cuál usarás para reemplazar la página {2}.", file.name, total, index + 1),
        1, 1, total,
      );
      if (v === null) return;
      pick = clamp(v, 1, total);
    }
    await mutate(tr("Página {0} reemplazada", index + 1), async (doc, ids) => {
      const [copy] = await doc.copyPages(src, [pick - 1]);
      removePageForGood(doc, index);
      doc.insertPage(index, copy);
      const pid = newPid();
      const objects = { ...st().objects };
      delete objects[ids[index]];
      ids.splice(index, 1, pid);
      setSt({ objects, rot: { ...st().rot, [pid]: copy.getRotation().angle % 360 } });
      return ids;
    }, { busy: tr("Reemplazando página…") });
  },

  async extract(indices: number[]) {
    const idx = [...new Set(indices)].sort((a, b) => a - b);
    if (!idx.length) return;
    setSt({ busy: tr("Extrayendo páginas…") });
    try {
      const src = await loadLib(await bake());
      const out = await PDFDocument.create();
      (await out.copyPages(src, idx)).forEach((p) => out.addPage(p));
      download(await out.save(), tr("{0}_paginas_{1}.pdf", baseName(st().name), idx.map((i) => i + 1).join("-")));
      toast.ok(tr("Se extrajeron {0} página(s) a un archivo nuevo.", idx.length));
    } catch (e) {
      console.error(e);
      toast.error(tr("No se pudo extraer: ") + (e as Error).message);
    } finally { setSt({ busy: null }); }
  },
};

import { tr } from "@/i18n";
import * as pdfjs from "pdfjs-dist";
import { setSt, st, useStore } from "@/store/useStore";
import { loadLib, reloadViewer, clearThumbs } from "./pdfService";
import { bake } from "./exportService";
import { history } from "@/store/history";
import { toast } from "@/ui/toast";
import { dialog } from "@/ui/dialogs";
import { newPid } from "@/utils/pdfUtils";
import { fromBase64 } from "@/utils/fileUtils";
import { textCache } from "./textService";
import { sampler } from "@/utils/sampler";
import { dropTextCopies, pruneOrphans, removePageForGood } from "@/utils/pdfCleanup";
import { findService } from "./findService";

/** Redacción REAL.
 *
 *  Comprobado contra un extractor de texto independiente: dibujar un rectángulo
 *  negro encima NO borra nada, el texto se sigue extrayendo del archivo. El
 *  único método que garantiza la eliminación con estas librerías es rasterizar
 *  la página y quemar el negro sobre los píxeles. Se pierde el texto de esa
 *  página; es el precio de que el contenido desaparezca de verdad. */
export const redactService = {
  count: () => Object.values(st().redactions).reduce((a, b) => a + b.length, 0),

  clearPage() {
    const pid = st().pageIds[st().cur];
    if (!st().redactions[pid]?.length) { toast.info(tr("Esta página no tiene zonas marcadas.")); return; }
    const redactions = { ...st().redactions };
    delete redactions[pid];
    setSt({ redactions });
    history.push(tr("Marcas de redacción quitadas"));
    useStore.getState().bump();
  },

  clearAll() {
    if (!this.count()) { toast.info(tr("No hay zonas marcadas.")); return; }
    setSt({ redactions: {} });
    history.push(tr("Todas las marcas de redacción quitadas"));
    useStore.getState().bump();
  },

  async apply() {
    const total = this.count();
    if (!total) { toast.warn(tr("Marca primero las zonas con la herramienta Redactar.")); return; }
    const npages = Object.values(st().redactions).filter((v) => v.length).length;
    if (!(await dialog.redactWarning(total, npages))) return;

    setSt({ busy: tr("Aplicando redacción…") });
    let tmp: pdfjs.PDFDocumentProxy | null = null;
    try {
      // aplanar primero lo que haya encima, para no perderlo al rasterizar
      const baked = await bake();
      tmp = await pdfjs.getDocument({ data: new Uint8Array(baked) }).promise;
      const doc = await loadLib(baked);
      const ids = st().pageIds.slice();
      const rot = { ...st().rot };
      const targets = st().pageIds
        .map((pid, i) => ({ pid, i }))
        .filter((o) => st().redactions[o.pid]?.length);

      for (const { pid, i } of [...targets].reverse()) {
        const page = await tmp.getPage(i + 1);
        const SC = 2;
        const viewport = page.getViewport({ scale: SC });
        const c = document.createElement("canvas");
        c.width = Math.ceil(viewport.width);
        c.height = Math.ceil(viewport.height);
        const ctx = c.getContext("2d")!;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, c.width, c.height);
        await page.render({ canvas: c, canvasContext: ctx, viewport }).promise;
        ctx.fillStyle = "#000000";
        for (const r of st().redactions[pid] ?? []) {
          const [ax, ay] = viewport.convertToViewportPoint(r.x, r.y);
          const [bx, by] = viewport.convertToViewportPoint(r.x + r.w, r.y - r.h);
          ctx.fillRect(
            Math.floor(Math.min(ax, bx)), Math.floor(Math.min(ay, by)),
            Math.ceil(Math.abs(bx - ax)), Math.ceil(Math.abs(by - ay)),
          );
        }
        const raw = fromBase64(c.toDataURL("image/jpeg", 0.9).split(",")[1]);
        c.width = c.height = 0;   // libera memoria
        const img = await doc.embedJpg(raw);
        const W = viewport.width / SC, H = viewport.height / SC;
        const np = doc.insertPage(i, [W, H]);
        np.drawImage(img, { x: 0, y: 0, width: W, height: H });
        removePageForGood(doc, i + 1);
        const pidNew = newPid();
        ids.splice(i, 1, pidNew);
        rot[pidNew] = 0;
      }

      dropTextCopies(doc);
      await pruneOrphans(doc);
      const out = await doc.save({ useObjectStreams: false });
      await tmp.loadingTask.destroy(); tmp = null;
      textCache.clear(); sampler.clear(); clearThumbs(); findService.clear();
      await reloadViewer({ bytes: out, pageIds: ids, rot, objects: {}, redactions: {}, selObj: null });
      history.push(tr("Redacción aplicada ({0} zona(s))", total));
      useStore.getState().bump();
      toast.ok(tr("Redacción aplicada. El contenido bajo las zonas negras ya no existe en el documento."));
    } catch (e) {
      console.error(e);
      toast.error(tr("No se pudo aplicar la redacción: ") + ((e as Error).message ?? e));
      if (tmp) { try { await tmp.loadingTask.destroy(); } catch { /* noop */ } }
    } finally {
      setSt({ busy: null });
    }
  },
};

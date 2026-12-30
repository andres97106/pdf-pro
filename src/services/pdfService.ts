import { tr } from "@/i18n";
import { PDFDocument } from "@cantoo/pdf-lib";
import * as pdfjs from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { setSt, st, type AppState } from "@/store/useStore";
import { history } from "@/store/history";
import { toast } from "@/ui/toast";
import { dialog } from "@/ui/dialogs";
import { clamp, newPid, bytesToSize } from "@/utils/pdfUtils";
import { readBytes } from "@/utils/fileUtils";
import { textCache } from "./textService";
import { sampler } from "@/utils/sampler";
import { pruneOrphans } from "@/utils/pdfCleanup";
import { findService } from "./findService";

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

/** Carga con pdf-lib. Usamos el fork de Cantoo porque acepta `password`, así
 *  que los documentos cifrados sí se pueden abrir (el pdf-lib estándar los
 *  "abre" con ignoreEncryption pero devuelve contenido ilegible). */
/** Carga con pdf-lib (fork de Cantoo, que acepta `password`).
 *
 *  Importante: NO se usa `ignoreEncryption`. Con esa opción un PDF cifrado se
 *  "abre" sin error pero devuelve contenido ilegible, y el usuario no se entera
 *  hasta que el resultado sale corrupto. Sin ella lanza EncryptedPDFError, que
 *  es justo lo que necesitamos para poder pedir la contraseña. */
export const loadLib = (bytes: Uint8Array, password?: string) =>
  PDFDocument.load(bytes, { updateMetadata: false, password });

/** Abre los bytes nuevos en el visor y publica todo el cambio de una sola vez.
 *  Si las páginas se publicaran antes que el visor, la interfaz mostraría un
 *  estado a medias y pediría páginas a un documento ya cerrado. */
export async function reloadViewer(patch: Partial<AppState> = {}) {
  const old = st().pdf;
  const copy = new Uint8Array((patch.bytes ?? st().bytes)!);   // pdf.js puede desacoplar el buffer
  const pdf = await pdfjs.getDocument({ data: copy }).promise;
  setSt({ ...patch, pdf });
  if (old) { try { await old.loadingTask.destroy(); } catch { /* ya destruido */ } }
}

const isEncryptedError = (e: unknown) =>
  (e as Error)?.constructor?.name === "EncryptedPDFError" ||
  /encrypt|password/i.test(String((e as Error)?.message ?? e));

export async function openFile(file: File) {
  if (file.type && file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) {
    toast.error(tr("Ese archivo no es un PDF. Formatos aceptados: .pdf"));
    return;
  }
  if (file.size > 200 * 1024 * 1024) {
    const go = await dialog.confirm(
      tr("Archivo muy grande"),
      tr("El archivo pesa {0}. Por encima de 200 MB puede agotarse la memoria de la pestaña. ¿Intentarlo de todos modos?", bytesToSize(file.size)),
      tr("Abrir de todos modos"),
    );
    if (!go) return;
  }
  setSt({ busy: tr("Abriendo documento…") });
  try {
    const bytes = await readBytes(file);
    let doc = null;
    try {
      doc = await loadLib(bytes);
    } catch (e) {
      if (!isEncryptedError(e)) throw new Error(tr("El archivo parece dañado o no es un PDF válido."));
      // pedir contraseña, con reintentos
      for (let i = 0; i < 3 && !doc; i++) {
        const pw = await dialog.password(i > 0);
        if (pw === null) { setSt({ busy: null }); return; }
        try { doc = await loadLib(bytes, pw); }
        catch { if (i === 2) throw new Error(tr("Contraseña incorrecta tres veces. No se abrió el documento.")); }
      }
    }
    if (!doc) return;
    const n = doc.getPageCount();
    if (n === 0) throw new Error(tr("El documento no contiene páginas."));

    const pages = doc.getPages();
    const pageIds: string[] = [];
    const rot: Record<string, number> = {};
    for (let i = 0; i < n; i++) {
      const pid = newPid();
      pageIds.push(pid);
      rot[pid] = pages[i].getRotation().angle % 360;
    }
    // si venía cifrado, trabajamos sobre la copia descifrada
    const working = doc.isEncrypted ? await doc.save({ useObjectStreams: false }) : bytes;

    textCache.clear(); sampler.clear(); findService.clear();
    await reloadViewer({
      bytes: working, origBytes: bytes.slice(), name: file.name, size: file.size,
      pageIds, rot, objects: {}, redactions: {},
      cur: 0, sel: new Set<number>(), selObj: null, fitMode: "width",
    });
    history.reset(tr("Documento abierto"));
    toast.ok(`${file.name} · ${n} ${n === 1 ? tr("página") : tr("páginas")}`);
  } catch (e) {
    console.error(e);
    toast.error((e as Error).message || tr("No se pudo abrir el documento."));
  } finally {
    setSt({ busy: null });
  }
}

/** Ejecuta una operación estructural con pdf-lib y publica los bytes nuevos. */
export async function mutate(
  label: string,
  fn: (doc: PDFDocument, ids: string[]) => Promise<string[] | void> | string[] | void,
  opts: { busy?: string; toast?: boolean } = {},
) {
  const s = st();
  if (!s.bytes) return;
  setSt({ busy: opts.busy ?? tr("Aplicando cambios…") });
  try {
    const doc = await loadLib(s.bytes);
    const ids = s.pageIds.slice();
    const res = await fn(doc, ids);
    const nextIds = Array.isArray(res) ? res : ids;
    await pruneOrphans(doc);
    const out = await doc.save({ useObjectStreams: false });

    const live = new Set(nextIds);
    const objects = { ...st().objects };
    const redactions = { ...st().redactions };
    Object.keys(objects).forEach((k) => { if (!live.has(k)) delete objects[k]; });
    Object.keys(redactions).forEach((k) => { if (!live.has(k)) delete redactions[k]; });

    textCache.clear(); sampler.clear(); findService.clear();
    await reloadViewer({
      bytes: out, pageIds: nextIds, objects, redactions,
      cur: clamp(st().cur, 0, nextIds.length - 1), selObj: null,
    });
    history.push(label);
    if (opts.toast !== false) toast.ok(label);
  } catch (e) {
    console.error(e);
    toast.error(tr("No se pudo completar la operación: ") + ((e as Error).message ?? e));
  } finally {
    setSt({ busy: null });
  }
}

/** Miniaturas en baja resolución, cacheadas por página y rotación. */
const thumbs = new Map<string, string>();
export const clearThumbs = () => thumbs.clear();

export async function thumbFor(index: number): Promise<string> {
  const s = st();
  const pid = s.pageIds[index];
  const key = pid + "|" + (s.rot[pid] ?? 0);
  const hit = thumbs.get(key);
  if (hit) return hit;
  const page = await s.pdf!.getPage(index + 1);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: Math.min(190 / base.width, 0.55) });
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  await page.render({ canvas, canvasContext: canvas.getContext("2d")!, viewport }).promise;
  const url = canvas.toDataURL("image/jpeg", 0.72);
  thumbs.set(key, url);
  if (thumbs.size > 260) thumbs.delete(thumbs.keys().next().value!);
  return url;
}

export async function closeDoc() {
  const s = st();
  if (s.dirty) {
    const ok = await dialog.confirm(
      tr("Cerrar documento"),
      tr("Hay cambios sin guardar. Si cierras ahora se perderán. ¿Cerrar de todos modos?"),
      tr("Cerrar sin guardar"), "danger",
    );
    if (!ok) return;
  }
  if (s.pdf) { try { await s.pdf.cleanup();
    await s.pdf.loadingTask.destroy(); } catch { /* noop */ } }
  thumbs.clear(); textCache.clear(); sampler.clear(); findService.clear();
  setSt({
    pdf: null, bytes: null, origBytes: null, name: "", size: 0,
    pageIds: [], rot: {}, objects: {}, redactions: {},
    sel: new Set<number>(), selObj: null, dirty: false, history: [], histIdx: -1,
  });
}

import { tr } from "@/i18n";
import { PDFDocument } from "@cantoo/pdf-lib";
import { setSt, st } from "@/store/useStore";
import { loadLib } from "./pdfService";
import { bake } from "./exportService";
import { toast } from "@/ui/toast";
import { dialog } from "@/ui/dialogs";
import { download, readBytes } from "@/utils/fileUtils";
import { baseName, clamp } from "@/utils/pdfUtils";

export interface MergeEntry { name: string; bytes: Uint8Array; pages: number }

export async function readForMerge(files: File[]): Promise<MergeEntry[]> {
  const out: MergeEntry[] = [];
  for (const f of files) {
    try {
      const bytes = await readBytes(f);
      const d = await loadLib(bytes);
      out.push({ name: f.name, bytes, pages: d.getPageCount() });
    } catch {
      toast.error(tr("Se omitió “{0}”: no se pudo leer (¿protegido o dañado?).", f.name));
    }
  }
  return out;
}

export async function mergeDocs(entries: MergeEntry[]) {
  setSt({ busy: tr("Combinando…") });
  try {
    const out = await PDFDocument.create();
    for (const e of entries) {
      const src = await loadLib(e.bytes);
      (await out.copyPages(src, src.getPageIndices())).forEach((p) => out.addPage(p));
    }
    download(await out.save(), tr("combinado.pdf"));
    toast.ok(tr("Se combinaron {0} archivos ({1} páginas).", entries.length, out.getPageCount()));
  } catch (e) {
    console.error(e);
    toast.error(tr("No se pudo combinar: ") + (e as Error).message);
  } finally { setSt({ busy: null }); }
}

export function parseRange(str: string, n: number): number[] {
  const out = new Set<number>();
  (str || "").split(",").forEach((part) => {
    const m = part.trim().match(/^(\d+)\s*(?:-\s*(\d+))?$/);
    if (!m) return;
    const a = clamp(parseInt(m[1], 10), 1, n);
    const b = m[2] ? clamp(parseInt(m[2], 10), 1, n) : a;
    for (let i = Math.min(a, b); i <= Math.max(a, b); i++) out.add(i - 1);
  });
  return [...out].sort((x, y) => x - y);
}

export async function splitDoc(groups: number[][]) {
  if (groups.length > 60) {
    const ok = await dialog.confirm(tr("Muchos archivos"), tr("Se generarán {0} descargas. ¿Continuar?", groups.length), tr("Continuar"));
    if (!ok) return;
  }
  setSt({ busy: tr("Dividiendo documento…") });
  try {
    const srcBytes = await bake();
    for (let g = 0; g < groups.length; g++) {
      const src = await loadLib(srcBytes);
      const out = await PDFDocument.create();
      (await out.copyPages(src, groups[g])).forEach((p) => out.addPage(p));
      download(await out.save(), tr("{0}_parte{1}.pdf", baseName(st().name), g + 1));
      await new Promise((r) => setTimeout(r, 220));   // el navegador limita descargas simultáneas
    }
    toast.ok(tr("Se generaron {0} archivo(s).", groups.length));
  } catch (e) {
    console.error(e);
    toast.error(tr("No se pudo dividir: ") + (e as Error).message);
  } finally { setSt({ busy: null }); }
}

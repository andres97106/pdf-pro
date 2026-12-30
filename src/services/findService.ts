import { tr } from "@/i18n";
import { setSt, st, useStore } from "@/store/useStore";
import { fragments, rectOf } from "./textService";
import { sampler } from "@/utils/sampler";
import { history } from "@/store/history";
import { objectsOf } from "@/store/useStore";
import { toast } from "@/ui/toast";
import { dialog } from "@/ui/dialogs";
import { warnCover } from "./editTextService";
import { uid } from "@/utils/pdfUtils";
import type { FindMatch, RedactRect } from "@/types";

export const findService = {
  clear() {
    useStore.getState().patchFind({ matches: [], idx: -1 });
  },
  open(withReplace = false) {
    useStore.getState().patchFind({ open: true, replaceOpen: withReplace });
  },
  close() {
    useStore.getState().patchFind({ open: false, matches: [], idx: -1, query: "" });
    useStore.getState().bump();
  },

  async run(query: string) {
    const s = st();
    useStore.getState().patchFind({ query });
    if (!query || !s.pdf) { this.clear(); useStore.getState().bump(); return; }
    const cs = s.find.caseSensitive;
    const needle = cs ? query : query.toLowerCase();
    const matches: FindMatch[] = [];
    let pagesWithoutText = 0;

    for (let i = 0; i < s.pageIds.length; i++) {
      const items = await fragments(i);
      if (!items.length) { pagesWithoutText++; continue; }
      let joined = "";
      const map = items.map((it, k) => {
        const entry = { k, start: joined.length, len: it.str.length };
        joined += it.str;
        return entry;
      });
      const hay = cs ? joined : joined.toLowerCase();
      let at = 0;
      while ((at = hay.indexOf(needle, at)) !== -1) {
        const end = at + needle.length;
        const rects: RedactRect[] = [];
        map.forEach((m) => {
          const a = Math.max(at, m.start);
          const b = Math.min(end, m.start + m.len);
          if (b <= a) return;
          const it = items[m.k];
          const cw = it.w / Math.max(1, it.str.length);
          const r = rectOf(it);
          rects.push({ x: it.x + (a - m.start) * cw, y: r.y, w: (b - a) * cw, h: r.h });
        });
        if (rects.length) {
          const right = Math.max(...rects.map((r) => r.x + r.w));
          matches.push({ page: i, rects, x: rects[0].x, y: rects[0].y, w: right - rects[0].x, h: rects[0].h });
        }
        at = end;
      }
    }
    useStore.getState().patchFind({ matches, idx: matches.length ? 0 : -1 });
    if (matches.length) await this.goto(0);
    else useStore.getState().bump();
    if (!matches.length && pagesWithoutText === s.pageIds.length) {
      toast.warn(tr("Ninguna página tiene texto seleccionable. Si es un escaneo, ejecuta primero el OCR."));
    }
  },

  async goto(i: number) {
    const { matches } = st().find;
    if (!matches.length) return;
    const idx = (i + matches.length) % matches.length;
    useStore.getState().patchFind({ idx });
    const m = matches[idx];
    if (m.page !== st().cur) setSt({ cur: m.page, selObj: null });
    useStore.getState().bump();
  },
  next() { void this.goto(st().find.idx + 1); },
  prev() { void this.goto(st().find.idx - 1); },

  /** Reemplazar = tapar el original y poner texto nuevo encima.
   *  No borra el texto de debajo; el aviso lo deja claro. */
  async replace(all: boolean, replacement: string) {
    const { matches, idx } = st().find;
    if (!matches.length) { toast.warn(tr("Primero busca un texto para poder reemplazarlo.")); return; }
    const list = all ? matches.slice() : [matches[Math.max(0, idx)]];
    if (all && list.length > 60) {
      const ok = await dialog.confirm(
        tr("Reemplazar todo"),
        tr("Se crearán {0} objetos superpuestos (una tapa y un texto por coincidencia). En documentos grandes puede volverse pesado. ¿Continuar?", list.length * 2),
        tr("Continuar"),
      );
      if (!ok) return;
    }
    if (!(await warnCover())) return;
    setSt({ busy: tr("Reemplazando…") });
    try {
      for (const m of list) {
        const pid = st().pageIds[m.page];
        const bg = await sampler.bgColor(m.page, m);
        const arr = objectsOf(pid);
        arr.push({ id: uid(), type: "cover", x: m.x - 1.5, y: m.y + 1.5, w: m.w + 3, h: m.h + 3, color: bg, opacity: 1 });
        arr.push({
          id: uid(), type: "text", x: m.x, y: m.y, w: Math.max(m.w * 1.8, 40), h: m.h,
          text: replacement, font: "Helvetica", size: m.h / 1.02, bold: false, italic: false,
          underline: false, align: "left", textColor: "#111111", opacity: 1,
        });
      }
      history.push(tr("Reemplazada(s) {0} coincidencia(s)", list.length));
      useStore.getState().bump();
      toast.ok(tr("{0} reemplazo(s) colocados. Ajústalos con la herramienta Seleccionar si hace falta.", list.length));
    } catch (e) {
      console.error(e);
      toast.error(tr("No se pudo reemplazar: ") + (e as Error).message);
    } finally { setSt({ busy: null }); }
  },
};

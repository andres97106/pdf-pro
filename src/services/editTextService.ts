import { tr } from "@/i18n";
import { setSt, st, useStore } from "@/store/useStore";
import { fragments, guessFont, lineAt } from "./textService";
import { sampler } from "@/utils/sampler";
import { objectService } from "./objectService";
import { history } from "@/store/history";
import { toast } from "@/ui/toast";
import { dialog } from "@/ui/dialogs";
import { uid } from "@/utils/pdfUtils";
import type { TextObj } from "@/types";

/** Aviso honesto: tapar no es borrar. Se muestra una vez por sesión. */
export async function warnCover(): Promise<boolean> {
  if (st().coverWarned) return true;
  const ok = await dialog.coverWarning();
  if (ok) setSt({ coverWarned: true });
  return ok;
}

/** Convierte un renglón del PDF en un bloque editable:
 *  1. detecta la línea · 2. la tapa con el color del fondo ·
 *  3. coloca encima un texto nuevo conservando posición, tamaño y fuente. */
export async function editTextAt(pt: { x: number; y: number }) {
  const s = st();
  const items = await fragments(s.cur);
  if (!items.length) {
    toast.warn(tr("Esta página no tiene texto seleccionable. Si es un escaneo, ejecuta el OCR desde la pestaña Avanzado."));
    return;
  }
  const b = lineAt(items, pt);
  if (!b) { toast.info(tr("No hay texto en ese punto. Haz clic justo sobre un renglón.")); return; }
  if (!(await warnCover())) return;

  const rect = { x: b.x, y: b.y + b.size * 0.80, w: b.w, h: b.size * 1.02 };
  const bg = await sampler.bgColor(s.cur, rect);
  const nm = `${b.fontName} ${b.family}`;
  const arr = objectService.current();
  arr.push({ id: uid(), type: "cover", x: rect.x - 2, y: rect.y + 2, w: rect.w + 4, h: rect.h + 4, color: bg, opacity: 1 });
  const t: TextObj = {
    id: uid(), type: "text", x: rect.x, y: rect.y, w: Math.max(rect.w + 40, 60), h: rect.h,
    text: b.str, font: guessFont(b.family, b.fontName), size: rect.h / 1.02,
    bold: /bold|black|heavy/i.test(nm), italic: /italic|oblique/i.test(nm),
    underline: false, align: "left", textColor: "#111111", opacity: 1,
  };
  arr.push(t);
  setSt({ selObj: t.id, tool: "select" });
  history.push(tr("Renglón convertido en texto editable"));
  useStore.getState().bump();
  window.dispatchEvent(new CustomEvent("pdfpro:edit-object", { detail: t.id }));
}

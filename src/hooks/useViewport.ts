import type { PageViewport } from "pdfjs-dist";

export interface ScreenBox { left: number; top: number; w: number; h: number; rot: number }

/** Conversión entre espacio PDF y píxeles de pantalla.
 *  El viewport de pdf.js ya incorpora zoom y rotación de página, así que
 *  delegar en él evita tener que rehacer la trigonometría a mano. */
export const toScreen = (vp: PageViewport, x: number, y: number) => {
  const [sx, sy] = vp.convertToViewportPoint(x, y);
  return { x: sx, y: sy };
};

export const toPdf = (vp: PageViewport, sx: number, sy: number) => {
  const [x, y] = vp.convertToPdfPoint(sx, sy);
  return { x, y };
};

/** Caja en pantalla de un objeto guardado en espacio PDF (y = borde superior). */
export function boxToScreen(vp: PageViewport, o: { x: number; y: number; w: number; h: number }): ScreenBox {
  const a = toScreen(vp, o.x, o.y);
  const b = toScreen(vp, o.x + o.w, o.y - o.h);
  const cx = (a.x + b.x) / 2;
  const cy = (a.y + b.y) / 2;
  const w = o.w * vp.scale;
  const h = o.h * vp.scale;
  return { left: cx - w / 2, top: cy - h / 2, w, h, rot: vp.rotation ?? 0 };
}

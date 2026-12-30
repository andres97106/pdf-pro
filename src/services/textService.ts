import { st } from "@/store/useStore";
import type { FontId, TextFragment } from "@/types";

export const textCache = new Map<string, TextFragment[]>();

/** Lee la capa de texto real del PDF. Devuelve coordenadas en espacio PDF. */
export async function fragments(pageIndex: number): Promise<TextFragment[]> {
  const s = st();
  const pid = s.pageIds[pageIndex];
  const hit = textCache.get(pid);
  if (hit) return hit;
  let items: TextFragment[] = [];
  try {
    const page = await s.pdf!.getPage(pageIndex + 1);
    const tc = await page.getTextContent();
    items = tc.items.flatMap((raw) => {
      const it = raw as { str?: string; transform?: number[]; width?: number; fontName?: string };
      if (!it.str || !it.transform) return [];
      const t = it.transform;
      const size = Math.hypot(t[2], t[3]) || Math.hypot(t[0], t[1]) || 10;
      const style = tc.styles?.[it.fontName ?? ""] as { fontFamily?: string } | undefined;
      return [{
        str: it.str, x: t[4], y: t[5], w: it.width ?? 0, size,
        family: style?.fontFamily ?? "sans-serif", fontName: it.fontName ?? "",
      }];
    });
  } catch (e) {
    console.warn("Página sin capa de texto:", pageIndex + 1, e);
  }
  textCache.set(pid, items);
  return items;
}

/** Caja aproximada del fragmento; `y` es el borde superior. */
export const rectOf = (it: TextFragment) => ({
  x: it.x, y: it.y + it.size * 0.80, w: it.w, h: it.size * 1.02,
});

export function guessFont(family: string, fontName: string): FontId {
  const s = `${family} ${fontName}`.toLowerCase();
  if (/mono|courier/.test(s)) return "Courier";
  if (/serif/.test(s) && !/sans/.test(s)) return "Times";
  return "Helvetica";
}

/** Agrupa los fragmentos contiguos del mismo renglón, para que editar se
 *  sienta como editar una línea y no trozos sueltos. */
export function lineAt(items: TextFragment[], pt: { x: number; y: number }) {
  const hit = items.find((it) => {
    const r = rectOf(it);
    return pt.x >= r.x - 2 && pt.x <= r.x + r.w + 2 && pt.y <= r.y + 2 && pt.y >= r.y - r.h - 2;
  });
  if (!hit) return null;
  const row = items
    .filter((it) => Math.abs(it.y - hit.y) < Math.max(1, hit.size * 0.35))
    .sort((a, b) => a.x - b.x);
  const gi = row.indexOf(hit);
  const gap = (l: TextFragment, r: TextFragment) => r.x - (l.x + l.w);
  let a = gi, b = gi;
  while (a > 0 && gap(row[a - 1], row[a]) < row[a].size * 1.7) a--;
  while (b < row.length - 1 && gap(row[b], row[b + 1]) < row[b].size * 1.7) b++;
  const grp = row.slice(a, b + 1);
  const x = grp[0].x;
  const right = Math.max(...grp.map((g) => g.x + g.w));
  return {
    str: grp.map((g) => g.str).join(""), x, y: grp[0].y, w: right - x,
    size: Math.max(...grp.map((g) => g.size)),
    family: grp[0].family, fontName: grp[0].fontName,
  };
}

/** Páginas sin texto seleccionable: candidatas a ser escaneos. */
export async function scannedPages(): Promise<number[]> {
  const out: number[] = [];
  for (let i = 0; i < st().pageIds.length; i++) {
    if ((await fragments(i)).length === 0) out.push(i);
  }
  return out;
}

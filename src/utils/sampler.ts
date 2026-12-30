import { st } from "@/store/useStore";

/** Muestrea el color de fondo alrededor de un bloque para que la "tapa" que
 *  cubre el texto original no sea siempre un rectángulo blanco. */
class Sampler {
  private cache = new Map<string, { c: HTMLCanvasElement; vp: import("pdfjs-dist").PageViewport }>();

  clear() { this.cache.clear(); }

  private async canvasFor(pageIndex: number) {
    const s = st();
    const pid = s.pageIds[pageIndex];
    const hit = this.cache.get(pid);
    if (hit) return hit;
    const page = await s.pdf!.getPage(pageIndex + 1);
    const viewport = page.getViewport({ scale: 1 });
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.ceil(viewport.width));
    c.height = Math.max(1, Math.ceil(viewport.height));
    await page.render({
      canvas: c,
      canvasContext: c.getContext("2d", { willReadFrequently: true })!,
      viewport,
    }).promise;
    const rec = { c, vp: viewport };
    this.cache.set(pid, rec);
    if (this.cache.size > 4) this.cache.delete(this.cache.keys().next().value!);
    return rec;
  }

  async bgColor(pageIndex: number, rect: { x: number; y: number; w: number; h: number }) {
    try {
      const { c, vp } = await this.canvasFor(pageIndex);
      const ctx = c.getContext("2d", { willReadFrequently: true })!;
      const probes: Array<[number, number]> = [
        [rect.x - 5, rect.y + 4], [rect.x + rect.w + 5, rect.y + 4],
        [rect.x - 5, rect.y - rect.h - 4], [rect.x + rect.w + 5, rect.y - rect.h - 4],
        [rect.x + rect.w / 2, rect.y + 5], [rect.x + rect.w / 2, rect.y - rect.h - 5],
      ];
      const seen: Record<string, number> = {};
      probes.forEach(([px, py]) => {
        const [vx, vy] = vp.convertToViewportPoint(px, py);
        const X = Math.round(vx), Y = Math.round(vy);
        if (X < 0 || Y < 0 || X >= c.width || Y >= c.height) return;
        const d = ctx.getImageData(X, Y, 1, 1).data;
        const k = `${d[0]},${d[1]},${d[2]}`;
        seen[k] = (seen[k] ?? 0) + 1;
      });
      const keys = Object.keys(seen);
      if (!keys.length) return "#ffffff";
      const best = keys.sort((a, b) => seen[b] - seen[a])[0].split(",").map(Number);
      return "#" + best.map((n) => n.toString(16).padStart(2, "0")).join("");
    } catch {
      return "#ffffff";
    }
  }
}
export const sampler = new Sampler();

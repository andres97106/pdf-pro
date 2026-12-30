import { tr } from "@/i18n";
import { st } from "@/store/useStore";
import { objectService } from "./objectService";
import { setSt } from "@/store/useStore";
import { toast } from "@/ui/toast";
import { imageSize } from "@/utils/fileUtils";
import type { ImageObj } from "@/types";

/** Recorta los márgenes transparentes para que la firma no quede diminuta
 *  dentro de un lienzo enorme. */
export function trimCanvas(canvas: HTMLCanvasElement): string | null {
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const { width, height } = canvas;
  if (!width || !height) return null;
  const d = ctx.getImageData(0, 0, width, height).data;
  let x0 = width, y0 = height, x1 = 0, y1 = 0, found = false;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (d[(y * width + x) * 4 + 3] > 12) {
        found = true;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
    }
  }
  if (!found) return null;
  const pad = 8;
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad);
  x1 = Math.min(width - 1, x1 + pad); y1 = Math.min(height - 1, y1 + pad);
  const out = document.createElement("canvas");
  out.width = x1 - x0 + 1;
  out.height = y1 - y0 + 1;
  out.getContext("2d")!.drawImage(canvas, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return out.toDataURL("image/png");
}

export function signatureFromText(text: string, font: string, color: string): string | null {
  const probe = document.createElement("canvas").getContext("2d")!;
  const size = 96;
  probe.font = `${size}px ${font}`;
  const c = document.createElement("canvas");
  c.width = Math.ceil(probe.measureText(text).width) + 40;
  c.height = Math.ceil(size * 1.7);
  const ctx = c.getContext("2d")!;
  ctx.font = `${size}px ${font}`;
  ctx.fillStyle = color;
  ctx.textBaseline = "middle";
  ctx.fillText(text, 20, c.height / 2);
  return trimCanvas(c);
}

export function signatureFromImage(url: string, removeWhite: boolean): Promise<string | null> {
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => {
      const c = document.createElement("canvas");
      c.width = im.naturalWidth;
      c.height = im.naturalHeight;
      const ctx = c.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(im, 0, 0);
      if (removeWhite) {
        const img = ctx.getImageData(0, 0, c.width, c.height);
        const p = img.data;
        for (let i = 0; i < p.length; i += 4) {
          if (p[i] > 225 && p[i + 1] > 225 && p[i + 2] > 225) p[i + 3] = 0;
        }
        ctx.putImageData(img, 0, 0);
      }
      res(trimCanvas(c));
    };
    im.onerror = () => { toast.error(tr("No se pudo leer la imagen de firma.")); res(null); };
    im.src = url;
  });
}

/** Coloca la firma como objeto imagen movible y redimensionable. */
export async function placeSignature(dataUrl: string) {
  const dims = await imageSize(dataUrl);
  const page = await st().pdf!.getPage(st().cur + 1);
  const vp = page.getViewport({ scale: 1 });
  const w = Math.min(190, vp.width * 0.4);
  const h = (w * dims.h) / dims.w;
  objectService.add<ImageObj>({
    type: "image", x: vp.width * 0.55, y: vp.height * 0.18 + h, w, h,
    data: dataUrl.split(",")[1], mime: "image/png", opacity: 1,
  }, tr("Firma colocada"));
  setSt({ tool: "select" });
  toast.ok(tr("Firma insertada. Arrástrala a su sitio y ajusta el tamaño desde la esquina."));
}

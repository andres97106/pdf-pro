import { tr } from "@/i18n";

export const readBytes = async (f: File): Promise<Uint8Array> =>
  new Uint8Array(await f.arrayBuffer());

export function toBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + 0x8000)));
  }
  return btoa(bin);
}

export const fromBase64 = (b64: string): Uint8Array =>
  Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

/** Descarga en el equipo del usuario. Nada se sube a ningún servidor. */
export function download(bytes: Uint8Array, filename: string, mime = "application/pdf") {
  const buf = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(buf).set(bytes);
  const url = URL.createObjectURL(new Blob([buf], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  try { a.click(); } catch { window.open(url, "_blank"); }
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 4000);
}

export const imageSize = (url: string) =>
  new Promise<{ w: number; h: number }>((res, rej) => {
    const im = new Image();
    im.onload = () => res({ w: im.naturalWidth, h: im.naturalHeight });
    im.onerror = () => rej(new Error(tr("No se pudo leer la imagen.")));
    im.src = url;
  });

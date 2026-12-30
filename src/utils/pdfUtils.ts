import { rgb } from "@cantoo/pdf-lib";

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const uid = () => "o" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const newPid = () => "p" + uid();

export function bytesToSize(n: number | null): string {
  if (n == null) return "—";
  if (n < 1024) return n + " B";
  if (n < 1048576) return (n / 1024).toFixed(1) + " KB";
  return (n / 1048576).toFixed(2) + " MB";
}

export function hexToRgb(h: string) {
  let s = (h || "#000000").replace("#", "");
  if (s.length === 3) s = s.split("").map((c) => c + c).join("");
  const n = parseInt(s, 16) || 0;
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

const SUBS: Record<string, string> = {
  "\u2018": "'", "\u2019": "'", "\u201C": '"', "\u201D": '"',
  "\u2013": "-", "\u2014": "\u2014", "\u2026": "...", "\u00A0": " ",
};

/** Las fuentes estándar del PDF usan WinAnsi. Lo que queda fuera rompería la
 *  exportación, así que se sustituye y se informa al usuario. */
export function sanitize(t: string): { text: string; dropped: boolean } {
  let dropped = false;
  const text = (t || "").split("").map((ch) => {
    const c = ch.codePointAt(0)!;
    if (ch === "\n" || ch === "\t") return ch;
    if (c >= 32 && c <= 126) return ch;
    if (SUBS[ch]) return SUBS[ch];
    if (c >= 160 && c <= 255) return ch;   // Latin-1: acentos y ñ, soportados
    dropped = true;
    return "?";
  }).join("");
  return { text, dropped };
}

export const baseName = (n: string) => (n || "documento.pdf").replace(/\.pdf$/i, "");

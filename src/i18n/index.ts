import { useSyncExternalStore } from "react";
import { en } from "./en";

export type Lang = "es" | "en";
export type TextKey = keyof typeof en;

const STORAGE_KEY = "pdf-pro-lang";
const subs = new Set<() => void>();

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "es" || saved === "en") return saved;
  } catch { /* almacenamiento bloqueado: se usa el idioma del navegador */ }
  return navigator.language.toLowerCase().startsWith("es") ? "es" : "en";
}

let lang: Lang = initialLang();

/** Devuelve el texto en el idioma activo. Llámala al dibujar o al ejecutar la
 *  acción, nunca al cargar el módulo: ahí el idioma quedaría congelado. */
export function tr(key: TextKey, ...values: Array<string | number>): string {
  const text: string = lang === "en" ? en[key] : key;
  return text.replace(/\{(\d+)\}/g, (match, i: string) => String(values[Number(i)] ?? match));
}

function applyToPage() {
  document.documentElement.lang = lang;
  document.title = tr("PDF Pro — Editor de documentos");
}
applyToPage();

export function setLang(next: Lang) {
  lang = next;
  try { localStorage.setItem(STORAGE_KEY, next); } catch { /* solo dura esta visita */ }
  applyToPage();
  subs.forEach((f) => f());
}

export const useLang = () =>
  useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => lang);

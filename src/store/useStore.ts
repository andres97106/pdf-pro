import { create } from "zustand";
import type {
  FindMatch, FitMode, PdfObject, RedactRect, Snapshot, StyleState, TabId, ToolId,
} from "@/types";
import type { PDFDocumentProxy, PageViewport } from "pdfjs-dist";

/** Estado central de la aplicación (sección 21 del brief).
 *  Una sola fuente de verdad: los servicios leen y escriben aquí, los
 *  componentes sólo se suscriben a lo que necesitan. */
export interface AppState {
  // documento
  bytes: Uint8Array | null;
  origBytes: Uint8Array | null;
  name: string;
  size: number;
  pdf: PDFDocumentProxy | null;
  /** id estable por página: sobrevive a reordenar, duplicar e insertar */
  pageIds: string[];
  rot: Record<string, number>;
  objects: Record<string, PdfObject[]>;
  redactions: Record<string, RedactRect[]>;

  // vista
  cur: number;
  zoom: number;
  fitMode: FitMode;
  vp: PageViewport | null;
  /** fuerza el repintado de la capa superpuesta sin clonar los objetos */
  overlayTick: number;

  // interacción
  sel: Set<number>;
  selObj: string | null;
  tool: ToolId;
  tab: TabId;
  style: StyleState;

  // buscar
  find: {
    open: boolean; query: string; matches: FindMatch[]; idx: number;
    caseSensitive: boolean; replaceOpen: boolean;
  };

  // historial
  history: Snapshot[];
  histIdx: number;
  dirty: boolean;

  // ui
  busy: string | null;
  coverWarned: boolean;

  set: (p: Partial<AppState>) => void;
  patchFind: (p: Partial<AppState["find"]>) => void;
  bump: () => void;
}

export const useStore = create<AppState>((set) => ({
  bytes: null, origBytes: null, name: "", size: 0, pdf: null,
  pageIds: [], rot: {}, objects: {}, redactions: {},
  cur: 0, zoom: 1, fitMode: "width", vp: null, overlayTick: 0,
  sel: new Set<number>(), selObj: null, tool: "select", tab: "edit",
  style: {
    color: "#d21f4d", stroke: 2, opacity: 1, font: "Helvetica", size: 14,
    bold: false, italic: false, underline: false, align: "left", textColor: "#111111",
  },
  find: { open: false, query: "", matches: [], idx: -1, caseSensitive: false, replaceOpen: false },
  history: [], histIdx: -1, dirty: false,
  busy: null, coverWarned: false,

  set: (p) => set(p),
  patchFind: (p) => set((s) => ({ find: { ...s.find, ...p } })),
  bump: () => set((s) => ({ overlayTick: s.overlayTick + 1 })),
}));

/** Acceso imperativo para los servicios, que viven fuera de React. */
export const st = () => useStore.getState();
export const setSt = (p: Partial<AppState>) => useStore.setState(p);

export const curPid = () => st().pageIds[st().cur];
export const objectsOf = (pid: string): PdfObject[] => {
  const s = st();
  if (!s.objects[pid]) s.objects[pid] = [];
  return s.objects[pid];
};
export const marksOf = (pid: string): RedactRect[] => {
  const s = st();
  if (!s.redactions[pid]) s.redactions[pid] = [];
  return s.redactions[pid];
};

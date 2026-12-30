/** Modelo de datos de PDF Pro.
 *
 *  Convención de coordenadas, válida en TODO el proyecto:
 *  los objetos se guardan en espacio de usuario del PDF (puntos, origen abajo
 *  a la izquierda) y `y` es siempre el borde SUPERIOR de la caja. La conversión
 *  a píxeles de pantalla la hace el viewport de pdf.js, que ya incluye zoom y
 *  rotación de la página.
 */

export type ToolId =
  | "select" | "text" | "note" | "highlight" | "underline" | "strike"
  | "line" | "arrow" | "rect" | "ellipse" | "ink" | "edittext" | "redact";

export type FontId = "Helvetica" | "Times" | "Courier";
export type Align = "left" | "center" | "right";

export interface BaseObj {
  id: string;
  opacity: number;
}
/** Caja: x/y (y = borde superior), ancho y alto. */
export interface BoxObj extends BaseObj { x: number; y: number; w: number; h: number }
/** Segmento entre dos puntos. */
export interface SegObj extends BaseObj { x1: number; y1: number; x2: number; y2: number; color: string; stroke: number }

export interface TextObj extends BoxObj {
  type: "text";
  text: string;
  font: FontId;
  size: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  align: Align;
  textColor: string;
}
export interface ImageObj extends BoxObj {
  type: "image";
  /** contenido en base64, sin el prefijo data: */
  data: string;
  mime: "image/png" | "image/jpeg";
}
export interface NoteObj extends BoxObj { type: "note"; text: string; color: string }
/** Rectángulo opaco que oculta texto original. No lo borra: sólo lo cubre. */
export interface CoverObj extends BoxObj { type: "cover"; color: string }
export interface ShapeObj extends BoxObj {
  type: "rect" | "ellipse" | "highlight";
  color: string;
  stroke: number;
}
export interface LineObj extends SegObj { type: "line" | "arrow" | "underline" | "strike" }
export interface InkObj extends BaseObj {
  type: "ink";
  pts: Array<[number, number]>;
  color: string;
  stroke: number;
}

export type PdfObject = TextObj | ImageObj | NoteObj | CoverObj | ShapeObj | LineObj | InkObj;

export const isBox = (o: PdfObject): o is TextObj | ImageObj | NoteObj | CoverObj | ShapeObj =>
  "w" in o && "h" in o;
export const isSeg = (o: PdfObject): o is LineObj => "x1" in o;

/** Zona marcada para redacción; se aplica rasterizando la página. */
export interface RedactRect { x: number; y: number; w: number; h: number }

/** Fragmento de texto leído del PDF con pdf.js. */
export interface TextFragment {
  str: string;
  x: number;
  /** línea base */
  y: number;
  w: number;
  size: number;
  family: string;
  fontName: string;
}

export interface FindMatch {
  page: number;
  rects: RedactRect[];
  x: number; y: number; w: number; h: number;
}

export interface StyleState {
  color: string;
  stroke: number;
  opacity: number;
  font: FontId;
  size: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  align: Align;
  textColor: string;
}

export type TabId = "edit" | "org" | "ann" | "adv";
export type FitMode = "width" | "page" | "custom";

/** Instantánea completa para deshacer/rehacer. */
export interface Snapshot {
  label: string;
  bytes: Uint8Array;
  pageIds: string[];
  rot: Record<string, number>;
  objects: Record<string, PdfObject[]>;
  redactions: Record<string, RedactRect[]>;
  cur: number;
}

import { inflateSync } from "node:zlib";
import { PDFDocument, PDFRawStream } from "@cantoo/pdf-lib";

/** Cuenta los objetos del archivo que contienen un texto, incluidos los que
 *  ninguna página usa. */
export async function restos(bytes, aguja) {
  const doc = await PDFDocument.load(bytes);
  const hex = Buffer.from(aguja).toString("hex").toUpperCase();
  return doc.context.enumerateIndirectObjects().filter(([, o]) => {
    if (!(o instanceof PDFRawStream)) return o.toString().includes(aguja);
    let datos = Buffer.from(o.contents);
    try { datos = inflateSync(datos); } catch { /* no está comprimido con Flate */ }
    const t = datos.toString("latin1");
    return t.includes(aguja) || t.toUpperCase().includes(hex);
  }).length;
}

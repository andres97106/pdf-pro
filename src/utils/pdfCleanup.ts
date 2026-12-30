import {
  PDFArray, PDFDict, PDFName, PDFRef, PDFStream, type PDFDocument, type PDFObject,
} from "@cantoo/pdf-lib";

/** pdf-lib escribe TODOS los objetos del documento, también los que ya no usa
 *  ninguna página. Sin esta limpieza, el texto de una página eliminada o
 *  redactada no se ve, pero sigue dentro del archivo y se puede recuperar. */

const PAGE_CONTENT = ["Contents", "Resources", "Annots", "Thumb", "Metadata", "PieceInfo", "B", "AA"];

/** Quita una página y la desconecta de su contenido, por si un marcador o un
 *  enlace del documento todavía apunta a ella. */
export function removePageForGood(doc: PDFDocument, index: number) {
  const { node } = doc.getPage(index);
  doc.removePage(index);
  PAGE_CONTENT.forEach((key) => node.delete(PDFName.of(key)));
}

/** Los campos de formulario, la estructura de accesibilidad y los metadatos
 *  pueden repetir el texto de la página. Al redactar hay que quitarlos. */
export function dropTextCopies(doc: PDFDocument) {
  ["AcroForm", "StructTreeRoot", "MarkInfo", "Metadata"].forEach((key) => doc.catalog.delete(PDFName.of(key)));
}

/** Borra los objetos a los que no se llega desde la raíz del documento. */
export async function pruneOrphans(doc: PDFDocument) {
  await doc.flush();   // las fuentes e imágenes nuevas se escriben aquí
  const { context } = doc;
  const reachable = new Set<PDFRef>();
  const pending: Array<PDFObject | undefined> = Object.values(context.trailerInfo);
  while (pending.length) {
    const obj = pending.pop();
    if (obj instanceof PDFRef) {
      if (reachable.has(obj)) continue;
      reachable.add(obj);
      pending.push(context.lookup(obj));
    } else if (obj instanceof PDFDict) {
      obj.entries().forEach(([, value]) => pending.push(value));
    } else if (obj instanceof PDFArray) {
      pending.push(...obj.asArray());
    } else if (obj instanceof PDFStream) {
      pending.push(obj.dict);
    }
  }
  context.enumerateIndirectObjects().forEach(([ref]) => { if (!reachable.has(ref)) context.delete(ref); });
}

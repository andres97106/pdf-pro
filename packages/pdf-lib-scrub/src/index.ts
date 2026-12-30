/**
 * pdf-lib writes every object it holds, including the ones no page uses any
 * more. Text from a removed page is no longer visible, but it stays inside the
 * saved file. These helpers remove it.
 *
 * Objects are recognized by shape, not with `instanceof`, so the same code works
 * with `pdf-lib`, its forks and several copies loaded at once.
 */

/** The part of a pdf-lib `PDFDocument` this package uses. */
export interface ScrubbableDocument {
  flush(): Promise<unknown>;
  getPage(index: number): { node: unknown };
  removePage(index: number): void;
  readonly catalog: unknown;
  readonly context: unknown;
}

interface Dict { entries(): Array<[unknown, unknown]>; delete(key: unknown): boolean }
interface List { asArray(): unknown[] }
interface Stream { dict: unknown }
interface Context {
  trailerInfo: Record<string, unknown>;
  lookup(ref: unknown): unknown;
  delete(ref: unknown): boolean;
  enumerateIndirectObjects(): Array<[unknown, unknown]>;
}

const has = <T extends object>(value: unknown, ...names: string[]): value is T =>
  typeof value === "object" && value !== null && names.every((name) => name in value);

function deleteKeys(target: unknown, names: string[]) {
  const dict = target as Dict;
  for (const [key] of dict.entries()) {
    if (names.includes(String(key).replace(/^\//, ""))) dict.delete(key);
  }
}

/**
 * Deletes the objects that cannot be reached from the document root.
 * Call it right before `save()`. Returns how many objects were deleted.
 */
export async function pruneOrphans(doc: ScrubbableDocument): Promise<number> {
  await doc.flush(); // embedded fonts, images and pages are written here
  const context = doc.context as Context;
  const reachable = new Set<unknown>();
  const pending: unknown[] = Object.values(context.trailerInfo);

  while (pending.length) {
    const object = pending.pop();
    if (has(object, "objectNumber", "generationNumber")) {
      if (reachable.has(object)) continue;
      reachable.add(object);
      pending.push(context.lookup(object));
    } else if (has<List>(object, "asArray")) {
      for (const item of object.asArray()) pending.push(item);
    } else if (has<Dict>(object, "entries", "delete")) {
      for (const [, value] of object.entries()) pending.push(value);
    } else if (has<Stream>(object, "dict")) {
      pending.push(object.dict);
    }
  }

  let deleted = 0;
  for (const [ref] of context.enumerateIndirectObjects()) {
    if (!reachable.has(ref) && context.delete(ref)) deleted++;
  }
  return deleted;
}

/**
 * Removes a page and disconnects it from its content, in case a bookmark, link
 * or form field still points to it. The content itself is deleted by
 * `pruneOrphans`, unless another page uses it too.
 */
export function removePageForGood(doc: ScrubbableDocument, index: number): void {
  const { node } = doc.getPage(index);
  doc.removePage(index);
  deleteKeys(node, ["Contents", "Resources", "Annots", "Thumb", "Metadata", "PieceInfo", "B", "AA"]);
}

/**
 * Removes the document-wide structures that can repeat the text of a page: form
 * fields, accessibility structure and XMP metadata. This affects every page:
 * forms stop being fillable and the file stops being a tagged PDF.
 */
export function dropTextCopies(doc: ScrubbableDocument): void {
  deleteKeys(doc.catalog, ["AcroForm", "StructTreeRoot", "MarkInfo", "Metadata"]);
}

import assert from "node:assert/strict";
import { test } from "node:test";
import { inflateSync } from "node:zlib";
import * as original from "pdf-lib";
import * as cantoo from "@cantoo/pdf-lib";
import { dropTextCopies, pruneOrphans, removePageForGood } from "../dist/index.js";

const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

for (const [name, lib] of [["pdf-lib", original], ["@cantoo/pdf-lib", cantoo]]) {
  const { PDFDocument, PDFName, PDFRawStream, PDFString, StandardFonts } = lib;

  const sample = async (prepare = () => {}) => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    for (const text of ["SECRET-ONE", "PUBLIC-TWO"]) doc.addPage().drawText(text, { font });
    await prepare(doc);
    return PDFDocument.load(await doc.save());
  };

  /** Objects holding the text, including those no page uses. */
  const traces = async (bytes, text) => {
    const doc = await PDFDocument.load(bytes);
    const hex = Buffer.from(text).toString("hex").toUpperCase();
    return doc.context.enumerateIndirectObjects().filter(([, object]) => {
      if (!(object instanceof PDFRawStream)) return object.toString().includes(text);
      let data = Buffer.from(object.contents);
      try { data = inflateSync(data); } catch { /* not Flate */ }
      const content = data.toString("latin1");
      return content.includes(text) || content.toUpperCase().includes(hex);
    }).length;
  };

  test(`${name}: plain removePage leaves the text in the file`, async () => {
    const doc = await sample();
    doc.removePage(0);
    assert.ok(await traces(await doc.save(), "SECRET-ONE") > 0);
  });

  test(`${name}: the removed page is gone and the other one stays`, async () => {
    const doc = await sample();
    removePageForGood(doc, 0);
    assert.ok(await pruneOrphans(doc) > 0);
    const bytes = await doc.save();
    assert.equal(await traces(bytes, "SECRET-ONE"), 0);
    assert.equal(await traces(bytes, "PUBLIC-TWO"), 1);
    assert.equal((await PDFDocument.load(bytes)).getPageCount(), 1);
  });

  test(`${name}: a bookmark to the removed page does not keep its content`, async () => {
    const doc = await sample((d) => {
      const { context } = d;
      const root = context.nextRef();
      const item = context.register(context.obj({
        Title: PDFString.of("First"), Parent: root, Dest: [d.getPage(0).ref, "Fit"],
      }));
      context.assign(root, context.obj({ Type: "Outlines", First: item, Last: item, Count: 1 }));
      d.catalog.set(PDFName.of("Outlines"), root);
    });
    removePageForGood(doc, 0);
    await pruneOrphans(doc);
    assert.equal(await traces(await doc.save(), "SECRET-ONE"), 0);
  });

  test(`${name}: form values are removed with dropTextCopies`, async () => {
    const doc = await sample((d) => {
      const field = d.getForm().createTextField("person");
      field.setText("FORM-SECRET");
      field.addToPage(d.getPage(0));
    });
    removePageForGood(doc, 0);
    dropTextCopies(doc);
    await pruneOrphans(doc);
    assert.equal(await traces(await doc.save(), "FORM-SECRET"), 0);
  });

  test(`${name}: new images and fonts survive, and a clean file is left alone`, async () => {
    const doc = await sample();
    const image = await doc.embedPng(PNG);
    const font = await doc.embedFont(StandardFonts.Courier);
    const page = doc.insertPage(0);
    page.drawImage(image, { x: 0, y: 0, width: 50, height: 50 });
    page.drawText("NEW-TEXT", { font });
    await pruneOrphans(doc);
    // Without object streams there are no container objects to prune on reload.
    const again = await PDFDocument.load(await doc.save({ useObjectStreams: false }));
    const resources = again.getPage(0).node.Resources();
    assert.equal(resources.lookup(PDFName.of("XObject")).keys().length, 1);
    assert.equal(resources.lookup(PDFName.of("Font")).keys().length, 1);
    assert.equal(await pruneOrphans(again), 0);
  });
}

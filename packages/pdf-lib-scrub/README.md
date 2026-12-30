# pdf-lib-scrub

Really delete removed pages and unused objects from PDFs made with [pdf-lib](https://github.com/Hopding/pdf-lib).

`removePage()` takes a page out of the page list, but pdf-lib still writes its content to the file ([pdf-lib#1588](https://github.com/Hopding/pdf-lib/issues/1588)). Nobody sees the text in a reader, yet anyone who inspects the file can recover it. It also keeps the file larger than it should be.

No dependencies. Works with `pdf-lib` 1.17 and `@cantoo/pdf-lib` 2, in Node.js and the browser.

## Install

It is not on npm yet. Copy [`src/index.ts`](src/index.ts) into your project: it is a single file with no dependencies.

## Delete a page

```js
import { PDFDocument } from "pdf-lib";
import { pruneOrphans, removePageForGood } from "./pdf-lib-scrub";

const doc = await PDFDocument.load(bytes);
removePageForGood(doc, 0);
await pruneOrphans(doc); // right before save()
const clean = await doc.save();
```

## Redact a page

Drawing a black box does not delete the text under it. Replace the page with an image that already has the black areas, then clean up:

```js
import { dropTextCopies, pruneOrphans, removePageForGood } from "./pdf-lib-scrub";

const image = await doc.embedPng(redactedPagePng); // you render this, for example with pdf.js
const { width, height } = doc.getPage(0).getSize();
doc.insertPage(0, [width, height]).drawImage(image, { x: 0, y: 0, width, height });

removePageForGood(doc, 1); // the original page
dropTextCopies(doc);
await pruneOrphans(doc);
```

## API

| Function | What it does |
|---|---|
| `removePageForGood(doc, index)` | Removes a page and disconnects it from its content, even if a bookmark or link still points to it |
| `pruneOrphans(doc)` | Deletes every object that cannot be reached from the document root. Returns how many it deleted |
| `dropTextCopies(doc)` | Removes form fields, accessibility structure and XMP metadata from the **whole document**, because they can repeat page text |

## What it does not do

- It does not find or cover sensitive text. You decide what to remove.
- It does not touch the title, other document properties, bookmarks or attachments. Check them yourself.
- Content shared with a page you keep stays in the file.
- After `removePageForGood` alone, form fields and accessibility structure can still hold text from that page. Use `dropTextCopies` too if the content is sensitive.
- Do not reuse a page object after passing it to `removePageForGood`. To move a page, copy it first.

It has no independent security audit. For sensitive documents, check the result with another tool before sharing it.

## License

MIT. Built for [PDF Pro](https://github.com/andres97106/pdf-pro).

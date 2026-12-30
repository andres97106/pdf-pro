# PDF Pro

[![Tests](https://github.com/andres97106/pdf-pro/actions/workflows/pruebas.yml/badge.svg)](https://github.com/andres97106/pdf-pro/actions/workflows/pruebas.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**English** · [Español](README.es.md)

A PDF editor that runs entirely in your browser. Your documents are never uploaded to a server.

**[Try the live demo](https://andres97106.github.io/pdf-pro/)** – no install, no account. The interface is available in English and Spanish.

![Redacting personal data in PDF Pro](docs/img/demo.gif)

## Redaction that removes the content

Drawing a black box over text does not delete it. Even after a page is replaced, [pdf-lib](https://github.com/Hopding/pdf-lib) writes objects that no page uses any more, so the original text can stay hidden inside the saved file. PDF Pro had this bug until 2.0.1.

Now it:

1. turns the redacted page into an image, with the black areas burned into the pixels
2. disconnects the original page from its content
3. deletes every object that can no longer be reached from the document root
4. removes form fields, accessibility structure and XMP metadata from the whole document, because they can repeat the text

An [automated test](tests/app.mjs) redacts a file in a real browser, then searches the objects inside the saved PDF for the removed text. The cleanup code is a small package you can use in your own project: [`pdf-lib-scrub`](packages/pdf-lib-scrub).

Check the title, bookmarks and attachments yourself: redaction does not touch them.

## Features

- **Pages:** insert, delete, reorder, duplicate, rotate, replace, extract, merge and split
- **Editing:** add text and images, annotate, edit existing text, find and replace
- **Scans:** OCR in 6 languages, image compression
- **Security:** permanent redaction, AES-256 encryption, visual signatures
- **Conversion:** PDF to JPG or PNG, and images to PDF

![PDF Pro editor](docs/img/editor.png)

## Run it locally

You need [Node.js](https://nodejs.org) 22.

```bash
git clone https://github.com/andres97106/pdf-pro.git
cd pdf-pro
npm install
npm run dev
```

Prefer a single file? Download [`archivo-unico/pdf-pro.html`](archivo-unico/pdf-pro.html) and open it in Chrome or Edge. It also exports to Word, Excel, CSV, HTML, Markdown and plain text. This version is only in Spanish. It downloads its libraries from public CDNs, so it needs a connection.

## What goes over the network

| Version | Downloads | Your documents |
|---|---|---|
| Live demo | The app from GitHub Pages; the OCR engine and languages from a CDN, only if you use OCR | Stay in the browser |
| Local version | The OCR engine and languages, only if you use OCR | Stay in the browser |
| Single file | Its libraries from cdnjs and jsDelivr | Stay in the browser |

## Known limits

- Editing or replacing existing text covers the original; it does not delete it. Use redaction for sensitive data.
- Signatures are visual, not certified digital signatures.
- Redacted pages lose their selectable text.
- Characters outside Latin-1 are exported as `?`.
- Built for Chrome and Edge on Windows.

## Tests

```bash
npx playwright install chromium   # first time only
npm test
```

The tests drive the app in a real browser and inspect the downloaded files. They cover page operations, undo, redaction, encryption and the language switch. OCR, signatures, compression and Office export are not covered yet.

## Contributing

Bug reports and pull requests are welcome in English or Spanish. See [CONTRIBUTING.md](CONTRIBUTING.md) and the [roadmap](docs/HOJA-DE-RUTA.md) (both in Spanish). Please never attach real or confidential documents. Report vulnerabilities as described in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE). Third-party components keep their own licenses, listed in [THIRD_PARTY.md](THIRD_PARTY.md). PDF Pro is an independent project, not affiliated with Adobe.

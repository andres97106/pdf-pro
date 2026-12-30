// Comprueba las librerías de PDF con los mismos parámetros que usan los servicios.
import { PDFDocument, StandardFonts, rgb, degrees } from "@cantoo/pdf-lib";
import createQpdf from "@neslinesli93/qpdf-wasm";
import path from "node:path";

let pass = 0, fail = 0;
const ok = (c, m) => { c ? (pass++, console.log("  ✓ " + m)) : (fail++, console.log("  ✗ FALLA: " + m)); };
const load = (b, password) => PDFDocument.load(b, { updateMetadata: false, password });

async function base(n = 3, label = "P") {
  const d = await PDFDocument.create();
  const f = await d.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < n; i++) {
    const p = d.addPage([595, 842]);
    p.drawText(`${label}${i + 1} CONFIDENCIAL 12345`, { x: 60, y: 700, size: 16, font: f });
  }
  return d.save({ useObjectStreams: false });
}

console.log("\n[1] Operaciones de página (pageService)");
{
  const d = await load(await base(10));
  [7, 4, 1].forEach((i) => d.removePage(i));
  const [dup] = await d.copyPages(d, [0]);
  d.insertPage(1, dup);
  const [mv] = await d.copyPages(d, [0]);
  d.insertPage(4, mv); d.removePage(0);
  d.getPages()[2].setRotation(degrees(90));
  const out = await d.save({ useObjectStreams: false });
  const r = await load(out);
  ok(r.getPageCount() === 8, `borrar 3 + duplicar 1 + mover + rotar → ${r.getPageCount()} páginas`);
  ok(r.getPages()[2].getRotation().angle === 90, "la rotación persiste en el archivo");
}

console.log("\n[2] Aplanado con acentos (exportService)");
{
  const d = await load(await base(1));
  const f = await d.embedFont(StandardFonts.HelveticaBold);
  d.getPages()[0].drawText("Añadido: acción, ñandú, íóú", { x: 60, y: 500, size: 14, font: f, color: rgb(.1,.1,.1) });
  const bytes = await d.save();
  ok(bytes.length > 1000 && Buffer.from(bytes.slice(0,5)).toString() === "%PDF-", "exporta acentos y ñ sin romperse");
}

console.log("\n[3] Capa OCR invisible (ocrService)");
{
  const d = await PDFDocument.create();
  const f = await d.embedFont(StandardFonts.Helvetica);
  const p = d.addPage([595, 842]);
  const words = [
    { text: "RESOLUCION", x: 60, y: 700, w: 120, h: 16 },
    { text: "0457", x: 190, y: 700, w: 34, h: 16 },
  ];
  words.forEach((wd) => {
    const unit = f.widthOfTextAtSize(wd.text, 1) || 1;
    const size = Math.max(1, Math.min(wd.h * 0.92, wd.w / unit));
    p.drawText(wd.text, { x: wd.x, y: wd.y + wd.h * 0.16, size, font: f, opacity: 0 });
    ok(f.widthOfTextAtSize(wd.text, size) <= wd.w + 0.5, `"${wd.text}" cabe en su caja`);
  });
}

console.log("\n[4] Cifrado AES-256 y descifrado (cryptoService)");
{
  const q = await createQpdf({ locateFile: () => path.resolve("node_modules/@neslinesli93/qpdf-wasm/dist/qpdf.wasm") });
  q.FS.writeFile("/in.pdf", await base(2));
  const code = q.callMain(["--encrypt","claveUsuario","claveDuena","256","--print=full","--modify=none","--extract=n","--","/in.pdf","/out.pdf"]);
  ok(code === 0 || code === 3, `qpdf cifra sin error (código ${code})`);
  const enc = q.FS.readFile("/out.pdf");

  let blocked = false;
  try { await load(enc); } catch { blocked = true; }
  ok(blocked, "sin contraseña, pdf-lib rechaza el documento");
  const opened = await load(enc, "claveUsuario");
  ok(opened.getPageCount() === 2, "con la contraseña correcta se abre y se puede editar");
  let rejected = false;
  try { await load(enc, "incorrecta"); } catch { rejected = true; }
  ok(rejected, "una contraseña equivocada se rechaza");

  q.FS.writeFile("/e.pdf", enc);
  const c2 = q.callMain(["--decrypt","--password=claveUsuario","--","/e.pdf","/d.pdf"]);
  ok(c2 === 0 || c2 === 3, "quitar la protección funciona");
}

console.log(`\n──────────\n${pass} correctas, ${fail} fallidas\n`);
if (fail) process.exit(1);

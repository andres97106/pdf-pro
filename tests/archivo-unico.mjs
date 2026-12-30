// Prueba la redacción en archivo-unico/pdf-pro.html.
// Esa versión descarga pdf.js y pdf-lib de cdnjs: solo se permite esa conexión.
// Sin internet, UNICO_LIBS puede apuntar a una carpeta con ambos paquetes.
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { PDFDocument, StandardFonts } from "@cantoo/pdf-lib";
import { chromium } from "playwright";
import { restos } from "./restos.mjs";

const comprobar = (cond, msg) => {
  if (!cond) throw new Error("FALLA: " + msg);
  console.log("  ✓ " + msg);
};
const CDN = "https://cdnjs.cloudflare.com/ajax/libs/";
const locales = process.env.UNICO_LIBS;

const doc = await PDFDocument.create();
const fuente = await doc.embedFont(StandardFonts.Helvetica);
for (const n of [1, 2]) doc.addPage([595, 842]).drawText(`Hoja ${n} SECRETO`, { x: 60, y: 700, size: 24, font: fuente });
const muestra = Buffer.from(await doc.save());

const navegador = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
try {
  const p = await navegador.newPage({ viewport: { width: 1440, height: 900 } });
  const externas = [];
  const errores = [];
  p.on("pageerror", (e) => errores.push(e.message));
  await p.route(/^https?:/, async (r) => {
    const url = r.request().url();
    if (!url.startsWith(CDN)) { externas.push(url); return r.abort(); }
    if (!locales) return r.continue();
    const archivo = url.split("/").pop();
    const ruta = join(locales, archivo.startsWith("pdf-lib") ? "pdf-lib/dist" : "pdfjs-dist/build", archivo);
    return r.fulfill({ body: await readFile(ruta), contentType: "text/javascript", headers: { "access-control-allow-origin": "*" } });
  });
  await p.goto(pathToFileURL(resolve(process.argv[2] ?? "archivo-unico/pdf-pro.html")).href);
  await p.locator("input[type=file]").first().setInputFiles({ name: "muestra.pdf", mimeType: "application/pdf", buffer: muestra });
  await p.getByText("Pág. 2").first().waitFor();
  await p.waitForTimeout(1500);

  const menu = async (nombre, opcion) => {
    await p.getByText(nombre, { exact: true }).first().click();
    await p.getByText(opcion, { exact: true }).first().click();
  };
  await menu("Seguridad", "Marcar zona para redactar");
  const lienzos = await p.locator("canvas").all();
  let hoja = null;
  for (const c of lienzos) {
    const caja = await c.boundingBox();
    if (caja && (!hoja || caja.width > hoja.width)) hoja = caja;
  }
  await p.mouse.move(hoja.x + 20, hoja.y + 60);
  await p.mouse.down();
  await p.mouse.move(hoja.x + hoja.width - 20, hoja.y + 300, { steps: 8 });
  await p.mouse.up();
  await menu("Seguridad", "Aplicar redacción permanente…");
  await p.getByRole("button", { name: "Redactar permanentemente" }).click();
  await p.getByText("Redacción aplicada. El contenido").waitFor();
  await p.waitForTimeout(500);
  const [d] = await Promise.all([p.waitForEvent("download"), p.keyboard.press("Control+s")]);
  const salida = await readFile(await d.path());

  comprobar((await PDFDocument.load(salida)).getPageCount() === 2, "abre, redacta y descarga el documento");
  comprobar((await restos(salida, "Hoja 2")) > 0, "la otra página conserva su texto");
  comprobar((await restos(salida, "Hoja 1")) === 0, "el contenido redactado no queda oculto dentro del archivo");
  comprobar(!externas.length && !errores.length, "sin errores ni conexiones fuera de cdnjs" + [...externas, ...errores].join(" "));
} finally {
  await navegador.close();
}

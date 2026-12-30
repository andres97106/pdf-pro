// Usa la aplicación compilada en un navegador real y revisa el PDF descargado.
// Falla si hay errores o si el navegador intenta salir a internet.
import { readFile } from "node:fs/promises";
import { PDFDocument, StandardFonts } from "@cantoo/pdf-lib";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { chromium } from "playwright";
import { preview } from "vite";
import { restos } from "./restos.mjs";

const comprobar = (cond, msg) => {
  if (!cond) throw new Error("FALLA: " + msg);
  console.log("  ✓ " + msg);
};

const doc = await PDFDocument.create();
const fuente = await doc.embedFont(StandardFonts.Helvetica);
for (const n of [1, 2, 3]) {
  doc.addPage([595, 842]).drawText(`Hoja ${n} SECRETO`, { x: 60, y: 700, size: 24, font: fuente });
}
const muestra = Buffer.from(await doc.save());

const textoDe = async (bytes) => {
  const pdf = await getDocument({ data: new Uint8Array(bytes), verbosity: 0 }).promise;
  const paginas = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const c = await (await pdf.getPage(i)).getTextContent();
    paginas.push(c.items.map((x) => x.str).join(" ").trim());
  }
  return paginas;
};

const servidor = await preview({ preview: { port: 4179, strictPort: true } });
const origen = "http://localhost:4179";
const navegador = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
try {
  const contexto = await navegador.newContext({ viewport: { width: 1440, height: 900 }, serviceWorkers: "block", locale: "es-CO" });
  const externas = [];
  const errores = [];
  await contexto.route((url) => /^https?:$/.test(url.protocol) && url.origin !== origen, (r) => {
    externas.push(r.request().url());
    return r.abort();
  });
  const p = await contexto.newPage();
  p.on("pageerror", (e) => errores.push(e.message));
  p.on("console", (m) => { if (m.type() === "error") errores.push(m.text()); });

  const menu = async (nombre, opcion) => {
    await p.getByRole("navigation", { name: "Menú principal" }).getByRole("button", { name: nombre, exact: true }).click();
    await p.locator(".menu").getByText(opcion, { exact: true }).click();
  };
  const paginas = (n) => p.waitForFunction((k) => document.querySelectorAll(".thumb").length === k, n);
  const libre = () => p.waitForFunction(() => !document.querySelector(".spin"));
  const guardar = async () => {
    await libre();
    const [d] = await Promise.all([p.waitForEvent("download"), p.keyboard.press("Control+s")]);
    return readFile(await d.path());
  };

  await p.goto(origen);
  const [selector] = await Promise.all([
    p.waitForEvent("filechooser"),
    p.getByRole("button", { name: "Abrir PDF", exact: true }).click(),
  ]);
  await selector.setFiles({ name: "muestra.pdf", mimeType: "application/pdf", buffer: muestra });
  await paginas(3);
  await p.waitForFunction(() => document.querySelectorAll(".thumb img").length === 3);
  comprobar(true, "abre un PDF y dibuja sus 3 miniaturas");

  await menu("Organizar", "Duplicar selección");
  await paginas(4);
  await p.locator(".thumb").nth(3).click();
  await menu("Organizar", "Eliminar selección");
  const confirmar = p.getByRole("button", { name: /^Eliminar/ }).last();
  if (await confirmar.isVisible().catch(() => false)) await confirmar.click();
  await paginas(3);
  let texto = await textoDe(await guardar());
  comprobar(texto.join("|") === "Hoja 1 SECRETO|Hoja 1 SECRETO|Hoja 2 SECRETO", "duplicar y eliminar quedan en el PDF descargado");

  await p.getByRole("button", { name: "Deshacer (Ctrl+Z)" }).click();
  await paginas(4);
  texto = await textoDe(await guardar());
  comprobar(texto.length === 4 && texto[3] === "Hoja 3 SECRETO", "deshacer recupera la página eliminada");

  await p.locator(".thumb").first().click();
  await p.waitForTimeout(500);
  await menu("Seguridad", "Marcar zona para redactar");
  const hoja = await p.locator(".holder").boundingBox();
  await p.mouse.move(hoja.x + 20, hoja.y + 60);
  await p.mouse.down();
  await p.mouse.move(hoja.x + hoja.width - 20, hoja.y + 300, { steps: 8 });
  await p.mouse.up();
  await menu("Seguridad", "Aplicar redacción permanente…");
  await p.getByRole("dialog").getByRole("button").last().click();
  await p.getByText("Redacción aplicada. El contenido").waitFor();
  const redactado = await guardar();
  texto = await textoDe(redactado);
  comprobar(texto[0] === "" && texto[2] === "Hoja 2 SECRETO", "la página redactada queda sin texto y las demás no cambian");
  const antes = await restos(muestra, "Hoja 3");
  comprobar(antes > 0, "el buscador de restos detecta texto en el archivo original");
  comprobar((await restos(redactado, "Hoja 1")) === 1, "el contenido redactado no queda oculto dentro del archivo");

  await menu("Seguridad", "Contraseña y permisos…");
  await p.getByPlaceholder("Para abrir el documento").fill("clave-de-prueba");
  const [cifrado] = await Promise.all([
    p.waitForEvent("download"),
    p.getByRole("button", { name: "Cifrar y descargar" }).click(),
  ]);
  const protegido = await readFile(await cifrado.path());
  const bloqueado = await PDFDocument.load(protegido).then(() => false, () => true);
  const abierto = await PDFDocument.load(protegido, { password: "clave-de-prueba" });
  comprobar(bloqueado && abierto.getPageCount() === 4, "el PDF cifrado solo abre con la contraseña");

  await p.getByRole("button", { name: "Switch to English" }).click();
  await p.getByRole("button", { name: "Undo (Ctrl+Z)" }).waitFor();
  comprobar(await p.locator(".thumb").count() === 4, "cambiar a inglés conserva el documento abierto");
  const ingles = await (await navegador.newContext({ locale: "en-US", serviceWorkers: "block" })).newPage();
  await ingles.goto(origen);
  await ingles.getByText("Open a PDF to get started").waitFor();
  comprobar(await ingles.title() === "PDF Pro — Document editor", "un navegador en inglés abre la interfaz en inglés");

  comprobar(externas.length === 0, "ninguna conexión externa" + (externas.length ? ": " + externas.join(", ") : ""));
  comprobar(errores.length === 0, "ningún error en la consola" + (errores.length ? ": " + errores.join(" | ") : ""));
} finally {
  await navegador.close();
  await new Promise((r) => servidor.httpServer.close(r));
  servidor.httpServer.closeAllConnections?.();
}
process.exit(0);

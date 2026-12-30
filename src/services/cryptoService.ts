import { tr } from "@/i18n";
import wasmUrl from "@neslinesli93/qpdf-wasm/dist/qpdf.wasm?url";
import { setSt, st } from "@/store/useStore";
import { bake } from "./exportService";
import { toast } from "@/ui/toast";
import { download } from "@/utils/fileUtils";
import { baseName } from "@/utils/pdfUtils";

/** Cifrado real con qpdf compilado a WebAssembly.
 *
 *  pdf-lib no cifra. Los forks que decían hacerlo usan RC4-128, roto hoy.
 *  qpdf produce AES-256 (/V 5 /R 6) con contraseñas de usuario y propietario
 *  independientes y máscara de permisos, que es lo correcto. Se carga bajo
 *  demanda: son ~1,3 MB que no tienen por qué pesar en el arranque. */

/** El .d.ts del paquete declara sólo una parte del FS de Emscripten;
 *  éstos son los métodos que realmente usamos. */
interface QpdfFS {
  writeFile: (path: string, data: Uint8Array) => void;
  readFile: (path: string) => Uint8Array;
  unlink: (path: string) => void;
}
type QpdfInstance = Awaited<ReturnType<typeof import("@neslinesli93/qpdf-wasm").default>>;

let instance: QpdfInstance | null = null;

async function qpdf(): Promise<QpdfInstance> {
  if (instance) return instance;
  const { default: factory } = await import("@neslinesli93/qpdf-wasm");
  instance = await factory({ locateFile: () => wasmUrl });
  return instance;
}

async function run(input: Uint8Array, args: (inPath: string, outPath: string) => string[]) {
  const q = await qpdf();
  const fs = q.FS as unknown as QpdfFS;
  const IN = "/in.pdf", OUT = "/out.pdf";
  fs.writeFile(IN, input);
  const code = q.callMain(args(IN, OUT));
  // qpdf devuelve 3 en advertencias recuperables; sólo >3 es error real
  if (code !== 0 && code !== 3) throw new Error(tr("qpdf terminó con código {0}", code));
  const out = fs.readFile(OUT);
  try { fs.unlink(IN); fs.unlink(OUT); } catch { /* noop */ }
  return out;
}

export interface ProtectOptions {
  userPassword: string;
  ownerPassword: string;
  allowPrint: boolean;
  allowModify: boolean;
  allowCopy: boolean;
}

export async function protectPdf(o: ProtectOptions) {
  const s = st();
  if (!s.bytes) return;
  setSt({ busy: tr("Cifrando el documento…") });
  try {
    const source = await bake();
    const args = (IN: string, OUT: string) => [
      "--encrypt", o.userPassword, o.ownerPassword || o.userPassword, "256",
      `--print=${o.allowPrint ? "full" : "none"}`,
      `--modify=${o.allowModify ? "all" : "none"}`,
      `--extract=${o.allowCopy ? "y" : "n"}`,
      "--", IN, OUT,
    ];
    const out = await run(source, args);
    download(out, `${baseName(s.name)}_protegido.pdf`);
    toast.ok(tr("PDF cifrado con AES-256 y descargado. El documento abierto aquí sigue sin cifrar."));
  } catch (e) {
    console.error(e);
    toast.error(tr("No se pudo cifrar: ") + ((e as Error).message ?? e));
  } finally { setSt({ busy: null }); }
}

/** Quita el cifrado de un documento cuya contraseña ya conocemos.
 *  Al abrirlo, PDF Pro ya trabaja sobre una copia descifrada, así que basta
 *  con exportar sin volver a cifrar; qpdf normaliza la estructura. */
export async function removeProtection() {
  const s = st();
  if (!s.bytes) return;
  setSt({ busy: tr("Quitando la protección…") });
  try {
    const out = await run(await bake(), (IN, OUT) => ["--decrypt", "--", IN, OUT]);
    download(out, `${baseName(s.name)}_sin_proteccion.pdf`);
    toast.ok(tr("Se descargó una copia sin cifrado ni restricciones."));
  } catch (e) {
    console.error(e);
    toast.error(tr("No se pudo quitar la protección: ") + ((e as Error).message ?? e));
  } finally { setSt({ busy: null }); }
}

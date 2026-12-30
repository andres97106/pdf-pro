import { tr } from "@/i18n";
import { openDialog } from "./DialogHost";

const cancel = () => ({ label: tr("Cancelar"), value: null });

/** Diálogos reutilizables. Los textos largos explican límites técnicos reales;
 *  están aquí y no en los servicios para que se puedan revisar de un vistazo. */
export const dialog = {
  async confirm(title: string, message: string, okLabel = tr("Aceptar"), kind: "primary" | "danger" = "primary") {
    return (await openDialog({
      title,
      body: <p className="m-0">{message}</p>,
      buttons: [{ label: tr("Cancelar"), value: false }, { label: okLabel, kind, value: true }],
    })) as boolean;
  },

  async alert(title: string, body: React.ReactNode, width = 560) {
    return openDialog({ title, body, width, buttons: [{ label: tr("Entendido"), kind: "primary", value: true }] });
  },

  async text(title: string, message: string, initial: string) {
    return (await openDialog<string>({
      title,
      initial,
      body: (form, setForm) => (
        <>
          <p className="mt-0 mb-2.5">{message}</p>
          <input type="text" value={String(form ?? "")} onChange={(e) => setForm(e.target.value)} />
        </>
      ),
      buttons: [cancel(), { label: tr("Guardar"), kind: "primary", value: "ok" }],
      resolveWith: (b, f) => (b === null ? null : String(f ?? "").trim() || null),
    })) as string | null;
  },

  async number(title: string, message: string, initial: number, min: number, max: number) {
    return (await openDialog<number>({
      title,
      initial,
      body: (form, setForm) => (
        <>
          <p className="mt-0 mb-2.5">{message}</p>
          <input type="number" min={min} max={max} value={Number(form ?? min)}
            onChange={(e) => setForm(parseInt(e.target.value, 10))} />
        </>
      ),
      buttons: [cancel(), { label: tr("Aceptar"), kind: "primary", value: "ok" }],
      resolveWith: (b, f) => (b === null || Number.isNaN(Number(f)) ? null : Number(f)),
    })) as number | null;
  },

  async password(retry: boolean) {
    return (await openDialog<string>({
      title: tr("Documento protegido"),
      initial: "",
      width: 480,
      body: (form, setForm) => (
        <>
          <p className="mt-0 mb-2.5">
            {retry
              ? tr("Esa contraseña no es correcta. Inténtalo de nuevo.")
              : tr("Este PDF está cifrado. Escribe la contraseña de apertura para trabajar con él.")}
          </p>
          <input type="password" autoComplete="off" value={String(form ?? "")}
            onChange={(e) => setForm(e.target.value)} placeholder={tr("Contraseña")} />
          <p className="note-inline mt-3">
            {tr("La contraseña se usa aquí mismo, en tu navegador, y no se guarda ni se envía a ninguna parte.")}
          </p>
        </>
      ),
      buttons: [cancel(), { label: tr("Abrir"), kind: "primary", value: "ok" }],
      resolveWith: (b, f) => (b === null ? null : String(f ?? "")),
    })) as string | null;
  },

  /** Aviso honesto sobre la estrategia de tapado. Verificado: tapar no borra. */
  async coverWarning() {
    return (await openDialog({
      title: tr("Cómo funciona realmente la edición de texto"),
      width: 600,
      body: (
        <>
          <p className="mt-0">
            {tr("Un PDF no guarda párrafos editables, sino instrucciones de dibujo. No se puede reescribir el objeto de texto original, así que PDF Pro hace esto:")}
          </p>
          <p>
            {tr("1. detecta el renglón · 2. lo")}{" "}<b>{tr("tapa")}</b>{" "}{tr("con un rectángulo del color del fondo · 3. coloca encima un bloque de texto nuevo y editable, conservando posición y tamaño.")}
          </p>
          <div className="dangerbox">
            <b>{tr("Límite importante:")}</b>{" "}{tr("tapar no borra. El texto original sigue dentro del archivo y se puede recuperar copiando y pegando o con un extractor de texto. Está comprobado, no es una suposición.")}
            <br /><br />
            {tr("Si necesitas que el contenido")}{" "}<i>{tr("desaparezca")}</i>{tr(", no uses esta función: usa")}{" "}<b>{tr("Redactar")}</b>{tr(", que sí elimina el contenido subyacente.")}
          </div>
          <div className="warnbox">
            {tr("La fuente nueva se aproxima con Helvetica, Times o Courier según lo que declare el PDF. Si el original usa una tipografía incrustada distinta, el aspecto cambiará un poco.")}
          </div>
        </>
      ),
      buttons: [{ label: tr("Cancelar"), value: false }, { label: tr("Entendido, continuar"), kind: "primary", value: true }],
    })) as boolean;
  },

  async redactWarning(total: number, npages: number) {
    return (await openDialog({
      title: tr("Aplicar redacción permanente"),
      width: 600,
      body: (
        <>
          <p className="mt-0">{tr("Vas a redactar")}{" "}<b>{total}{" "}{tr("zona(s)")}</b>{" "}{tr("en")}{" "}<b>{npages}{" "}{tr("página(s)")}</b>.</p>
          <p>
            {tr("Para que el contenido desaparezca de verdad — y no quede tapado por un rectángulo que cualquiera puede sortear copiando el texto — cada página afectada se convierte en imagen y el negro se quema sobre los píxeles.")}
          </p>
          <div className="dangerbox">
            <b>{tr("Consecuencias concretas:")}</b>
            <br />{tr("· esas páginas dejan de tener texto seleccionable o buscable")}
            <br />{tr("· el archivo pesará bastante más")}
            <br />{tr("· el contenido bajo las zonas negras no se puede recuperar del PDF resultante")}
            <br /><br />
            {tr("Puedes deshacerlo aquí con Ctrl+Z, pero una vez descargues el archivo el original habrá desaparecido de él.")}
          </div>
          <div className="warnbox">
            {tr("Si sólo quieres ocultar algo visualmente y conservar el texto, cancela y usa un rectángulo negro desde la pestaña Anotar. No es seguro, pero es reversible.")}
          </div>
        </>
      ),
      buttons: [{ label: tr("Cancelar"), value: false }, { label: tr("Redactar permanentemente"), kind: "danger", value: true }],
    })) as boolean;
  },

  async about() {
    return this.alert(tr("Qué hace PDF Pro"), (
      <>
        <p className="mt-0">
          <b>{tr("Páginas y documentos:")}</b>{" "}{tr("abrir y visualizar (una página a la vez, para aguantar archivos grandes), miniaturas, navegación, zoom, insertar desde otro PDF, eliminar, reordenar arrastrando, duplicar, rotar, reemplazar, extraer, combinar y dividir.")}
        </p>
        <p>
          <b>{tr("Contenido:")}</b>{" "}{tr("cuadros de texto, imágenes PNG/JPG, anotaciones, búsqueda con navegación entre coincidencias, buscar y reemplazar, edición del texto existente, OCR con capa invisible, firma visual y redacción permanente. Todo con deshacer y rehacer.")}
        </p>
        <p><b>{tr("Seguridad:")}</b>{" "}{tr("cifrado AES-256 con qpdf, permisos de impresión, copia y modificación, y apertura de PDF protegidos con contraseña.")}</p>
        <p>
          <b>{tr("Tres cosas que conviene entender:")}</b>{" "}{tr("editar texto y reemplazar")}{" "}<i>{tr("tapan")}</i>{" "}{tr("el original, que sigue siendo extraíble; redactar sí lo elimina, a costa del texto seleccionable de esa página; y el OCR descarga el motor la primera vez, aunque tu documento nunca sale del navegador.")}
        </p>
        <p className="mb-0">
          <b>{tr("Límite conocido:")}</b>{" "}{tr("las fuentes estándar usan WinAnsi, así que los caracteres fuera de Latin-1 (emojis, alfabetos no latinos) se exportan como “?”.")}
        </p>
      </>
    ), 660);
  },

  async shortcuts() {
    const rows: Array<[string, string]> = [
      ["Ctrl+O", tr("Abrir PDF")], ["Ctrl+S", tr("Guardar")], ["Ctrl+Shift+S", tr("Guardar como")],
      ["Ctrl+Z", tr("Deshacer")], ["Ctrl+Y", tr("Rehacer")], ["Ctrl+F", tr("Buscar")],
      ["Ctrl+H", tr("Buscar y reemplazar")], ["F3", tr("Coincidencia siguiente")],
      ["← / →", tr("Página anterior / siguiente")], [tr("Ctrl + rueda"), "Zoom"],
      [tr("Supr"), tr("Eliminar objeto o páginas seleccionadas")], ["Esc", tr("Volver a Seleccionar")],
      [tr("Ctrl+clic en miniatura"), tr("Añadir página a la selección")],
      [tr("Mayús+clic en miniatura"), tr("Seleccionar rango")],
    ];
    return this.alert(tr("Atajos de teclado"), (
      <table className="w-full border-collapse">
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k}>
              <td className="whitespace-nowrap py-1 pr-4 font-mono text-[11px] text-[var(--accent)]">{k}</td>
              <td className="py-1">{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
    ), 480);
  },
};

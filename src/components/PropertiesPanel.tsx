import { tr, type TextKey } from "@/i18n";
import {
  Type, Image as ImageIcon, Pencil, Search, Plus, Replace, Copy, ExternalLink,
  Trash2, RotateCcw, RotateCw, Merge, Split, ScanText, Signature, Lock, SquareDashed,
  MousePointer2, Highlighter, Underline, Strikethrough, MessageSquare, Minus, FileImage, Images, Archive,
  MoveUpRight, Square, Circle, Pen,
} from "lucide-react";
import { setSt, st, useStore } from "@/store/useStore";
import { objectService } from "@/services/objectService";
import { pageService, targets } from "@/services/pageService";
import { findService } from "@/services/findService";
import { redactService } from "@/services/redactService";
import { OBJECT_LABEL } from "./toolLabels";
import type { MenuActions } from "./MenuBar";
import type { PdfObject, TextObj, ToolId } from "@/types";

const TABS = [["edit", "Editar"], ["org", "Organizar"], ["ann", "Anotar"], ["adv", "Avanzado"]] as const;

const ANN_TOOLS: Array<[ToolId, typeof MousePointer2, TextKey]> = [
  ["select", MousePointer2, "Seleccionar"], ["highlight", Highlighter, "Resaltador"],
  ["underline", Underline, "Subrayado"], ["strike", Strikethrough, "Tachado"],
  ["note", MessageSquare, "Comentario"], ["text", Type, "Cuadro de texto"],
  ["line", Minus, "Línea"], ["arrow", MoveUpRight, "Flecha"],
  ["rect", Square, "Rectángulo"], ["ellipse", Circle, "Círculo"], ["ink", Pen, "Dibujo libre"],
];

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-2 flex items-center gap-2">
      <span className="lbl w-16 flex-none">{label}</span>
      <div className="flex flex-1 items-center gap-1.5">{children}</div>
    </div>
  );
}

function ObjectProps({ o }: { o: PdfObject }) {
  const upd = (patch: Record<string, unknown>, label: string) => objectService.update(o.id, patch, label);
  const anyO = o as unknown as Record<string, number | string>;
  return (
    <div className="mb-4">
      <span className="lbl mb-2 block">{tr(OBJECT_LABEL[o.type])}</span>
      {o.type === "text" && (() => {
        const t = o as TextObj;
        return (
          <>
            <Row label={tr("Fuente")}>
              <select value={t.font} onChange={(e) => upd({ font: e.target.value }, tr("Fuente"))}>
                <option value="Helvetica">Helvetica</option>
                <option value="Times">Times</option>
                <option value="Courier">Courier</option>
              </select>
            </Row>
            <Row label={tr("Tamaño")}>
              <input type="number" min={4} max={200} value={Math.round(t.size)}
                onChange={(e) => upd({ size: parseFloat(e.target.value) }, tr("Tamaño"))} />
            </Row>
            <Row label={tr("Estilo")}>
              <div className="seg flex-1">
                <button className={t.bold ? "on" : ""} style={{ fontWeight: 700 }} onClick={() => upd({ bold: !t.bold }, tr("Negrita"))}>B</button>
                <button className={t.italic ? "on" : ""} style={{ fontStyle: "italic" }} onClick={() => upd({ italic: !t.italic }, tr("Cursiva"))}>I</button>
                <button className={t.underline ? "on" : ""} style={{ textDecoration: "underline" }} onClick={() => upd({ underline: !t.underline }, tr("Subrayado"))}>U</button>
              </div>
            </Row>
            <Row label={tr("Alinear")}>
              <div className="seg flex-1">
                {(["left", "center", "right"] as const).map((a) => (
                  <button key={a} className={t.align === a ? "on" : ""} onClick={() => upd({ align: a }, tr("Alineación"))}>
                    {a === "left" ? tr("Izq.") : a === "center" ? tr("Centro") : tr("Der.")}
                  </button>
                ))}
              </div>
            </Row>
            <Row label="Color">
              <input type="color" value={t.textColor} onChange={(e) => upd({ textColor: e.target.value }, "Color")} />
              <input type="text" value={t.textColor} onChange={(e) => upd({ textColor: e.target.value }, "Color")} />
            </Row>
          </>
        );
      })()}
      {"color" in o && (
        <Row label="Color">
          <input type="color" value={String(anyO.color)} onChange={(e) => upd({ color: e.target.value }, "Color")} />
          <input type="text" value={String(anyO.color)} onChange={(e) => upd({ color: e.target.value }, "Color")} />
        </Row>
      )}
      {"stroke" in o && (
        <Row label={tr("Grosor")}>
          <input type="range" min={1} max={12} step={0.5} value={Number(anyO.stroke)}
            onChange={(e) => upd({ stroke: parseFloat(e.target.value) }, tr("Grosor"))} />
        </Row>
      )}
      <Row label={tr("Opacidad")}>
        <input type="range" min={0.1} max={1} step={0.05} value={o.opacity}
          onChange={(e) => upd({ opacity: parseFloat(e.target.value) }, tr("Opacidad"))} />
      </Row>
      {"w" in o && (
        <>
          <Row label={tr("Ancho")}>
            <input type="number" value={Math.round(Number(anyO.w))} onChange={(e) => upd({ w: parseFloat(e.target.value) }, tr("Ancho"))} />
          </Row>
          <Row label={tr("Alto")}>
            <input type="number" value={Math.round(Number(anyO.h))} onChange={(e) => upd({ h: parseFloat(e.target.value) }, tr("Alto"))} />
          </Row>
        </>
      )}
      <div className="mt-3 grid grid-cols-2 gap-1.5">
        <button className="act justify-center" onClick={() => window.dispatchEvent(new CustomEvent("pdfpro:edit-object", { detail: o.id }))}>
          <Type size={14} />{tr("Editar contenido")}
        </button>
        <button className="act danger justify-center" onClick={() => objectService.remove(o.id)}>
          <Trash2 size={14} />{tr("Eliminar")}
        </button>
      </div>
    </div>
  );
}

export function PropertiesPanel({ actions }: { actions: MenuActions }) {
  const tab = useStore((s) => s.tab);
  const tool = useStore((s) => s.tool);
  const selObj = useStore((s) => s.selObj);
  const style = useStore((s) => s.style);
  const hasDoc = useStore((s) => !!s.pdf);
  const sel = useStore((s) => s.sel);
  const cur = useStore((s) => s.cur);
  useStore((s) => s.overlayTick);

  const o = objectService.find(selObj);
  const setTool = (t: ToolId) => setSt({ tool: t, selObj: null });
  const marks = redactService.count();
  const pageMarks = hasDoc ? (st().redactions[st().pageIds[cur]]?.length ?? 0) : 0;
  const scope = sel.size ? tr("{0} página(s) seleccionada(s)", sel.size) : tr("Página actual ({0})", cur + 1);

  return (
    <aside className="flex w-[262px] min-h-0 flex-none flex-col border-l border-[var(--line)] bg-[var(--panel)]">
      <div className="flex h-[34px] flex-none border-b border-[var(--line)]">
        {TABS.map(([id, label]) => (
          <button key={id} onClick={() => setSt({ tab: id })}
            className={`flex-1 border-b-2 text-xs ${tab === id
              ? "border-[var(--accent)] bg-[var(--panel-2)] text-[var(--text)]"
              : "border-transparent text-[var(--muted)]"}`}>
            {tr(label)}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-auto px-3 pt-3 pb-10">
        {!hasDoc && <p className="empty">{tr("Abre un documento para ver sus herramientas de edición.")}</p>}

        {hasDoc && tab === "edit" && (
          <>
            <div className="mb-4">
              <span className="lbl mb-2 block">{tr("Texto del documento")}</span>
              <div className="grid grid-cols-2 gap-1.5">
                <button className={`act ${tool === "edittext" ? "!border-[var(--accent)]" : ""}`} onClick={() => setTool("edittext")}>
                  <Pencil size={14} />{tr("Editar existente")}
                </button>
                <button className="act" onClick={() => findService.open(true)}><Search size={14} />{tr("Buscar y cambiar")}</button>
              </div>
            </div>
            <div className="mb-4">
              <span className="lbl mb-2 block">{tr("Insertar")}</span>
              <div className="grid grid-cols-2 gap-1.5">
                <button className="act" onClick={() => setTool("text")}><Type size={14} />{tr("Agregar texto")}</button>
                <button className="act" onClick={actions.image}><ImageIcon size={14} />{tr("Agregar imagen")}</button>
              </div>
            </div>
            {o ? <ObjectProps o={o} /> : (
              <>
                <p className="empty mb-3">
                  {tr("Ningún objeto seleccionado. Haz clic sobre un texto, imagen o anotación para editar sus propiedades.")}
                </p>
                <div className="note-inline">
                  {tr("Con")}{" "}<b>{tr("Editar existente")}</b>{tr(", haz clic en un renglón: se tapa el original y aparece un bloque editable. Ojo: tapar no borra, el texto original sigue siendo extraíble. Para eliminarlo de verdad, usa Redactar.")}
                </div>
              </>
            )}
          </>
        )}

        {hasDoc && tab === "org" && (
          <>
            <div className="mb-4">
              <span className="lbl mb-2 block">{tr("Alcance")}</span>
              <p className="empty mb-2">{scope}{tr(". Usa Ctrl+clic o Mayús+clic en las miniaturas para varias.")}</p>
              <div className="grid grid-cols-2 gap-1.5">
                <button className="act justify-center" onClick={() => setSt({ sel: new Set(st().pageIds.map((_, i) => i)) })}>{tr("Seleccionar todo")}</button>
                <button className="act justify-center" onClick={() => setSt({ sel: new Set<number>() })}>{tr("Quitar selección")}</button>
              </div>
            </div>
            <div className="mb-4">
              <span className="lbl mb-2 block">{tr("Páginas")}</span>
              <div className="grid grid-cols-2 gap-1.5">
                <button className="act" onClick={actions.insert}><Plus size={14} />{tr("Agregar")}</button>
                <button className="act" onClick={actions.replace}><Replace size={14} />{tr("Reemplazar")}</button>
                <button className="act" onClick={() => void pageService.duplicate(targets())}><Copy size={14} />{tr("Duplicar")}</button>
                <button className="act" onClick={() => void pageService.extract(targets())}><ExternalLink size={14} />{tr("Extraer")}</button>
                <button className="act danger col-span-2" onClick={() => void pageService.remove(targets())}>
                  <Trash2 size={14} />{tr("Eliminar")}{" "}{targets().length > 1 ? tr("las {0} páginas", targets().length) : tr("la página")}
                </button>
              </div>
            </div>
            <div className="mb-4">
              <span className="lbl mb-2 block">{tr("Rotar")}</span>
              <div className="grid grid-cols-3 gap-1.5">
                <button className="act justify-center" onClick={() => void pageService.rotate(targets(), -90)}><RotateCcw size={14} /></button>
                <button className="act justify-center" onClick={() => void pageService.rotate(targets(), 90)}><RotateCw size={14} /></button>
                <button className="act justify-center" onClick={() => void pageService.rotate(targets(), 180)}>180°</button>
              </div>
            </div>
            <div className="mb-4">
              <span className="lbl mb-2 block">{tr("Documento")}</span>
              <div className="grid grid-cols-2 gap-1.5">
                <button className="act" onClick={actions.merge}><Merge size={14} />{tr("Combinar")}</button>
                <button className="act" onClick={actions.split}><Split size={14} />{tr("Dividir")}</button>
              </div>
            </div>
            <div className="note-inline">{tr("Para reordenar, arrastra una miniatura al lugar que quieras.")}</div>
          </>
        )}

        {hasDoc && tab === "ann" && (
          <>
            <div className="mb-4">
              <span className="lbl mb-2 block">{tr("Herramientas")}</span>
              <div className="grid grid-cols-3 gap-1.5">
                {ANN_TOOLS.map(([id, Icon, label]) => (
                  <button key={id} className={`tool ${tool === id ? "on" : ""}`} onClick={() => setTool(id)}>
                    <Icon size={17} /><span>{tr(label)}</span>
                  </button>
                ))}
                <button className="tool" onClick={actions.image}><ImageIcon size={17} /><span>{tr("Imagen")}</span></button>
              </div>
            </div>
            <div className="mb-4">
              <span className="lbl mb-2 block">{tr("Estilo de la anotación")}</span>
              <Row label="Color">
                <input type="color" value={style.color} onChange={(e) => setSt({ style: { ...style, color: e.target.value } })} />
                <input type="text" value={style.color} onChange={(e) => setSt({ style: { ...style, color: e.target.value } })} />
              </Row>
              <Row label={tr("Grosor")}>
                <input type="range" min={1} max={12} step={0.5} value={style.stroke}
                  onChange={(e) => setSt({ style: { ...style, stroke: parseFloat(e.target.value) } })} />
              </Row>
              <Row label={tr("Opacidad")}>
                <input type="range" min={0.1} max={1} step={0.05} value={style.opacity}
                  onChange={(e) => setSt({ style: { ...style, opacity: parseFloat(e.target.value) } })} />
              </Row>
            </div>
            <div className="note-inline">
              {tr("Dibuja arrastrando sobre la página. Con")}{" "}<b>{tr("Seleccionar")}</b>{" "}{tr("puedes mover, redimensionar o borrar cualquier anotación. Todo se aplana dentro del PDF al guardar.")}
            </div>
          </>
        )}

        {hasDoc && tab === "adv" && (
          <>
            <div className="mb-4">
              <span className="lbl mb-2 block">{tr("Texto reconocido (OCR)")}</span>
              <button className="act w-full" onClick={actions.ocr}><ScanText size={14} />{tr("Reconocer texto en escaneos")}</button>
              <div className="note-inline mt-2">
                {tr("Añade una capa de texto invisible sobre la imagen: el documento se vuelve buscable sin cambiar de aspecto. Descarga el motor la primera vez.")}
              </div>
            </div>
            <div className="mb-4">
              <span className="lbl mb-2 block">{tr("Convertir")}</span>
              <div className="grid grid-cols-2 gap-1.5">
                <button className="act" onClick={actions.toImages}><FileImage size={14} />{tr("PDF a imágenes")}</button>
                <button className="act" onClick={actions.fromImages}><Images size={14} />{tr("Imágenes a PDF")}</button>
                <button className="act col-span-2" onClick={actions.compress}><Archive size={14} />{tr("Comprimir PDF")}</button>
              </div>
              <div className="note-inline mt-2">
                {tr("Comprimir convierte cada página en imagen: sólo compensa en escaneos. En documentos de texto engorda el archivo y quita la búsqueda, y la aplicación te lo dirá antes de hacerlo.")}
              </div>
            </div>
            <div className="mb-4">
              <span className="lbl mb-2 block">{tr("Firma")}</span>
              <button className="act w-full" onClick={actions.sign}><Signature size={14} />{tr("Firmar PDF")}</button>
              <div className="note-inline mt-2">{tr("Firma visual, no certificada digitalmente.")}</div>
            </div>
            <div className="mb-4">
              <span className="lbl mb-2 block">{tr("Redacción permanente")}</span>
              <div className="grid grid-cols-2 gap-1.5">
                <button className={`tool ${tool === "redact" ? "on" : ""}`} onClick={() => setTool("redact")}>
                  <SquareDashed size={17} /><span>{tr("Marcar zona")}</span>
                </button>
                <button className="act danger justify-center" onClick={() => void redactService.apply()}>
                  <Lock size={14} />{tr("Aplicar")}
                </button>
              </div>
              <p className="empty mt-2">
                {marks
                  ? tr("{0} zona(s) marcada(s){1}.", marks, pageMarks ? tr(" · {0} en esta página", pageMarks) : "")
                  : tr("Sin zonas marcadas. Elige “Marcar zona” y arrastra sobre lo que quieras eliminar.")}
              </p>
              {marks > 0 && (
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  <button className="act justify-center" onClick={() => redactService.clearPage()}>{tr("Quitar aquí")}</button>
                  <button className="act justify-center" onClick={() => redactService.clearAll()}>{tr("Quitar todas")}</button>
                </div>
              )}
              <div className="note-inline mt-2">
                {tr("Al aplicarla, la página se convierte en imagen y el contenido bajo el negro desaparece del archivo.")}
              </div>
            </div>
            <div className="mb-4">
              <span className="lbl mb-2 block">{tr("Contraseña y permisos")}</span>
              <button className="act w-full" onClick={actions.security}><Lock size={14} />{tr("Cifrar con AES-256")}</button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}

import { tr, type TextKey } from "@/i18n";
import { useEffect, useRef, useState } from "react";
import { setSt, st, useStore } from "@/store/useStore";
import { history } from "@/store/history";
import { closeDoc } from "@/services/pdfService";
import { pageService, targets } from "@/services/pageService";
import { saveAs, saveOriginal } from "@/services/exportService";
import { findService } from "@/services/findService";
import { objectService } from "@/services/objectService";
import { redactService } from "@/services/redactService";
import { dialog } from "@/ui/dialogs";
import { goPage, zoomBy } from "@/hooks/useKeyboard";
import type { ToolId } from "@/types";

interface Item { label?: string; shortcut?: string; run?: () => void; needsDoc?: boolean; sep?: boolean }

export interface MenuActions {
  open: () => void;
  merge: () => void;
  split: () => void;
  insert: () => void;
  replace: () => void;
  image: () => void;
  ocr: () => void;
  sign: () => void;
  security: () => void;
  toImages: () => void;
  fromImages: () => void;
  compress: () => void;
}

const setTool = (t: ToolId) => setSt({ tool: t, selObj: t === "select" ? st().selObj : null });

export function buildMenus(a: MenuActions): Record<string, Item[]> {
  return {
    Archivo: [
      { label: tr("Abrir PDF…"), shortcut: "Ctrl+O", run: a.open },
      { label: tr("Combinar PDFs…"), run: a.merge },
      { label: tr("Dividir PDF…"), run: a.split, needsDoc: true },
      { sep: true },
      { label: tr("Guardar"), shortcut: "Ctrl+S", run: () => void saveAs(false), needsDoc: true },
      { label: tr("Guardar como…"), shortcut: "Ctrl+Shift+S", run: () => void saveAs(true), needsDoc: true },
      { label: tr("Descargar copia del original"), run: saveOriginal, needsDoc: true },
      { sep: true },
      { label: tr("Cerrar documento"), run: () => void closeDoc(), needsDoc: true },
    ],
    Editar: [
      { label: tr("Deshacer"), shortcut: "Ctrl+Z", run: () => void history.undo(), needsDoc: true },
      { label: tr("Rehacer"), shortcut: "Ctrl+Y", run: () => void history.redo(), needsDoc: true },
      { sep: true },
      { label: tr("Agregar texto"), run: () => setTool("text"), needsDoc: true },
      { label: tr("Agregar imagen…"), run: a.image, needsDoc: true },
      { label: tr("Eliminar objeto seleccionado"), shortcut: tr("Supr"), run: () => { const id = st().selObj; if (id) objectService.remove(id); }, needsDoc: true },
      { sep: true },
      { label: tr("Editar texto existente del PDF"), run: () => setTool("edittext"), needsDoc: true },
      { label: tr("Buscar…"), shortcut: "Ctrl+F", run: () => findService.open(false), needsDoc: true },
      { label: tr("Buscar y reemplazar…"), shortcut: "Ctrl+H", run: () => findService.open(true), needsDoc: true },
    ],
    Ver: [
      { label: tr("Acercar"), shortcut: "Ctrl++", run: () => zoomBy(1.2), needsDoc: true },
      { label: tr("Alejar"), shortcut: "Ctrl+-", run: () => zoomBy(1 / 1.2), needsDoc: true },
      { label: tr("Tamaño real (100%)"), run: () => setSt({ fitMode: "custom", zoom: 1 }), needsDoc: true },
      { label: tr("Ajustar al ancho"), run: () => setSt({ fitMode: "width" }), needsDoc: true },
      { label: tr("Ajustar página completa"), run: () => setSt({ fitMode: "page" }), needsDoc: true },
      { sep: true },
      { label: tr("Página anterior"), shortcut: "←", run: () => goPage(st().cur - 1), needsDoc: true },
      { label: tr("Página siguiente"), shortcut: "→", run: () => goPage(st().cur + 1), needsDoc: true },
    ],
    Organizar: [
      { label: tr("Insertar páginas desde otro PDF…"), run: a.insert, needsDoc: true },
      { label: tr("Reemplazar página actual…"), run: a.replace, needsDoc: true },
      { sep: true },
      { label: tr("Duplicar selección"), run: () => void pageService.duplicate(targets()), needsDoc: true },
      { label: tr("Extraer selección a un PDF nuevo"), run: () => void pageService.extract(targets()), needsDoc: true },
      { label: tr("Eliminar selección"), run: () => void pageService.remove(targets()), needsDoc: true },
      { sep: true },
      { label: tr("Rotar 90° a la izquierda"), run: () => void pageService.rotate(targets(), -90), needsDoc: true },
      { label: tr("Rotar 90° a la derecha"), run: () => void pageService.rotate(targets(), 90), needsDoc: true },
      { label: tr("Rotar 180°"), run: () => void pageService.rotate(targets(), 180), needsDoc: true },
      { sep: true },
      { label: tr("Seleccionar todas las páginas"), shortcut: "Ctrl+A", run: () => setSt({ sel: new Set(st().pageIds.map((_, i) => i)) }), needsDoc: true },
      { label: tr("Quitar selección"), run: () => setSt({ sel: new Set<number>() }), needsDoc: true },
    ],
    Anotar: [
      { label: tr("Seleccionar / mover"), run: () => setTool("select"), needsDoc: true },
      { label: tr("Resaltador"), run: () => setTool("highlight"), needsDoc: true },
      { label: tr("Subrayado"), run: () => setTool("underline"), needsDoc: true },
      { label: tr("Tachado"), run: () => setTool("strike"), needsDoc: true },
      { label: tr("Comentario"), run: () => setTool("note"), needsDoc: true },
      { label: tr("Cuadro de texto"), run: () => setTool("text"), needsDoc: true },
      { sep: true },
      { label: tr("Línea"), run: () => setTool("line"), needsDoc: true },
      { label: tr("Flecha"), run: () => setTool("arrow"), needsDoc: true },
      { label: tr("Rectángulo"), run: () => setTool("rect"), needsDoc: true },
      { label: tr("Círculo"), run: () => setTool("ellipse"), needsDoc: true },
      { label: tr("Dibujo libre"), run: () => setTool("ink"), needsDoc: true },
    ],
    Herramientas: [
      { label: tr("Combinar PDFs…"), run: a.merge },
      { label: tr("Dividir PDF…"), run: a.split, needsDoc: true },
      { sep: true },
      { label: tr("Buscar texto…"), shortcut: "Ctrl+F", run: () => findService.open(false), needsDoc: true },
      { label: tr("OCR (documentos escaneados)…"), run: a.ocr, needsDoc: true },
      { sep: true },
      { label: tr("PDF → imágenes (JPG/PNG)…"), run: a.toImages, needsDoc: true },
      { label: tr("Imágenes → PDF…"), run: a.fromImages },
      { label: tr("Comprimir PDF…"), run: a.compress, needsDoc: true },
    ],
    Seguridad: [
      { label: tr("Marcar zona para redactar"), run: () => setTool("redact"), needsDoc: true },
      { label: tr("Aplicar redacción permanente…"), run: () => void redactService.apply(), needsDoc: true },
      { label: tr("Quitar marcas de esta página"), run: () => redactService.clearPage(), needsDoc: true },
      { sep: true },
      { label: tr("Firmar PDF…"), run: a.sign, needsDoc: true },
      { sep: true },
      { label: tr("Contraseña y permisos…"), run: a.security, needsDoc: true },
    ],
    Ayuda: [
      { label: tr("Qué hace PDF Pro"), run: () => void dialog.about() },
      { label: tr("Atajos de teclado"), run: () => void dialog.shortcuts() },
    ],
  };
}

export function MenuBar({ actions }: { actions: MenuActions }) {
  const hasDoc = useStore((s) => !!s.pdf);
  const [open, setOpen] = useState<string | null>(null);
  const [pos, setPos] = useState({ left: 0, top: 0 });
  const barRef = useRef<HTMLElement>(null);
  const menus = buildMenus(actions);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest(".menu, .mbtn")) setOpen(null);
    };
    document.addEventListener("click", onDoc);
    return () => document.removeEventListener("click", onDoc);
  }, [open]);

  return (
    <>
      <nav ref={barRef} className="hidden gap-px md:flex" aria-label={tr("Menú principal")}>
        {Object.keys(menus).map((name) => (
          <button key={name} className={`mbtn ${open === name ? "on" : ""}`}
            onClick={(e) => {
              e.stopPropagation();
              if (open === name) { setOpen(null); return; }
              const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
              setPos({ left: Math.min(r.left, window.innerWidth - 266), top: r.bottom + 4 });
              setOpen(name);
            }}>
            {tr(name as TextKey)}
          </button>
        ))}
      </nav>
      {open && (
        <div className="menu" style={pos} role="menu">
          {menus[open].map((it, i) =>
            it.sep ? <hr key={i} /> : (
              <button key={i} role="menuitem" disabled={!!it.needsDoc && !hasDoc}
                onClick={() => { setOpen(null); it.run?.(); }}>
                <span>{it.label}</span>
                {it.shortcut && <span className="k">{it.shortcut}</span>}
              </button>
            ),
          )}
        </div>
      )}
    </>
  );
}

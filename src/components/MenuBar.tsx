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
      { label: "Abrir PDF…", shortcut: "Ctrl+O", run: a.open },
      { label: "Combinar PDFs…", run: a.merge },
      { label: "Dividir PDF…", run: a.split, needsDoc: true },
      { sep: true },
      { label: "Guardar", shortcut: "Ctrl+S", run: () => void saveAs(false), needsDoc: true },
      { label: "Guardar como…", shortcut: "Ctrl+Shift+S", run: () => void saveAs(true), needsDoc: true },
      { label: "Descargar copia del original", run: saveOriginal, needsDoc: true },
      { sep: true },
      { label: "Cerrar documento", run: () => void closeDoc(), needsDoc: true },
    ],
    Editar: [
      { label: "Deshacer", shortcut: "Ctrl+Z", run: () => void history.undo(), needsDoc: true },
      { label: "Rehacer", shortcut: "Ctrl+Y", run: () => void history.redo(), needsDoc: true },
      { sep: true },
      { label: "Agregar texto", run: () => setTool("text"), needsDoc: true },
      { label: "Agregar imagen…", run: a.image, needsDoc: true },
      { label: "Eliminar objeto seleccionado", shortcut: "Supr", run: () => { const id = st().selObj; if (id) objectService.remove(id); }, needsDoc: true },
      { sep: true },
      { label: "Editar texto existente del PDF", run: () => setTool("edittext"), needsDoc: true },
      { label: "Buscar…", shortcut: "Ctrl+F", run: () => findService.open(false), needsDoc: true },
      { label: "Buscar y reemplazar…", shortcut: "Ctrl+H", run: () => findService.open(true), needsDoc: true },
    ],
    Ver: [
      { label: "Acercar", shortcut: "Ctrl++", run: () => zoomBy(1.2), needsDoc: true },
      { label: "Alejar", shortcut: "Ctrl+-", run: () => zoomBy(1 / 1.2), needsDoc: true },
      { label: "Tamaño real (100%)", run: () => setSt({ fitMode: "custom", zoom: 1 }), needsDoc: true },
      { label: "Ajustar al ancho", run: () => setSt({ fitMode: "width" }), needsDoc: true },
      { label: "Ajustar página completa", run: () => setSt({ fitMode: "page" }), needsDoc: true },
      { sep: true },
      { label: "Página anterior", shortcut: "←", run: () => goPage(st().cur - 1), needsDoc: true },
      { label: "Página siguiente", shortcut: "→", run: () => goPage(st().cur + 1), needsDoc: true },
    ],
    Organizar: [
      { label: "Insertar páginas desde otro PDF…", run: a.insert, needsDoc: true },
      { label: "Reemplazar página actual…", run: a.replace, needsDoc: true },
      { sep: true },
      { label: "Duplicar selección", run: () => void pageService.duplicate(targets()), needsDoc: true },
      { label: "Extraer selección a un PDF nuevo", run: () => void pageService.extract(targets()), needsDoc: true },
      { label: "Eliminar selección", run: () => void pageService.remove(targets()), needsDoc: true },
      { sep: true },
      { label: "Rotar 90° a la izquierda", run: () => void pageService.rotate(targets(), -90), needsDoc: true },
      { label: "Rotar 90° a la derecha", run: () => void pageService.rotate(targets(), 90), needsDoc: true },
      { label: "Rotar 180°", run: () => void pageService.rotate(targets(), 180), needsDoc: true },
      { sep: true },
      { label: "Seleccionar todas las páginas", shortcut: "Ctrl+A", run: () => setSt({ sel: new Set(st().pageIds.map((_, i) => i)) }), needsDoc: true },
      { label: "Quitar selección", run: () => setSt({ sel: new Set<number>() }), needsDoc: true },
    ],
    Anotar: [
      { label: "Seleccionar / mover", run: () => setTool("select"), needsDoc: true },
      { label: "Resaltador", run: () => setTool("highlight"), needsDoc: true },
      { label: "Subrayado", run: () => setTool("underline"), needsDoc: true },
      { label: "Tachado", run: () => setTool("strike"), needsDoc: true },
      { label: "Comentario", run: () => setTool("note"), needsDoc: true },
      { label: "Cuadro de texto", run: () => setTool("text"), needsDoc: true },
      { sep: true },
      { label: "Línea", run: () => setTool("line"), needsDoc: true },
      { label: "Flecha", run: () => setTool("arrow"), needsDoc: true },
      { label: "Rectángulo", run: () => setTool("rect"), needsDoc: true },
      { label: "Círculo", run: () => setTool("ellipse"), needsDoc: true },
      { label: "Dibujo libre", run: () => setTool("ink"), needsDoc: true },
    ],
    Herramientas: [
      { label: "Combinar PDFs…", run: a.merge },
      { label: "Dividir PDF…", run: a.split, needsDoc: true },
      { sep: true },
      { label: "Buscar texto…", shortcut: "Ctrl+F", run: () => findService.open(false), needsDoc: true },
      { label: "OCR (documentos escaneados)…", run: a.ocr, needsDoc: true },
      { sep: true },
      { label: "PDF → imágenes (JPG/PNG)…", run: a.toImages, needsDoc: true },
      { label: "Imágenes → PDF…", run: a.fromImages },
      { label: "Comprimir PDF…", run: a.compress, needsDoc: true },
    ],
    Seguridad: [
      { label: "Marcar zona para redactar", run: () => setTool("redact"), needsDoc: true },
      { label: "Aplicar redacción permanente…", run: () => void redactService.apply(), needsDoc: true },
      { label: "Quitar marcas de esta página", run: () => redactService.clearPage(), needsDoc: true },
      { sep: true },
      { label: "Firmar PDF…", run: a.sign, needsDoc: true },
      { sep: true },
      { label: "Contraseña y permisos…", run: a.security, needsDoc: true },
    ],
    Ayuda: [
      { label: "Qué hace PDF Pro", run: () => void dialog.about() },
      { label: "Atajos de teclado", run: () => void dialog.shortcuts() },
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
      <nav ref={barRef} className="hidden gap-px md:flex" aria-label="Menú principal">
        {Object.keys(menus).map((name) => (
          <button key={name} className={`mbtn ${open === name ? "on" : ""}`}
            onClick={(e) => {
              e.stopPropagation();
              if (open === name) { setOpen(null); return; }
              const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
              setPos({ left: Math.min(r.left, window.innerWidth - 266), top: r.bottom + 4 });
              setOpen(name);
            }}>
            {name}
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

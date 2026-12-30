import { tr } from "@/i18n";
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, RotateCcw, RotateCw, Trash2, MoveHorizontal, FileText } from "lucide-react";
import { setSt, st, useStore } from "@/store/useStore";
import { pageService, targets } from "@/services/pageService";
import { goPage, zoomBy } from "@/hooks/useKeyboard";
import { TOOL_LABEL } from "./toolLabels";

export function ViewerBar() {
  const cur = useStore((s) => s.cur);
  const total = useStore((s) => s.pageIds.length);
  const zoom = useStore((s) => s.zoom);
  const tool = useStore((s) => s.tool);

  return (
    <div className="flex h-[38px] flex-none items-center gap-1.5 border-b border-[var(--line)] bg-[var(--panel)] px-2.5">
      <button className="qb" title={tr("Página anterior")} onClick={() => goPage(cur - 1)}><ChevronLeft size={16} /></button>
      <input className="mono !w-11 text-center" value={total ? cur + 1 : 0}
        aria-label={tr("Número de página")}
        onChange={(e) => { const n = parseInt(e.target.value, 10); if (!Number.isNaN(n)) goPage(n - 1); }} />
      <span className="mono text-[11.5px] text-[var(--muted)]">{tr("de")}{" "}{total}</span>
      <button className="qb" title={tr("Página siguiente")} onClick={() => goPage(cur + 1)}><ChevronRight size={16} /></button>

      <span className="mx-1.5 h-4.5 w-px bg-[var(--line)]" />
      <button className="qb" title={tr("Alejar")} onClick={() => zoomBy(1 / 1.2)}><ZoomOut size={16} /></button>
      <span className="mono min-w-11 text-center text-[11.5px] text-[var(--muted)]">{Math.round(zoom * 100)}%</span>
      <button className="qb" title={tr("Acercar")} onClick={() => zoomBy(1.2)}><ZoomIn size={16} /></button>
      <button className="qb" title={tr("Ajustar al ancho")} onClick={() => setSt({ fitMode: "width" })}><MoveHorizontal size={16} /></button>
      <button className="qb" title={tr("Ajustar página completa")} onClick={() => setSt({ fitMode: "page" })}><FileText size={16} /></button>

      <span className="mx-1.5 h-4.5 w-px bg-[var(--line)]" />
      <button className="qb" title={tr("Rotar a la izquierda")} onClick={() => void pageService.rotate(targets(), -90)}><RotateCcw size={16} /></button>
      <button className="qb" title={tr("Rotar a la derecha")} onClick={() => void pageService.rotate(targets(), 90)}><RotateCw size={16} /></button>
      <button className="qb hover:!bg-[var(--danger-soft)] hover:!text-[var(--danger)]" title={tr("Eliminar página actual")}
        onClick={() => void pageService.remove(targets())}><Trash2 size={16} /></button>

      <span className="flex-1" />
      <span className="mono text-[11.5px] text-[var(--muted)]">{st().pdf ? tr(TOOL_LABEL[tool]) : ""}</span>
    </div>
  );
}

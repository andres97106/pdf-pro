import { tr } from "@/i18n";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useStore } from "@/store/useStore";
import { findService } from "@/services/findService";

export function FindBar() {
  const find = useStore((s) => s.find);
  const [replacement, setReplacement] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<number>(0);

  useEffect(() => { if (find.open) inputRef.current?.select(); }, [find.open]);
  if (!find.open) return null;

  const none = find.matches.length === 0;
  return (
    <div className="flex flex-none items-center gap-1.5 border-b border-[var(--line)] bg-[var(--panel-2)] px-2.5 py-1.5">
      <input ref={inputRef} type="text" className="!w-[170px]" placeholder={tr("Buscar en el documento…")}
        defaultValue={find.query} aria-label={tr("Texto a buscar")}
        onChange={(e) => {
          const v = e.target.value;
          clearTimeout(timer.current);
          timer.current = window.setTimeout(() => void findService.run(v), 260);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") { e.preventDefault(); e.shiftKey ? findService.prev() : findService.next(); }
          if (e.key === "Escape") { e.preventDefault(); findService.close(); }
        }} />
      <button className="qb" title={tr("Coincidencia anterior")} disabled={none} onClick={() => findService.prev()}><ChevronLeft size={16} /></button>
      <button className="qb" title={tr("Coincidencia siguiente")} disabled={none} onClick={() => findService.next()}><ChevronRight size={16} /></button>
      <span className="mono min-w-[78px] text-center text-[11px] text-[var(--muted)]">
        {!find.query ? "—" : none ? tr("sin resultados") : tr("{0} de {1}", find.idx + 1, find.matches.length)}
      </span>
      <label className="flex items-center gap-1.5 text-[11px] whitespace-nowrap text-[var(--muted)]">
        <input type="checkbox" className="!w-auto" checked={find.caseSensitive}
          onChange={(e) => {
            useStore.getState().patchFind({ caseSensitive: e.target.checked });
            void findService.run(find.query);
          }} />
        {tr("Distinguir mayúsculas")}
      </label>
      <button className="btn !px-2.5 !py-1 !text-[11.5px]"
        onClick={() => useStore.getState().patchFind({ replaceOpen: !find.replaceOpen })}>
        {tr("Reemplazar…")}
      </button>
      {find.replaceOpen && (
        <span className="flex items-center gap-1.5">
          <input type="text" className="!w-[150px]" placeholder={tr("Reemplazar por…")} value={replacement}
            aria-label={tr("Texto de reemplazo")} onChange={(e) => setReplacement(e.target.value)} />
          <button className="btn !px-2.5 !py-1 !text-[11.5px]" disabled={none}
            onClick={() => void findService.replace(false, replacement)}>{tr("Reemplazar")}</button>
          <button className="btn !px-2.5 !py-1 !text-[11.5px]" disabled={none}
            onClick={() => void findService.replace(true, replacement)}>{tr("Todo")}</button>
        </span>
      )}
      <span className="flex-1" />
      <button className="qb" title={tr("Cerrar búsqueda (Esc)")} onClick={() => findService.close()}><X size={16} /></button>
    </div>
  );
}

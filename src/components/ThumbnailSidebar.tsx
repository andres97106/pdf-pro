import { tr } from "@/i18n";
import { useEffect, useState } from "react";
import { RotateCcw, RotateCw, Copy, Trash2 } from "lucide-react";
import { setSt, st, useStore } from "@/store/useStore";
import { thumbFor } from "@/services/pdfService";
import { pageService } from "@/services/pageService";

function Thumb({ index }: { index: number }) {
  const cur = useStore((s) => s.cur);
  const sel = useStore((s) => s.sel);
  const pid = useStore((s) => s.pageIds[index]);
  const rot = useStore((s) => s.rot[s.pageIds[index]] ?? 0);
  const pdf = useStore((s) => s.pdf);
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    thumbFor(index).then((u) => { if (alive) setUrl(u); }).catch(() => {});
    return () => { alive = false; };
  }, [index, pid, rot, pdf]);

  const onClick = (e: React.MouseEvent) => {
    const s = st();
    if (e.ctrlKey || e.metaKey) {
      const next = new Set(s.sel);
      next.has(index) ? next.delete(index) : next.add(index);
      setSt({ sel: next });
    } else if (e.shiftKey) {
      const next = new Set(s.sel);
      for (let k = Math.min(s.cur, index); k <= Math.max(s.cur, index); k++) next.add(k);
      setSt({ sel: next });
    } else {
      setSt({ sel: new Set<number>(), cur: index, selObj: null });
    }
  };

  const act = (e: React.MouseEvent, fn: () => void) => { e.stopPropagation(); fn(); };

  return (
    <div className={`thumb group ${index === cur ? "cur" : ""} ${sel.has(index) ? "sel" : ""}`}
      data-i={index} draggable onClick={onClick}
      onDragStart={(e) => { e.dataTransfer.setData("text/x-page", String(index)); e.currentTarget.classList.add("drag"); }}
      onDragEnd={(e) => e.currentTarget.classList.remove("drag")}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes("text/x-page")) return;
        e.preventDefault();
        const r = e.currentTarget.getBoundingClientRect();
        const after = e.clientY > r.top + r.height / 2;
        e.currentTarget.classList.toggle("over", !after);
        e.currentTarget.classList.toggle("over-a", after);
      }}
      onDragLeave={(e) => e.currentTarget.classList.remove("over", "over-a")}
      onDrop={(e) => {
        e.preventDefault();
        e.currentTarget.classList.remove("over", "over-a");
        const from = parseInt(e.dataTransfer.getData("text/x-page"), 10);
        if (Number.isNaN(from)) return;
        const r = e.currentTarget.getBoundingClientRect();
        let to = e.clientY > r.top + r.height / 2 ? index + 1 : index;
        if (from < to) to--;
        void pageService.move(from, to);
      }}>
      <div className="sheet">
        {url
          ? <img src={url} alt={tr("Miniatura de la página {0}", index + 1)} />
          : <div className="aspect-[1/1.3] w-full bg-[repeating-linear-gradient(135deg,#eef1f5_0_8px,#e4e8ee_8px_16px)]" />}
      </div>
      <div className="mono mt-1.5 flex items-center gap-1.5 text-[10.5px] text-[var(--muted)]">
        <span>{tr("Pág.")}{" "}{index + 1}</span>
        {rot ? <span className="ml-auto text-[9.5px] text-[var(--accent)]">{rot}°</span> : null}
      </div>
      <div className="absolute top-2.5 right-2.5 hidden gap-0.5 rounded border border-[var(--line)] bg-[rgba(20,23,28,.92)] p-0.5 group-hover:flex">
        <button className="qb !h-[22px] !w-[22px]" title={tr("Rotar izquierda")} onClick={(e) => act(e, () => pageService.rotate([index], -90))}><RotateCcw size={13} /></button>
        <button className="qb !h-[22px] !w-[22px]" title={tr("Rotar derecha")} onClick={(e) => act(e, () => pageService.rotate([index], 90))}><RotateCw size={13} /></button>
        <button className="qb !h-[22px] !w-[22px]" title={tr("Duplicar")} onClick={(e) => act(e, () => pageService.duplicate([index]))}><Copy size={13} /></button>
        <button className="qb !h-[22px] !w-[22px] hover:!bg-[var(--danger-soft)] hover:!text-[var(--danger)]" title={tr("Eliminar")}
          onClick={(e) => act(e, () => pageService.remove([index]))}><Trash2 size={13} /></button>
      </div>
    </div>
  );
}

export function ThumbnailSidebar() {
  const pageIds = useStore((s) => s.pageIds);
  const pdf = useStore((s) => s.pdf);
  return (
    <aside className="flex w-[212px] min-h-0 flex-none flex-col border-r border-[var(--line)] bg-[var(--panel)]">
      <div className="flex h-8 flex-none items-center gap-2 border-b border-[var(--line-soft)] px-2.5">
        <span className="lbl flex-1">{tr("Páginas")}</span>
        <span className="mono text-[11.5px] text-[var(--muted)]">{pdf ? pageIds.length : "—"}</span>
      </div>
      <div className="flex flex-1 flex-col gap-2.5 overflow-auto px-2 pt-2.5 pb-10">
        {!pdf
          ? <p className="empty px-1">{tr("Las páginas del documento aparecerán aquí.")}</p>
          : pageIds.map((pid, i) => <Thumb key={pid} index={i} />)}
      </div>
    </aside>
  );
}

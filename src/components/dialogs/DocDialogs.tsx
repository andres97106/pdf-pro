import { tr } from "@/i18n";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { openDialog } from "@/ui/DialogHost";
import { st } from "@/store/useStore";
import { mergeDocs, parseRange, readForMerge, splitDoc, type MergeEntry } from "@/services/docTools";
import { toast } from "@/ui/toast";
import { clamp } from "@/utils/pdfUtils";

export async function openMergeDialog(files: File[]) {
  if (files.length < 2) { toast.warn(tr("Selecciona al menos dos PDF para combinar.")); return; }
  const read = await readForMerge(files);
  if (read.length < 2) { toast.error(tr("Se necesitan al menos dos archivos legibles.")); return; }

  const res = (await openDialog<MergeEntry[]>({
    title: tr("Combinar archivos PDF"),
    width: 600,
    initial: read,
    body: (form, setForm) => {
      const list = (form as MergeEntry[]) ?? read;
      const move = (i: number, d: number) => {
        const next = [...list];
        const j = i + d;
        if (j < 0 || j >= next.length) return;
        [next[i], next[j]] = [next[j], next[i]];
        setForm(next);
      };
      return (
        <>
          <p className="m-0">{tr("Ordena los archivos con las flechas. El PDF combinado se descargará al terminar.")}</p>
          <div className="mt-3 flex flex-col gap-1.5">
            {list.map((d, i) => (
              <div key={d.name + i} className="flex items-center gap-2.5 rounded border border-[var(--line-soft)] bg-[var(--panel-2)] px-2.5 py-2">
                <span className="mono w-5 text-[11px] text-[var(--muted)]">{i + 1}</span>
                <span className="flex-1 truncate">{d.name}</span>
                <span className="mono text-[11px] text-[var(--muted)]">{d.pages}{" "}{tr("pág.")}</span>
                <button className="qb !h-6 !w-6" title={tr("Subir")} onClick={() => move(i, -1)}><ChevronUp size={14} /></button>
                <button className="qb !h-6 !w-6" title={tr("Bajar")} onClick={() => move(i, 1)}><ChevronDown size={14} /></button>
                <button className="qb !h-6 !w-6" title={tr("Quitar")} onClick={() => setForm(list.filter((_, k) => k !== i))}><X size={14} /></button>
              </div>
            ))}
          </div>
        </>
      );
    },
    buttons: [{ label: tr("Cancelar"), value: null }, { label: tr("Combinar PDF"), kind: "primary", value: "ok" }],
    resolveWith: (b, f) => (b === null ? null : f),
  })) as MergeEntry[] | null;

  if (!res || res.length < 2) return;
  await mergeDocs(res);
}

interface SplitForm { mode: string; size: number; range: string }

export async function openSplitDialog() {
  const n = st().pageIds.length;
  if (!n) { toast.warn(tr("Abre un PDF para dividirlo.")); return; }
  const initial: SplitForm = { mode: "chunks", size: Math.max(1, Math.ceil(n / 2)), range: "" };

  const res = (await openDialog<SplitForm>({
    title: tr("Dividir PDF"),
    width: 520,
    initial,
    body: (form, setForm) => {
      const f = (form as SplitForm) ?? initial;
      return (
        <>
          <div className="mb-2 flex items-center gap-2">
            <span className="lbl w-16">{tr("Modo")}</span>
            <select value={f.mode} onChange={(e) => setForm({ ...f, mode: e.target.value })}>
              <option value="chunks">{tr("Por número de páginas (bloques)")}</option>
              <option value="range">{tr("Rango de páginas")}</option>
              <option value="each">{tr("Una página por archivo")}</option>
            </select>
          </div>
          {f.mode === "chunks" && (
            <div className="mb-2 flex items-center gap-2">
              <span className="lbl w-16">{tr("Cada")}</span>
              <input type="number" min={1} max={n} value={f.size}
                onChange={(e) => setForm({ ...f, size: parseInt(e.target.value, 10) })} />
              <span className="text-[var(--muted)]">{tr("páginas")}</span>
            </div>
          )}
          {f.mode === "range" && (
            <div className="mb-2 flex items-center gap-2">
              <span className="lbl w-16">{tr("Páginas")}</span>
              <input type="text" placeholder={tr("ej. 1-3, 7, 10-12")} value={f.range}
                onChange={(e) => setForm({ ...f, range: e.target.value })} />
            </div>
          )}
          <p className="mt-2.5 mb-0 text-[var(--muted)]">
            {tr("El documento tiene")}{" "}{n}{" "}{tr("páginas. Cada parte se descargará como archivo independiente.")}
          </p>
        </>
      );
    },
    buttons: [{ label: tr("Cancelar"), value: null }, { label: tr("Dividir"), kind: "primary", value: "ok" }],
    resolveWith: (b, f) => (b === null ? null : f),
  })) as SplitForm | null;
  if (!res) return;

  let groups: number[][] = [];
  if (res.mode === "each") groups = Array.from({ length: n }, (_, i) => [i]);
  else if (res.mode === "chunks") {
    const k = clamp(res.size || 1, 1, n);
    for (let i = 0; i < n; i += k) groups.push(Array.from({ length: Math.min(k, n - i) }, (_, j) => i + j));
  } else {
    const idx = parseRange(res.range, n);
    if (!idx.length) { toast.error(tr("El rango no es válido. Usa el formato 1-3, 7, 10-12.")); return; }
    groups = [idx];
  }
  await splitDoc(groups);
}

interface InsertForm { where: string; page: number }

/** Devuelve el índice donde insertar, o null si se cancela. */
export async function askInsertPosition(): Promise<number | null> {
  const n = st().pageIds.length;
  const initial: InsertForm = { where: "after", page: st().cur + 1 };
  const res = (await openDialog<InsertForm>({
    title: tr("Insertar páginas desde otro PDF"),
    width: 500,
    initial,
    body: (form, setForm) => {
      const f = (form as InsertForm) ?? initial;
      return (
        <>
          <p className="mt-0 mb-3">{tr("Elige dónde se insertarán las páginas del PDF que selecciones a continuación.")}</p>
          <div className="mb-2 flex items-center gap-2">
            <span className="lbl w-20">{tr("Posición")}</span>
            <select value={f.where} onChange={(e) => setForm({ ...f, where: e.target.value })}>
              <option value="after">{tr("Después de la página…")}</option>
              <option value="before">{tr("Antes de la página…")}</option>
              <option value="start">{tr("Al inicio del documento")}</option>
              <option value="end">{tr("Al final del documento")}</option>
            </select>
          </div>
          {(f.where === "after" || f.where === "before") && (
            <div className="flex items-center gap-2">
              <span className="lbl w-20">{tr("Página")}</span>
              <input type="number" min={1} max={n} value={f.page}
                onChange={(e) => setForm({ ...f, page: parseInt(e.target.value, 10) })} />
            </div>
          )}
        </>
      );
    },
    buttons: [{ label: tr("Cancelar"), value: null }, { label: tr("Elegir archivo…"), kind: "primary", value: "ok" }],
    resolveWith: (b, f) => (b === null ? null : f),
  })) as InsertForm | null;
  if (!res) return null;
  if (res.where === "start") return 0;
  if (res.where === "end") return n;
  const p = clamp(res.page || 1, 1, n);
  return res.where === "after" ? p : p - 1;
}

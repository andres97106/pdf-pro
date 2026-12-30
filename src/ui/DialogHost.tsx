import { tr } from "@/i18n";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { X } from "lucide-react";

/** Host de diálogos con API imperativa: los servicios, que viven fuera de
 *  React, piden un diálogo y esperan la respuesta como una promesa. */
export interface DialogButton { label: string; kind?: "primary" | "danger"; value: unknown }

export interface DialogSpec<F = unknown> {
  title: string;
  body: ReactNode | ((form: F, setForm: (v: F) => void) => ReactNode);
  buttons: DialogButton[];
  width?: number;
  initial?: F;
  /** combina el valor del botón con el estado del formulario */
  resolveWith?: (buttonValue: unknown, form: F) => unknown;
}

type Live = DialogSpec<never> & { resolve: (v: unknown) => void };
let current: Live | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export function openDialog<F = unknown>(spec: DialogSpec<F>): Promise<unknown> {
  return new Promise((resolve) => {
    current = { ...(spec as unknown as DialogSpec<never>), resolve };
    emit();
  });
}

function close(v: unknown) {
  const c = current;
  current = null;
  emit();
  c?.resolve(v);
}

export function DialogHost() {
  const spec = useSyncExternalStore(
    (f) => { subs.add(f); return () => subs.delete(f); },
    () => current,
    () => current,
  );
  const [form, setForm] = useState<unknown>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setForm(spec ? (spec.initial ?? null) : null); }, [spec]);
  useEffect(() => {
    if (!spec) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); close(null); } };
    document.addEventListener("keydown", onKey, true);
    const t = setTimeout(
      () => bodyRef.current?.querySelector<HTMLElement>("input:not([type=file]),select,textarea")?.focus(),
      40,
    );
    return () => { document.removeEventListener("keydown", onKey, true); clearTimeout(t); };
  }, [spec]);

  if (!spec) return null;
  const body = typeof spec.body === "function"
    ? (spec.body as unknown as (f: unknown, s: (v: unknown) => void) => ReactNode)(form, setForm)
    : spec.body;

  return (
    <div className="veil" onMouseDown={(e) => { if (e.target === e.currentTarget) close(null); }}>
      <div className="modal" style={spec.width ? { width: `min(${spec.width}px, 94vw)` } : undefined}
        role="dialog" aria-modal="true" aria-label={spec.title}>
        <header className="flex items-center gap-3 border-b border-[var(--line-soft)] px-4 py-3.5">
          <h2 className="m-0 text-[14px] font-semibold">{spec.title}</h2>
          <button className="ml-auto grid h-7 w-7 place-items-center rounded text-[var(--muted)] hover:bg-[var(--panel-3)] hover:text-white"
            aria-label={tr("Cerrar")} onClick={() => close(null)}>
            <X size={16} />
          </button>
        </header>
        <div className="modal-body" ref={bodyRef}>{body}</div>
        <div className="flex justify-end gap-2 border-t border-[var(--line-soft)] px-4 py-3">
          {spec.buttons.map((b, i) => (
            <button key={i} className={`btn ${b.kind ?? ""}`}
              onClick={() => close(spec.resolveWith
                ? (spec.resolveWith as unknown as (bv: unknown, f: unknown) => unknown)(b.value, form)
                : b.value)}>
              {b.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

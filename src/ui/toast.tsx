import { useSyncExternalStore } from "react";

export type ToastKind = "info" | "ok" | "warn" | "error";
interface Item { id: number; kind: ToastKind; msg: string }

let items: Item[] = [];
const subs = new Set<() => void>();
let seq = 0;
const emit = () => subs.forEach((f) => f());

function push(msg: string, kind: ToastKind, ms: number) {
  const id = ++seq;
  items = [...items, { id, kind, msg }];
  emit();
  setTimeout(() => { items = items.filter((t) => t.id !== id); emit(); }, ms);
}

export const toast = {
  info: (m: string) => push(m, "info", 4200),
  ok: (m: string) => push(m, "ok", 4200),
  warn: (m: string) => push(m, "warn", 6000),
  error: (m: string) => push(m, "error", 7000),
};

export function Toasts() {
  const list = useSyncExternalStore(
    (f) => { subs.add(f); return () => subs.delete(f); },
    () => items,
    () => items,
  );
  return (
    <div className="pointer-events-none fixed right-4 bottom-10 z-[400] flex flex-col gap-2">
      {list.map((t) => (
        <div key={t.id} role="status" className={`toast toast-${t.kind} pointer-events-auto`}>
          {t.msg}
        </div>
      ))}
    </div>
  );
}

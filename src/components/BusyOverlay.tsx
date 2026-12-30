import { useStore } from "@/store/useStore";

export function BusyOverlay() {
  const busy = useStore((s) => s.busy);
  if (!busy) return null;
  return (
    <div className="fixed inset-0 z-[350] grid place-items-center bg-[rgba(8,10,14,.55)]" role="status" aria-live="polite">
      <div className="flex items-center gap-3 rounded-lg border border-[var(--line)] bg-[var(--panel)] px-5 py-4">
        <span className="spin" />
        <span>{busy}</span>
      </div>
    </div>
  );
}

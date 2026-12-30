import { useEffect } from "react";
import { setSt, st, useStore } from "@/store/useStore";
import { history } from "@/store/history";
import { pageService, targets } from "@/services/pageService";
import { objectService } from "@/services/objectService";
import { findService } from "@/services/findService";
import { saveAs } from "@/services/exportService";
import { clamp } from "@/utils/pdfUtils";

export const goPage = (i: number) => {
  const s = st();
  if (!s.pdf) return;
  const n = clamp(i, 0, s.pageIds.length - 1);
  if (n === s.cur) return;
  setSt({ cur: n, selObj: null });
};

export const zoomBy = (f: number) => {
  const s = st();
  if (!s.pdf) return;
  setSt({ fitMode: "custom", zoom: clamp(s.zoom * f, 0.15, 6) });
};

export function useKeyboard(openPicker: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      const typing = !!el?.closest?.("input,textarea,select,[contenteditable=true]");
      const mod = e.ctrlKey || e.metaKey;
      const s = st();
      const k = e.key.toLowerCase();

      if (mod && k === "o") { e.preventDefault(); openPicker(); return; }
      if (mod && k === "s") { e.preventDefault(); void saveAs(e.shiftKey); return; }
      if (mod && k === "z") { e.preventDefault(); void (e.shiftKey ? history.redo() : history.undo()); return; }
      if (mod && k === "y") { e.preventDefault(); void history.redo(); return; }
      if (mod && k === "f" && s.pdf) { e.preventDefault(); findService.open(false); return; }
      if (mod && k === "h" && s.pdf) { e.preventDefault(); findService.open(true); return; }
      if (mod && (e.key === "+" || e.key === "=")) { e.preventDefault(); zoomBy(1.2); return; }
      if (mod && e.key === "-") { e.preventDefault(); zoomBy(1 / 1.2); return; }
      if (mod && k === "a" && !typing && s.pdf) {
        e.preventDefault();
        setSt({ sel: new Set(s.pageIds.map((_, i) => i)) });
        useStore.getState().bump();
        return;
      }
      if (typing) return;
      if (e.key === "Escape") {
        if (s.find.open) findService.close();
        else setSt({ tool: "select" });
        return;
      }
      if (e.key === "F3") { e.preventDefault(); e.shiftKey ? findService.prev() : findService.next(); return; }
      if (e.key === "ArrowLeft") { goPage(s.cur - 1); return; }
      if (e.key === "ArrowRight") { goPage(s.cur + 1); return; }
      if (e.key === "Delete" || e.key === "Backspace") {
        if (s.selObj) { e.preventDefault(); objectService.remove(s.selObj); }
        else if (s.pdf && s.sel.size) { e.preventDefault(); void pageService.remove(targets()); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [openPicker]);

  useEffect(() => {
    const onLeave = (e: BeforeUnloadEvent) => { if (st().dirty) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, []);
}

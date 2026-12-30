import { tr } from "@/i18n";
import type { Snapshot } from "@/types";
import { setSt, st, useStore } from "./useStore";
import { reloadViewer } from "@/services/pdfService";
import { toast } from "@/ui/toast";

const MAX = 24;

function snapshot(label: string): Snapshot {
  const s = st();
  return {
    label,
    bytes: s.bytes!,                       // los bytes son inmutables: se comparten por referencia
    pageIds: s.pageIds.slice(),
    rot: { ...s.rot },
    objects: structuredClone(s.objects),
    redactions: structuredClone(s.redactions),
    cur: s.cur,
  };
}

export const history = {
  reset(label: string) {
    setSt({ history: [snapshot(label)], histIdx: 0, dirty: false });
  },
  push(label: string) {
    const s = st();
    const stack = s.history.slice(0, s.histIdx + 1);
    stack.push(snapshot(label));
    if (stack.length > MAX) stack.shift();
    setSt({ history: stack, histIdx: stack.length - 1, dirty: true });
  },
  canUndo: () => st().histIdx > 0,
  canRedo: () => st().histIdx < st().history.length - 1,

  async apply(to: Snapshot, structural: boolean) {
    const patch = {
      pageIds: to.pageIds.slice(),
      rot: { ...to.rot },
      objects: structuredClone(to.objects),
      redactions: structuredClone(to.redactions),
      cur: Math.min(to.cur, to.pageIds.length - 1),
      selObj: null,
      sel: new Set<number>(),
      dirty: true,
    };
    if (structural) await reloadViewer({ ...patch, bytes: to.bytes });
    else setSt(patch);
    useStore.getState().bump();
  },
  async undo() {
    const s = st();
    if (s.busy || s.histIdx <= 0) return;
    const from = s.history[s.histIdx];
    const to = s.history[s.histIdx - 1];
    setSt({ busy: tr("Actualizando el documento…") });
    try {
      await this.apply(to, from.bytes !== to.bytes);
      setSt({ histIdx: s.histIdx - 1 });
    } finally { setSt({ busy: null }); }
    toast.info(tr("Deshecho: ") + from.label);
  },
  async redo() {
    const s = st();
    if (s.busy || s.histIdx >= s.history.length - 1) return;
    const from = s.history[s.histIdx];
    const to = s.history[s.histIdx + 1];
    setSt({ busy: tr("Actualizando el documento…") });
    try {
      await this.apply(to, from.bytes !== to.bytes);
      setSt({ histIdx: s.histIdx + 1 });
    } finally { setSt({ busy: null }); }
    toast.info(tr("Rehecho: ") + to.label);
  },
};

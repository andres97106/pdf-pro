import { tr } from "@/i18n";
import { OBJECT_LABEL } from "@/components/toolLabels";
import { curPid, objectsOf, setSt, st, useStore } from "@/store/useStore";
import { history } from "@/store/history";
import { uid } from "@/utils/pdfUtils";
import type { PdfObject } from "@/types";

export const objectService = {
  current: () => objectsOf(curPid()),

  add<T extends PdfObject>(obj: Omit<T, "id">, label: string): T {
    const full = { ...obj, id: uid() } as T;
    this.current().push(full);
    setSt({ selObj: full.id });
    history.push(label);
    useStore.getState().bump();
    return full;
  },

  find(id: string | null): PdfObject | null {
    if (!id) return null;
    const objs = st().objects;
    for (const pid of Object.keys(objs)) {
      const o = objs[pid].find((x) => x.id === id);
      if (o) return o;
    }
    return null;
  },

  remove(id: string) {
    const objs = st().objects;
    for (const pid of Object.keys(objs)) {
      const i = objs[pid].findIndex((x) => x.id === id);
      if (i >= 0) {
        const type = objs[pid][i].type;
        objs[pid].splice(i, 1);
        if (st().selObj === id) setSt({ selObj: null });
        history.push(tr("Objeto eliminado ({0})", tr(OBJECT_LABEL[type])));
        useStore.getState().bump();
        return;
      }
    }
  },

  update(id: string, patch: Record<string, unknown>, label?: string) {
    const o = this.find(id);
    if (!o) return;
    Object.assign(o, patch);
    if (label) history.push(label);
    useStore.getState().bump();
  },
};

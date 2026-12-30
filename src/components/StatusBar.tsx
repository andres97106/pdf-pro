import { tr } from "@/i18n";
import { useShallow } from "zustand/react/shallow";
import { useStore } from "@/store/useStore";
import { bytesToSize } from "@/utils/pdfUtils";
import { TOOL_LABEL } from "./toolLabels";

export function StatusBar() {
  const { name, size, pageIds, dirty, tool, hasDoc } = useStore(useShallow((s) => ({
    name: s.name, size: s.size, pageIds: s.pageIds.length, dirty: s.dirty, tool: s.tool, hasDoc: !!s.pdf,
  })));
  return (
    <footer className="flex h-6.5 items-center gap-3.5 border-t border-[var(--line)] bg-[var(--panel)] px-3 text-[11px] text-[var(--muted)]">
      <span>{tr("Archivo:")}{" "}<span className="mono text-[#c6cedb]">{hasDoc ? name : "—"}</span></span>
      <span>{tr("Páginas:")}{" "}<span className="mono text-[#c6cedb]">{pageIds}</span></span>
      <span>{tr("Tamaño:")}{" "}<span className="mono text-[#c6cedb]">{hasDoc ? bytesToSize(size) : "—"}</span></span>
      {dirty && <span className="text-[var(--warn)]">{tr("● Cambios sin guardar")}</span>}
      <span className="flex-1" />
      {hasDoc && <span>{tr("Herramienta:")}{" "}{tr(TOOL_LABEL[tool])}</span>}
    </footer>
  );
}

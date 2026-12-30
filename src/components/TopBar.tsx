import { setLang, tr, useLang } from "@/i18n";
import {
  FolderOpen, Save, Undo2, Redo2, Search, ZoomIn, ZoomOut, Download,
} from "lucide-react";
import { useStore } from "@/store/useStore";
import { history } from "@/store/history";
import { saveAs } from "@/services/exportService";
import { findService } from "@/services/findService";
import { zoomBy } from "@/hooks/useKeyboard";
import { MenuBar, type MenuActions } from "./MenuBar";

export function TopBar({ actions }: { actions: MenuActions }) {
  const hasDoc = useStore((s) => !!s.pdf);
  const histIdx = useStore((s) => s.histIdx);
  const histLen = useStore((s) => s.history.length);

  const other = useLang() === "es" ? "en" : "es";
  const otherName = other === "en" ? "Switch to English" : "Cambiar a español";

  const quick = [
    { icon: FolderOpen, title: tr("Abrir PDF (Ctrl+O)"), run: actions.open, on: true },
    { icon: Save, title: tr("Guardar (Ctrl+S)"), run: () => void saveAs(false), on: hasDoc },
    { icon: Undo2, title: tr("Deshacer (Ctrl+Z)"), run: () => void history.undo(), on: histIdx > 0 },
    { icon: Redo2, title: tr("Rehacer (Ctrl+Y)"), run: () => void history.redo(), on: histIdx < histLen - 1 },
    { icon: Search, title: tr("Buscar texto (Ctrl+F)"), run: () => findService.open(false), on: hasDoc },
    { icon: ZoomOut, title: tr("Alejar"), run: () => zoomBy(1 / 1.2), on: hasDoc },
    { icon: ZoomIn, title: tr("Acercar"), run: () => zoomBy(1.2), on: hasDoc },
    { icon: Download, title: tr("Descargar PDF editado"), run: () => void saveAs(true), on: hasDoc },
  ];

  return (
    <header className="relative z-[60] flex h-11 items-center gap-1 border-b border-[var(--line)] bg-[var(--panel)] px-2.5">
      <div className="mr-1 flex h-6 flex-none whitespace-nowrap items-center gap-2 border-r border-[var(--line)] pr-3">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M5 2.5h8.5L19 8v13.5H5z" stroke="#2ac0d4" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M13.5 2.5V8H19" stroke="#2ac0d4" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M8.5 12h7M8.5 15.5h7M8.5 19h4" stroke="#95a0b2" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
        <span className="text-sm text-[#cfd6e2]">PDF <b className="font-bold text-[var(--accent)]">Pro</b></span>
      </div>

      <MenuBar actions={actions} />

      <div className="ml-2.5 flex items-center gap-0.5 border-l border-[var(--line)] pl-2.5">
        {quick.map(({ icon: Icon, title, run, on }) => (
          <button key={title} className="qb" title={title} aria-label={title} disabled={!on} onClick={run}>
            <Icon size={16} />
          </button>
        ))}
      </div>

      <div className="flex-1" />
      <button className="mbtn flex-none" lang={other} title={otherName} aria-label={otherName} onClick={() => setLang(other)}>
        {other.toUpperCase()}
      </button>
      <div className="hidden items-center gap-1.5 rounded-full xl:flex border border-[var(--line)] px-2.5 py-1 text-[11px] whitespace-nowrap text-[var(--muted)]">
        <span className="h-1.5 w-1.5 rounded-full bg-[var(--ok)] shadow-[0_0_0_3px_rgba(94,201,138,.15)]" />
        {tr("Tu documento se procesa localmente en tu navegador")}
      </div>
    </header>
  );
}

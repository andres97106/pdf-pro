import { tr } from "@/i18n";

export function Welcome({ onOpen }: { onOpen: () => void }) {
  return (
    <div className="grid flex-1 place-items-center bg-[var(--stage)]">
      <div className="w-[min(430px,86vw)] rounded-xl border border-dashed border-[#5c6577] bg-[rgba(20,23,28,.35)] px-8 py-9 text-center">
        <svg width="44" height="44" viewBox="0 0 24 24" fill="none" className="mx-auto" aria-hidden="true">
          <path d="M5 2.5h8.5L19 8v13.5H5z" stroke="#2ac0d4" strokeWidth="1.2" strokeLinejoin="round" />
          <path d="M13.5 2.5V8H19" stroke="#2ac0d4" strokeWidth="1.2" strokeLinejoin="round" />
        </svg>
        <h1 className="mt-3.5 mb-1.5 text-[19px] font-semibold">{tr("Abre un PDF para empezar")}</h1>
        <p className="mx-auto mb-5 text-[12.5px] leading-relaxed text-[#c2cad8]">
          {tr("Arrastra un archivo aquí o selecciónalo desde tu equipo. Todo el procesamiento ocurre en esta pestaña: el documento nunca sale de tu computador.")}
        </p>
        <button className="btn-primary" onClick={onOpen}>{tr("Abrir PDF")}</button>
        <small className="mt-3.5 block text-[11px] text-[var(--muted-2)]">
          {tr("También puedes combinar o dividir archivos desde el menú Archivo.")}
        </small>
      </div>
    </div>
  );
}

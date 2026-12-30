import { tr } from "@/i18n";
import { st, setSt } from "@/store/useStore";
import { openDialog } from "@/ui/DialogHost";
import { OCR_LANGS, runOcr } from "@/services/ocrService";
import { scannedPages } from "@/services/textService";
import { toast } from "@/ui/toast";

interface Form { scope: string; langs: string[] }

export async function openOcrDialog() {
  if (!st().pdf) return;
  setSt({ busy: tr("Analizando páginas…") });
  let scanned: number[] = [];
  try { scanned = await scannedPages(); } catch { /* seguimos igual */ }
  setSt({ busy: null });

  const n = st().pageIds.length;
  const initial: Form = { scope: scanned.length ? "scanned" : "cur", langs: ["spa", "eng"] };

  const res = (await openDialog<Form>({
    title: tr("Reconocimiento de texto (OCR)"),
    width: 580,
    initial,
    body: (form, setForm) => {
      const f = (form as Form) ?? initial;
      const toggle = (code: string) =>
        setForm({ ...f, langs: f.langs.includes(code) ? f.langs.filter((x) => x !== code) : [...f.langs, code] });
      return (
        <>
          <p className="mt-0">
            {scanned.length
              ? <>{tr("Detecté")}{" "}<b>{scanned.length}{" "}{tr("de")}{" "}{n}{" "}{tr("páginas sin texto seleccionable")}</b> ({scanned.slice(0, 8).map((i) => i + 1).join(", ")}{scanned.length > 8 ? "…" : ""}{tr("). Son las candidatas típicas a un escaneo.")}</>
              : <>{tr("Todas las páginas ya tienen texto seleccionable, así que probablemente no necesitas OCR. Puedes ejecutarlo igual si el texto extraído es incorrecto.")}</>}
          </p>
          <div className="mb-2 flex items-center gap-2">
            <span className="lbl w-16">{tr("Alcance")}</span>
            <select value={f.scope} onChange={(e) => setForm({ ...f, scope: e.target.value })}>
              {scanned.length > 0 && <option value="scanned">{tr("Solo las")}{" "}{scanned.length}{" "}{tr("páginas sin texto")}</option>}
              <option value="cur">{tr("Solo la página actual (")}{st().cur + 1})</option>
              <option value="all">{tr("Todas las páginas (")}{n})</option>
            </select>
          </div>
          <span className="lbl">{tr("Idiomas del documento")}</span>
          <div className="mt-2 mb-1 grid grid-cols-2 gap-x-3.5 gap-y-1">
            {OCR_LANGS.map(([code, label]) => (
              <label key={code} className="flex items-center gap-2 text-xs text-[#ced5e2]">
                <input type="checkbox" className="!w-auto" checked={f.langs.includes(code)} onChange={() => toggle(code)} />
                {tr(label)}
              </label>
            ))}
          </div>
          <div className="warnbox">
            {tr("El motor de OCR (~5 MB) y el modelo de cada idioma (~10 MB) se descargan la primera vez desde el CDN de jsDelivr y quedan en la caché del navegador.")}{" "}<b>{tr("Tu documento no se envía a ningún sitio:")}</b>{" "}{tr("lo que viaja por la red es el programa, no tus páginas. Cada idioma extra mejora el reconocimiento mixto pero lo hace más lento. Calcula entre 3 y 15 segundos por página.")}
          </div>
        </>
      );
    },
    buttons: [{ label: tr("Cancelar"), value: null }, { label: tr("Ejecutar OCR"), kind: "primary", value: "ok" }],
    resolveWith: (b, f) => (b === null ? null : f),
  })) as Form | null;

  if (!res) return;
  if (!res.langs.length) { toast.warn(tr("Elige al menos un idioma.")); return; }
  const pages = res.scope === "all" ? st().pageIds.map((_, i) => i)
    : res.scope === "cur" ? [st().cur] : scanned;
  if (!pages.length) { toast.warn(tr("No hay páginas que procesar.")); return; }
  await runOcr(pages, res.langs.join("+"));
}

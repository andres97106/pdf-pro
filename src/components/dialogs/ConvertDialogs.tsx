import { tr } from "@/i18n";
import { st, setSt } from "@/store/useStore";
import { openDialog } from "@/ui/DialogHost";
import { compressPdf, exportImages, pagesWithText, type ImgFormat } from "@/services/convertService";
import { bytesToSize } from "@/utils/pdfUtils";

interface ImgForm { scope: string; dpi: number; format: ImgFormat; quality: number }

export async function openExportImagesDialog() {
  const n = st().pageIds.length;
  if (!n) return;
  const initial: ImgForm = { scope: "all", dpi: 150, format: "image/jpeg", quality: 0.92 };

  const res = (await openDialog<ImgForm>({
    title: tr("Exportar páginas como imágenes"),
    width: 540,
    initial,
    body: (form, setForm) => {
      const f = (form as ImgForm) ?? initial;
      return (
        <>
          <p className="mt-0">{tr("Cada página se descarga como un archivo de imagen independiente.")}</p>
          <div className="mb-2 flex items-center gap-2">
            <span className="lbl w-20">{tr("Páginas")}</span>
            <select value={f.scope} onChange={(e) => setForm({ ...f, scope: e.target.value })}>
              <option value="all">{tr("Todas (")}{n})</option>
              <option value="cur">{tr("Solo la actual (")}{st().cur + 1})</option>
              {st().sel.size > 0 && <option value="sel">{tr("Las")}{" "}{st().sel.size}{" "}{tr("seleccionadas")}</option>}
            </select>
          </div>
          <div className="mb-2 flex items-center gap-2">
            <span className="lbl w-20">{tr("Formato")}</span>
            <select value={f.format} onChange={(e) => setForm({ ...f, format: e.target.value as ImgFormat })}>
              <option value="image/jpeg">{tr("JPG · archivos pequeños")}</option>
              <option value="image/png">{tr("PNG · sin pérdida, más pesado")}</option>
            </select>
          </div>
          <div className="mb-2 flex items-center gap-2">
            <span className="lbl w-20">{tr("Resolución")}</span>
            <select value={f.dpi} onChange={(e) => setForm({ ...f, dpi: parseInt(e.target.value, 10) })}>
              <option value={96}>{tr("96 DPI · pantalla")}</option>
              <option value={150}>{tr("150 DPI · uso general")}</option>
              <option value={300}>{tr("300 DPI · impresión")}</option>
              <option value={600}>{tr("600 DPI · máxima calidad")}</option>
            </select>
          </div>
          {f.format === "image/jpeg" && (
            <div className="mb-2 flex items-center gap-2">
              <span className="lbl w-20">{tr("Calidad")}</span>
              <input type="range" min={0.4} max={1} step={0.02} value={f.quality}
                onChange={(e) => setForm({ ...f, quality: parseFloat(e.target.value) })} />
              <span className="mono w-10 text-[11px] text-[var(--muted)]">{Math.round(f.quality * 100)}%</span>
            </div>
          )}
          <div className="warnbox">
            {tr("A 600 DPI cada página ocupa bastante memoria mientras se genera. Si el documento es largo, exporta por tramos usando la selección de páginas.")}
          </div>
        </>
      );
    },
    buttons: [{ label: tr("Cancelar"), value: null }, { label: tr("Exportar"), kind: "primary", value: "ok" }],
    resolveWith: (b, f) => (b === null ? null : f),
  })) as ImgForm | null;
  if (!res) return;

  const pages = res.scope === "all" ? st().pageIds.map((_, i) => i)
    : res.scope === "cur" ? [st().cur]
    : [...st().sel].sort((a, b) => a - b);
  await exportImages(pages, res.dpi, res.format, res.quality);
}

interface CompForm { dpi: number; quality: number }

export async function openCompressDialog() {
  const n = st().pageIds.length;
  if (!n) return;
  setSt({ busy: tr("Analizando el documento…") });
  let withText = 0;
  try { withText = await pagesWithText(); } catch { /* seguimos igual */ }
  setSt({ busy: null });

  const textHeavy = withText > n / 2;
  const initial: CompForm = { dpi: 120, quality: 0.7 };

  const res = (await openDialog<CompForm>({
    title: tr("Comprimir PDF"),
    width: 580,
    initial,
    body: (form, setForm) => {
      const f = (form as CompForm) ?? initial;
      return (
        <>
          <p className="mt-0">
            {tr("El documento pesa")}{" "}<b>{bytesToSize(st().size)}</b>{" "}{tr("y tiene")}{" "}{n}{" "}{tr("página(s), de las cuales")}{" "}
            <b>{withText}{" "}{tr("con texto seleccionable")}</b>.
          </p>
          {textHeavy ? (
            <div className="dangerbox">
              <b>{tr("Esto probablemente empeorará tu archivo.")}</b>{" "}{tr("La compresión funciona convirtiendo cada página en una imagen, y este documento es principalmente texto. El resultado sería más pesado, borroso al ampliar y sin texto buscable ni seleccionable.")}
              <br /><br />
              {tr("Comprimir sólo compensa en escaneos y documentos llenos de fotos. Volver a guardar un PDF de texto sin pérdida ahorra alrededor de un 2 %, así que no lo ofrezco como si fuera una función.")}
            </div>
          ) : (
            <div className="warnbox">
              {tr("El documento parece contener sobre todo imágenes, que es justo donde comprimir compensa. Aun así, las páginas resultantes quedarán como imagen: si alguna tenía texto seleccionable, lo perderá.")}
            </div>
          )}
          <div className="mt-3 mb-2 flex items-center gap-2">
            <span className="lbl w-20">{tr("Resolución")}</span>
            <select value={f.dpi} onChange={(e) => setForm({ ...f, dpi: parseInt(e.target.value, 10) })}>
              <option value={72}>{tr("72 DPI · máxima reducción")}</option>
              <option value={120}>{tr("120 DPI · equilibrado")}</option>
              <option value={150}>{tr("150 DPI · conservador")}</option>
              <option value={200}>{tr("200 DPI · apenas reduce")}</option>
            </select>
          </div>
          <div className="mb-2 flex items-center gap-2">
            <span className="lbl w-20">{tr("Calidad")}</span>
            <input type="range" min={0.3} max={0.95} step={0.05} value={f.quality}
              onChange={(e) => setForm({ ...f, quality: parseFloat(e.target.value) })} />
            <span className="mono w-10 text-[11px] text-[var(--muted)]">{Math.round(f.quality * 100)}%</span>
          </div>
          <div className="note-inline mt-3">
            {tr("Se descargará una copia comprimida y se te dirá cuánto pesa comparada con la original. El documento abierto aquí no se toca.")}
          </div>
        </>
      );
    },
    buttons: [{ label: tr("Cancelar"), value: null }, { label: tr("Comprimir"), kind: "primary", value: "ok" }],
    resolveWith: (b, f) => (b === null ? null : f),
  })) as CompForm | null;
  if (!res) return;
  await compressPdf(res.dpi, res.quality);
}

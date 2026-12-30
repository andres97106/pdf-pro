import { tr } from "@/i18n";
import { useRef, useState } from "react";
import { openDialog } from "@/ui/DialogHost";
import { placeSignature, signatureFromImage, signatureFromText, trimCanvas } from "@/services/signService";
import { toast } from "@/ui/toast";

type Mode = "draw" | "type" | "load";

/** El resultado se deja en este objeto porque el lienzo y la imagen viven en
 *  refs; el diálogo sólo devuelve qué modo eligió el usuario. */
const out: { draw: HTMLCanvasElement | null; typed: string | null; loaded: string | null; white: boolean } = {
  draw: null, typed: null, loaded: null, white: true,
};

function SignBody({ mode, setMode }: { mode: Mode; setMode: (m: Mode) => void }) {
  const padRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [color, setColor] = useState("#12213f");
  const [width, setWidth] = useState(3);
  const [name, setName] = useState("");
  const [font, setFont] = useState("'Segoe Script','Brush Script MT',cursive");
  const [tColor, setTColor] = useState("#12213f");
  const [preview, setPreview] = useState<string | null>(null);

  const initPad = (c: HTMLCanvasElement | null) => {
    padRef.current = c;
    if (c && !c.width) {
      requestAnimationFrame(() => { c.width = c.clientWidth * 2; c.height = c.clientHeight * 2; out.draw = c; });
    }
  };
  const pos = (e: React.PointerEvent) => {
    const c = padRef.current!;
    const r = c.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (c.width / r.width), y: (e.clientY - r.top) * (c.height / r.height) };
  };

  return (
    <>
      <div className="mb-3 flex gap-1">
        {(["draw", "type", "load"] as Mode[]).map((m) => (
          <button key={m} onClick={() => setMode(m)}
            className={`rounded border px-3 py-1.5 text-xs ${mode === m
              ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
              : "border-[var(--line-soft)] bg-[var(--panel-2)] text-[var(--muted)]"}`}>
            {m === "draw" ? tr("Dibujar") : m === "type" ? tr("Escribir") : tr("Cargar imagen")}
          </button>
        ))}
      </div>

      {mode === "draw" && (
        <>
          <canvas ref={initPad} className="sigpad"
            onPointerDown={(e) => {
              const c = padRef.current!;
              drawing.current = true;
              out.draw = c;
              c.setPointerCapture(e.pointerId);
              const ctx = c.getContext("2d")!;
              ctx.strokeStyle = color;
              ctx.lineWidth = width * 2;
              ctx.lineCap = ctx.lineJoin = "round";
              const p = pos(e);
              ctx.beginPath();
              ctx.moveTo(p.x, p.y);
            }}
            onPointerMove={(e) => {
              if (!drawing.current) return;
              const ctx = padRef.current!.getContext("2d")!;
              const p = pos(e);
              ctx.lineTo(p.x, p.y);
              ctx.stroke();
            }}
            onPointerUp={() => { drawing.current = false; }} />
          <div className="mt-2 flex items-center gap-2">
            <button className="btn !px-3 !py-1"
              onClick={() => { const c = padRef.current!; c.getContext("2d")!.clearRect(0, 0, c.width, c.height); }}>
              {tr("Borrar")}
            </button>
            <span className="lbl">Color</span>
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
            <span className="lbl">{tr("Trazo")}</span>
            <input type="range" min={1} max={8} step={0.5} value={width} className="!w-24"
              onChange={(e) => setWidth(parseFloat(e.target.value))} />
            <span className="text-[11px] text-[var(--muted)]">{tr("Mouse, lápiz o dedo")}</span>
          </div>
        </>
      )}

      {mode === "type" && (
        <>
          <div className="mb-2 flex items-center gap-2">
            <span className="lbl w-16">{tr("Nombre")}</span>
            <input type="text" placeholder={tr("Tu nombre")} value={name}
              onChange={(e) => { setName(e.target.value); out.typed = e.target.value; }} />
          </div>
          <div className="mb-2 flex items-center gap-2">
            <span className="lbl w-16">{tr("Estilo")}</span>
            <select value={font} onChange={(e) => setFont(e.target.value)}>
              <option value="'Segoe Script','Brush Script MT',cursive">{tr("Manuscrita")}</option>
              <option value="Georgia,'Times New Roman',serif">{tr("Serif clásica")}</option>
              <option value="'Segoe UI',Helvetica,sans-serif">{tr("Sans moderna")}</option>
            </select>
          </div>
          <div className="mb-2 flex items-center gap-2">
            <span className="lbl w-16">Color</span>
            <input type="color" value={tColor} onChange={(e) => setTColor(e.target.value)} />
          </div>
          <div className="sigprev">
            <span style={{ fontFamily: font, fontSize: 30, color: name ? tColor : "#8b93a1" }}>
              {name || tr("Escribe tu nombre")}
            </span>
          </div>
          <input type="hidden" data-font={font} data-color={tColor} />
        </>
      )}

      {mode === "load" && (
        <>
          <p className="mt-0 text-[var(--muted)]">{tr("Sube una foto o escaneo de tu firma (PNG o JPG).")}</p>
          <input type="file" accept="image/png,image/jpeg" className="!w-auto"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const r = new FileReader();
              r.onload = () => { out.loaded = String(r.result); setPreview(String(r.result)); };
              r.readAsDataURL(f);
            }} />
          <label className="mt-2.5 flex items-center gap-2 text-xs">
            <input type="checkbox" className="!w-auto" defaultChecked
              onChange={(e) => { out.white = e.target.checked; }} />
            {tr("Quitar el fondo blanco de la imagen")}
          </label>
          <div className="sigprev">
            {preview ? <img src={preview} alt={tr("Vista previa de la firma")} />
              : <span className="text-xs text-[#8b93a1]">{tr("Sin imagen")}</span>}
          </div>
        </>
      )}

      <div className="warnbox">
        <b>{tr("Qué es y qué no es:")}</b>{" "}{tr("esto inserta una firma")}{" "}<i>{tr("visual")}</i>{" "}{tr("dentro del PDF. No es una firma digital certificada: no lleva certificado, ni sello de tiempo, ni detecta modificaciones posteriores. Para eso hace falta infraestructura criptográfica que esta aplicación no tiene.")}
      </div>
      <input type="hidden" data-typed-font={font} data-typed-color={tColor} />
    </>
  );
}

export async function openSignDialog() {
  out.draw = null; out.typed = null; out.loaded = null; out.white = true;
  let typedFont = "'Segoe Script','Brush Script MT',cursive";
  let typedColor = "#12213f";

  const mode = (await openDialog<Mode>({
    title: tr("Firmar PDF"),
    width: 620,
    initial: "draw",
    body: (form, setForm) => {
      const el = document.querySelector<HTMLInputElement>("[data-typed-font]");
      if (el) { typedFont = el.dataset.typedFont!; typedColor = el.dataset.typedColor!; }
      return <SignBody mode={(form as Mode) ?? "draw"} setMode={(m) => setForm(m)} />;
    },
    buttons: [{ label: tr("Cancelar"), value: null }, { label: tr("Colocar firma"), kind: "primary", value: "ok" }],
    resolveWith: (b, f) => (b === null ? null : (f ?? "draw")),
  })) as Mode | null;
  if (!mode) return;

  let png: string | null = null;
  if (mode === "draw") {
    if (!out.draw) { toast.warn(tr("Dibuja la firma antes de colocarla.")); return; }
    png = trimCanvas(out.draw);
    if (!png) { toast.warn(tr("El lienzo está vacío: dibuja la firma antes de colocarla.")); return; }
  } else if (mode === "type") {
    const typed = (out.typed ?? "").trim();
    if (!typed) { toast.warn(tr("Escribe un nombre para generar la firma.")); return; }
    png = signatureFromText(typed, typedFont, typedColor);
  } else {
    if (!out.loaded) { toast.warn(tr("Selecciona una imagen de firma.")); return; }
    png = await signatureFromImage(out.loaded, out.white);
  }
  if (png) await placeSignature(png);
}

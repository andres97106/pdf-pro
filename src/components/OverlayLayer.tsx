import { tr } from "@/i18n";
import { useEffect, useRef, useState } from "react";
import { curPid, marksOf, objectsOf, setSt, st, useStore } from "@/store/useStore";
import { history } from "@/store/history";
import { objectService } from "@/services/objectService";
import { editTextAt } from "@/services/editTextService";
import { boxToScreen, toPdf, toScreen } from "@/hooks/useViewport";
import { uid } from "@/utils/pdfUtils";
import type { InkObj, NoteObj, PdfObject, RedactRect, ShapeObj, TextObj } from "@/types";
import { isSeg } from "@/types";

type Mode = "move" | "resize" | "create" | null;
type Draft = PdfObject | (RedactRect & { __red: true }) | null;

const SHAPE_TOOLS = ["highlight", "rect", "ellipse"] as const;
const SEG_TOOLS = ["line", "arrow", "underline", "strike"] as const;

/** Capa de objetos sobre el lienzo: formas en SVG, texto e imágenes en DOM
 *  para poder editarlos en vivo. Todo se guarda en espacio PDF, así que el
 *  zoom y la rotación no deforman las coordenadas. */
export function OverlayLayer() {
  const vp = useStore((s) => s.vp);
  const tool = useStore((s) => s.tool);
  const selObj = useStore((s) => s.selObj);
  const cur = useStore((s) => s.cur);
  const matches = useStore((s) => s.find.matches);
  const findIdx = useStore((s) => s.find.idx);
  useStore((s) => s.overlayTick);   // fuerza el repintado tras mutar objetos

  const ref = useRef<HTMLDivElement>(null);
  const mode = useRef<Mode>(null);
  const draft = useRef<Draft>(null);
  const orig = useRef<PdfObject | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const [, force] = useState(0);
  const repaint = () => force((n) => n + 1);

  const pid = st().pageIds[cur];
  const objs = pid ? (st().objects[pid] ?? []) : [];
  const marks = pid ? (st().redactions[pid] ?? []) : [];

  // permite que un servicio pida entrar en modo edición de un texto recién creado
  useEffect(() => {
    const onEdit = (e: Event) => startEditing((e as CustomEvent<string>).detail);
    window.addEventListener("pdfpro:edit-object", onEdit);
    return () => window.removeEventListener("pdfpro:edit-object", onEdit);
  }, []);

  function startEditing(id: string) {
    setTimeout(() => {
      const el = ref.current?.querySelector<HTMLElement>(`.obj[data-id="${id}"]`);
      const o = objectService.find(id) as TextObj | null;
      if (!el || !o) return;
      el.setAttribute("contenteditable", "true");
      el.focus();
      const range = document.createRange();
      range.selectNodeContents(el);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
      const commit = () => {
        el.removeAttribute("contenteditable");
        const txt = el.innerText.replace(/\u00A0/g, " ").replace(/\n$/, "");
        if (txt !== o.text) { o.text = txt; history.push(tr("Texto editado")); }
        repaint();
      };
      el.addEventListener("blur", commit, { once: true });
      el.addEventListener("keydown", (ev) => {
        ev.stopPropagation();
        if (ev.key === "Escape" || (ev.key === "Enter" && (ev.ctrlKey || ev.metaKey))) el.blur();
      });
    }, 40);
  }

  if (!vp) return <div className="olay" ref={ref} />;

  const local = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return { sx: e.clientX - r.left, sy: e.clientY - r.top };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const target = e.target as HTMLElement;
    const { sx, sy } = local(e);
    const p = toPdf(vp, sx, sy);
    const style = st().style;

    if (target.dataset.resize) {
      mode.current = "resize";
      draft.current = objectService.find(target.dataset.resize);
      orig.current = structuredClone(draft.current!);
      start.current = p;
      ref.current!.setPointerCapture(e.pointerId);
      e.preventDefault();
      return;
    }

    const domId = target.closest?.(".obj")?.getAttribute("data-id");
    const svgId = target.classList?.contains("shape") ? target.getAttribute("data-id") : null;
    const id = domId ?? svgId;

    if (tool === "select") {
      if (id && target.closest(".obj")?.getAttribute("contenteditable") !== "true") {
        setSt({ selObj: id });
        draft.current = objectService.find(id);
        orig.current = structuredClone(draft.current!);
        start.current = p;
        mode.current = "move";
        ref.current!.setPointerCapture(e.pointerId);
        e.preventDefault();
      } else if (!id) {
        setSt({ selObj: null });
      }
      return;
    }

    e.preventDefault();
    ref.current!.setPointerCapture(e.pointerId);
    start.current = p;
    mode.current = "create";

    if (tool === "edittext") { mode.current = null; void editTextAt(p); return; }
    if (tool === "redact") {
      const m = { __red: true as const, x: p.x, y: p.y, w: 1, h: 1 };
      marksOf(curPid()).push(m);
      draft.current = m;
      return;
    }
    if (tool === "text") {
      mode.current = null;
      const o = objectService.add<TextObj>({
        type: "text", x: p.x, y: p.y, w: 190, h: 26, text: tr("Escribe aquí"),
        font: style.font, size: style.size, bold: style.bold, italic: style.italic,
        underline: style.underline, align: style.align, textColor: style.textColor, opacity: 1,
      }, tr("Texto agregado"));
      setSt({ tool: "select" });
      startEditing(o.id);
      return;
    }
    if (tool === "note") {
      mode.current = null;
      objectService.add<NoteObj>({ type: "note", x: p.x, y: p.y, w: 170, h: 92, text: tr("Comentario"), color: "#e0c15a", opacity: 1 }, tr("Comentario agregado"));
      setSt({ tool: "select" });
      return;
    }
    if (tool === "ink") {
      const o: InkObj = { id: uid(), type: "ink", pts: [[p.x, p.y]], color: style.color, stroke: style.stroke, opacity: style.opacity };
      objectsOf(curPid()).push(o);
      draft.current = o;
      return;
    }
    if ((SHAPE_TOOLS as readonly string[]).includes(tool)) {
      const o = { id: uid(), type: tool, x: p.x, y: p.y, w: 1, h: 1, color: style.color, stroke: style.stroke, opacity: style.opacity } as ShapeObj;
      objectsOf(curPid()).push(o);
      draft.current = o;
      return;
    }
    if ((SEG_TOOLS as readonly string[]).includes(tool)) {
      const o = { id: uid(), type: tool, x1: p.x, y1: p.y, x2: p.x, y2: p.y, color: style.color, stroke: style.stroke, opacity: style.opacity } as PdfObject;
      objectsOf(curPid()).push(o);
      draft.current = o;
      return;
    }
    mode.current = null;
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!mode.current || !draft.current) return;
    const { sx, sy } = local(e);
    const p = toPdf(vp, sx, sy);
    const d = draft.current as unknown as Record<string, number> & { type?: string; pts?: Array<[number, number]> };

    if (mode.current === "move" && orig.current) {
      const o = orig.current as unknown as Record<string, number> & { pts?: Array<[number, number]> };
      const dx = p.x - start.current!.x;
      const dy = p.y - start.current!.y;
      if (d.type === "ink") d.pts = o.pts!.map(([x, y]) => [x + dx, y + dy]);
      else if (d.x1 !== undefined) { d.x1 = o.x1 + dx; d.y1 = o.y1 + dy; d.x2 = o.x2 + dx; d.y2 = o.y2 + dy; }
      else { d.x = o.x + dx; d.y = o.y + dy; }
    } else if (mode.current === "resize") {
      if (d.x1 !== undefined) { d.x2 = p.x; d.y2 = p.y; }
      else { d.w = Math.max(8, p.x - d.x); d.h = Math.max(8, d.y - p.y); }
    } else if (mode.current === "create") {
      if (d.type === "ink") {
        const last = d.pts![d.pts!.length - 1];
        if (Math.hypot(p.x - last[0], p.y - last[1]) > 1.2) d.pts!.push([p.x, p.y]);
      } else if (d.x1 !== undefined) { d.x2 = p.x; d.y2 = p.y; }
      else {
        d.x = Math.min(start.current!.x, p.x);
        d.y = Math.max(start.current!.y, p.y);
        d.w = Math.abs(p.x - start.current!.x);
        d.h = Math.abs(p.y - start.current!.y);
      }
    }
    repaint();
  };

  const finish = () => {
    const d = draft.current as (Record<string, number> & { __red?: true; type?: string; id?: string; pts?: unknown[] }) | null;
    if (mode.current === "create" && d) {
      if (d.__red) {
        const arr = marksOf(curPid());
        if (d.w < 4 || d.h < 4) arr.splice(arr.indexOf(d as unknown as RedactRect), 1);
        else history.push(tr("Zona marcada para redacción"));
      } else {
        const tiny = d.type === "ink" ? (d.pts as unknown[]).length < 3
          : d.x1 !== undefined ? Math.hypot(d.x2 - d.x1, d.y2 - d.y1) < 3
          : d.w < 4 || d.h < 4;
        const arr = objectsOf(curPid());
        if (tiny) arr.splice(arr.indexOf(d as unknown as PdfObject), 1);
        else { setSt({ selObj: d.id! }); history.push(tr("Anotación agregada")); }
      }
    } else if ((mode.current === "move" || mode.current === "resize") && d) {
      history.push(mode.current === "move" ? tr("Objeto movido") : tr("Objeto redimensionado"));
    }
    mode.current = null; draft.current = null; orig.current = null; start.current = null;
    repaint();
  };

  const onDoubleClick = (e: React.MouseEvent) => {
    const id = (e.target as HTMLElement).closest?.(".obj")?.getAttribute("data-id");
    const o = objectService.find(id ?? null);
    if (o && (o.type === "text" || o.type === "note")) startEditing(o.id);
  };

  const shapes: React.ReactNode[] = [];
  const nodes: React.ReactNode[] = [];
  const pe = tool === "select" ? "stroke" : "none";

  objs.forEach((o) => {
    const sel = o.id === selObj;
    if (o.type === "cover" || o.type === "highlight" || o.type === "rect" || o.type === "ellipse") {
      const b = boxToScreen(vp, o);
      const stroke = { stroke: o.type === "cover" || o.type === "highlight" ? "none" : (o as ShapeObj).color,
        strokeWidth: Math.max(1, ((o as ShapeObj).stroke ?? 1) * vp.scale), fill: "none", opacity: o.opacity };
      if (o.type === "cover") {
        shapes.push(<rect key={o.id} className="shape" data-id={o.id} x={b.left} y={b.top} width={b.w} height={b.h}
          style={{ fill: o.color, opacity: o.opacity, pointerEvents: pe }} />);
      } else if (o.type === "highlight") {
        shapes.push(<rect key={o.id} className="shape" data-id={o.id} x={b.left} y={b.top} width={b.w} height={b.h}
          style={{ fill: o.color, opacity: 0.35, pointerEvents: pe }} />);
      } else if (o.type === "rect") {
        shapes.push(<rect key={o.id} className="shape" data-id={o.id} x={b.left} y={b.top} width={b.w} height={b.h}
          style={{ ...stroke, pointerEvents: pe }} />);
      } else {
        shapes.push(<ellipse key={o.id} className="shape" data-id={o.id} cx={b.left + b.w / 2} cy={b.top + b.h / 2}
          rx={b.w / 2} ry={b.h / 2} style={{ ...stroke, pointerEvents: pe }} />);
      }
      if (sel) shapes.push(<rect key={o.id + "-s"} x={b.left - 2} y={b.top - 2} width={b.w + 4} height={b.h + 4}
        style={{ fill: "none", stroke: "#2ac0d4", strokeWidth: 1, strokeDasharray: "3 3", pointerEvents: "none" }} />);
      return;
    }
    if (isSeg(o)) {
      const a = toScreen(vp, o.x1, o.y1);
      const b = toScreen(vp, o.x2, o.y2);
      const style = { stroke: o.color, strokeWidth: Math.max(2, o.stroke * vp.scale), opacity: o.opacity, strokeLinecap: "round" as const };
      shapes.push(<line key={o.id} className="shape" data-id={o.id} x1={a.x} y1={a.y} x2={b.x} y2={b.y} style={{ ...style, pointerEvents: pe }} />);
      if (o.type === "arrow") {
        const ang = Math.atan2(b.y - a.y, b.x - a.x);
        const L = Math.max(9, o.stroke * 4.5 * vp.scale);
        [ang + Math.PI * 0.82, ang - Math.PI * 0.82].forEach((t, i) => {
          shapes.push(<line key={`${o.id}-h${i}`} x1={b.x} y1={b.y} x2={b.x + Math.cos(t) * L} y2={b.y + Math.sin(t) * L} style={style} />);
        });
      }
      if (sel) shapes.push(<circle key={o.id + "-s"} cx={b.x} cy={b.y} r={4} fill="#2ac0d4" />);
      return;
    }
    if (o.type === "ink") {
      const d = o.pts.map(([x, y], i) => {
        const s = toScreen(vp, x, y);
        return `${i ? "L" : "M"}${s.x.toFixed(1)} ${s.y.toFixed(1)}`;
      }).join(" ");
      shapes.push(<path key={o.id} className="shape" data-id={o.id} d={d}
        style={{ stroke: o.color, strokeWidth: Math.max(1.5, o.stroke * vp.scale), fill: "none", opacity: o.opacity, strokeLinecap: "round", pointerEvents: pe }} />);
      return;
    }
    // texto, imagen y nota van en DOM para poder editarlos en vivo
    const b = boxToScreen(vp, o);
    const base: React.CSSProperties = {
      left: b.left, top: b.top, width: b.w, height: b.h,
      transform: b.rot ? `rotate(${b.rot}deg)` : undefined, opacity: o.opacity,
    };
    if (o.type === "text") {
      nodes.push(
        <div key={o.id} data-id={o.id} className={`obj textobj ${sel ? "selected" : ""}`}
          style={{
            ...base, height: "auto", minHeight: b.h,
            fontFamily: o.font === "Times" ? "'Times New Roman',serif" : o.font === "Courier" ? "'Courier New',monospace" : "Helvetica,Arial,sans-serif",
            fontSize: o.size * vp.scale, color: o.textColor, fontWeight: o.bold ? 700 : 400,
            fontStyle: o.italic ? "italic" : "normal", textDecoration: o.underline ? "underline" : "none",
            textAlign: o.align,
          }}>
          {o.text}
          {sel && <div className="hnd" data-resize={o.id} />}
        </div>,
      );
    } else if (o.type === "image") {
      nodes.push(
        <div key={o.id} data-id={o.id} className={`obj ${sel ? "selected" : ""}`} style={base}>
          <img src={`data:${o.mime};base64,${o.data}`} alt="" />
          {sel && <div className="hnd" data-resize={o.id} />}
        </div>,
      );
    } else if (o.type === "note") {
      nodes.push(
        <div key={o.id} data-id={o.id} className={`obj note ${sel ? "selected" : ""}`} style={base}>
          {o.text}
          {sel && <div className="hnd" data-resize={o.id} />}
        </div>,
      );
    }
  });

  marks.forEach((r, i) => {
    const b = boxToScreen(vp, r);
    shapes.push(<rect key={`red${i}`} className="redmark" x={b.left} y={b.top} width={b.w} height={b.h} />);
  });

  matches.forEach((m, k) => {
    if (m.page !== cur) return;
    m.rects.forEach((r, j) => {
      const b = boxToScreen(vp, r);
      shapes.push(<rect key={`f${k}-${j}`} className={`findhit ${k === findIdx ? "cur" : ""}`}
        x={b.left} y={b.top} width={b.w} height={b.h} style={{ pointerEvents: "none" }} />);
    });
  });

  return (
    <div ref={ref} className="olay" style={{ cursor: tool === "select" ? "default" : "crosshair" }}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove}
      onPointerUp={finish} onPointerCancel={finish} onDoubleClick={onDoubleClick}>
      <svg width={vp.width} height={vp.height}>{shapes}</svg>
      {nodes}
    </div>
  );
}

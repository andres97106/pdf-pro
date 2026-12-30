import { useEffect, useRef } from "react";
import { setSt, useStore } from "@/store/useStore";
import { clamp } from "@/utils/pdfUtils";
import { OverlayLayer } from "./OverlayLayer";

/** Renderiza SÓLO la página actual, a la resolución que pide el zoom.
 *  Es lo que permite abrir documentos de cientos de páginas sin agotar la
 *  memoria: las demás páginas viven como miniaturas de baja resolución. */
export function PdfViewer() {
  const pdf = useStore((s) => s.pdf);
  const cur = useStore((s) => s.cur);
  const zoom = useStore((s) => s.zoom);
  const fitMode = useStore((s) => s.fitMode);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const holderRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const taskRef = useRef<{ cancel: () => void } | null>(null);
  const tokenRef = useRef(0);

  useEffect(() => {
    if (!pdf) return;
    const token = ++tokenRef.current;
    let cancelled = false;

    (async () => {
      const page = await pdf.getPage(cur + 1);
      if (cancelled || token !== tokenRef.current) return;

      let scale = zoom;
      if (fitMode !== "custom" && stageRef.current) {
        const base = page.getViewport({ scale: 1 });
        const availW = stageRef.current.clientWidth - 56;
        const availH = stageRef.current.clientHeight - 56;
        scale = fitMode === "page"
          ? clamp(Math.min(availW / base.width, availH / base.height), 0.1, 4)
          : clamp(availW / base.width, 0.1, 4);
        setSt({ zoom: scale });
      }

      const viewport = page.getViewport({ scale });
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;
      if (holderRef.current) {
        holderRef.current.style.width = `${Math.floor(viewport.width)}px`;
        holderRef.current.style.height = `${Math.floor(viewport.height)}px`;
      }
      taskRef.current?.cancel();
      try {
        const task = page.render({
          canvas,
          canvasContext: canvas.getContext("2d")!,
          viewport: page.getViewport({ scale: scale * dpr }),
        });
        taskRef.current = task;
        await task.promise;
      } catch (e) {
        if ((e as Error)?.name !== "RenderingCancelledException") console.error(e);
        return;
      }
      if (!cancelled && token === tokenRef.current) setSt({ vp: viewport });
    })();

    return () => { cancelled = true; };
  }, [pdf, cur, zoom, fitMode]);

  // reajustar al cambiar el tamaño de la ventana
  useEffect(() => {
    let t: number;
    const onResize = () => {
      clearTimeout(t);
      t = window.setTimeout(() => { if (fitMode !== "custom") setSt({ zoom: 0 }); }, 150);
    };
    window.addEventListener("resize", onResize);
    return () => { window.removeEventListener("resize", onResize); clearTimeout(t); };
  }, [fitMode]);

  const onWheel = (e: React.WheelEvent) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    setSt({ fitMode: "custom", zoom: clamp(zoom * (e.deltaY < 0 ? 1.1 : 0.9), 0.15, 6) });
  };

  return (
    <div ref={stageRef} onWheel={onWheel}
      className="grid min-h-0 flex-1 place-items-start justify-center overflow-auto bg-[var(--stage)] p-6">
      <div ref={holderRef} className="holder">
        <canvas ref={canvasRef} />
        <OverlayLayer />
      </div>
    </div>
  );
}

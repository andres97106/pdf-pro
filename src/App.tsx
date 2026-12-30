import { tr } from "@/i18n";
import { useCallback, useRef, useState } from "react";
import { setSt, st, useStore } from "@/store/useStore";
import { openFile } from "@/services/pdfService";
import { pageService } from "@/services/pageService";
import { objectService } from "@/services/objectService";
import { toast } from "@/ui/toast";
import { Toasts } from "@/ui/toast";
import { DialogHost } from "@/ui/DialogHost";
import { useKeyboard } from "@/hooks/useKeyboard";
import { toBase64, imageSize } from "@/utils/fileUtils";
import { TopBar } from "@/components/TopBar";
import { ViewerBar } from "@/components/ViewerBar";
import { FindBar } from "@/components/FindBar";
import { ThumbnailSidebar } from "@/components/ThumbnailSidebar";
import { PdfViewer } from "@/components/PdfViewer";
import { PropertiesPanel } from "@/components/PropertiesPanel";
import { StatusBar } from "@/components/StatusBar";
import { Welcome } from "@/components/Welcome";
import { BusyOverlay } from "@/components/BusyOverlay";
import { openSignDialog } from "@/components/dialogs/SignDialog";
import { openOcrDialog } from "@/components/dialogs/OcrDialog";
import { openSecurityDialog } from "@/components/dialogs/SecurityDialog";
import { askInsertPosition, openMergeDialog, openSplitDialog } from "@/components/dialogs/DocDialogs";
import { openCompressDialog, openExportImagesDialog } from "@/components/dialogs/ConvertDialogs";
import { imagesToPdf } from "@/services/convertService";
import type { MenuActions } from "@/components/MenuBar";
import type { ImageObj } from "@/types";

export default function App() {
  const hasDoc = useStore((s) => !!s.pdf);
  const [dragging, setDragging] = useState(false);
  const depth = useRef(0);

  const fOpen = useRef<HTMLInputElement>(null);
  const fInsert = useRef<HTMLInputElement>(null);
  const fReplace = useRef<HTMLInputElement>(null);
  const fMerge = useRef<HTMLInputElement>(null);
  const fImage = useRef<HTMLInputElement>(null);
  const fImages = useRef<HTMLInputElement>(null);
  const insertAt = useRef(0);

  const pick = useCallback(() => fOpen.current?.click(), []);
  useKeyboard(pick);

  const addImage = async (file: File) => {
    if (!/image\/(png|jpeg)/.test(file.type)) { toast.error(tr("Solo se aceptan imágenes PNG o JPG.")); return; }
    try {
      const data = toBase64(new Uint8Array(await file.arrayBuffer()));
      const url = `data:${file.type};base64,${data}`;
      const dims = await imageSize(url);
      const page = await st().pdf!.getPage(st().cur + 1);
      const vp = page.getViewport({ scale: 1 });
      const w = Math.min(dims.w, vp.width * 0.45);
      const h = (w * dims.h) / dims.w;
      objectService.add<ImageObj>({
        type: "image", x: vp.width * 0.2, y: vp.height * 0.7, w, h,
        data, mime: file.type as ImageObj["mime"], opacity: 1,
      }, tr("Imagen agregada"));
      setSt({ tool: "select" });
      toast.ok(tr("Imagen insertada. Arrástrala para colocarla y usa la esquina para redimensionar."));
    } catch (e) {
      toast.error(tr("No se pudo insertar la imagen: ") + (e as Error).message);
    }
  };

  const actions: MenuActions = {
    open: pick,
    merge: () => fMerge.current?.click(),
    split: () => void openSplitDialog(),
    insert: async () => {
      const at = await askInsertPosition();
      if (at === null) return;
      insertAt.current = at;
      fInsert.current?.click();
    },
    replace: () => fReplace.current?.click(),
    image: () => fImage.current?.click(),
    ocr: () => void openOcrDialog(),
    toImages: () => void openExportImagesDialog(),
    fromImages: () => fImages.current?.click(),
    compress: () => void openCompressDialog(),
    sign: () => void openSignDialog(),
    security: () => void openSecurityDialog(),
  };

  const onDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    depth.current = 0;
    setDragging(false);
    const files = [...e.dataTransfer.files];
    const pdfs = files.filter((f) => /pdf$/i.test(f.type) || /\.pdf$/i.test(f.name));
    if (pdfs.length === 1) { await openFile(pdfs[0]); return; }
    if (pdfs.length > 1) { await openMergeDialog(pdfs); return; }
    const imgs = files.filter((f) => /image\/(png|jpeg)/.test(f.type));
    if (imgs.length) {
      if (!st().pdf) { await imagesToPdf(imgs); return; }
      toast.info(tr("Usa Editar → Agregar imagen, o el menú Herramientas para convertir imágenes en un PDF nuevo."));
      return;
    }
    toast.error(tr("Formato no compatible. Suelta un archivo .pdf."));
  };

  return (
    <div className="flex h-full flex-col"
      onDragEnter={(e) => { if (e.dataTransfer.types.includes("Files")) { depth.current++; setDragging(true); } }}
      onDragLeave={() => { if (--depth.current <= 0) { depth.current = 0; setDragging(false); } }}
      onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) e.preventDefault(); }}
      onDrop={onDrop}>

      <TopBar actions={actions} />

      <div className="flex min-h-0 flex-1">
        {hasDoc && <ThumbnailSidebar />}
        <main className="flex min-w-0 min-h-0 flex-1 flex-col bg-[var(--stage)]">
          {hasDoc ? (
            <>
              <ViewerBar />
              <FindBar />
              <PdfViewer />
            </>
          ) : <Welcome onOpen={pick} />}
        </main>
        {hasDoc && <PropertiesPanel actions={actions} />}
      </div>

      <StatusBar />

      {dragging && (
        <div className="fixed inset-0 z-[300] grid place-items-center border-[3px] border-dashed border-[var(--accent)] bg-[rgba(10,12,16,.75)] text-[15px] text-[var(--accent)]">
          {tr("Suelta el PDF para abrirlo")}
        </div>
      )}

      <input ref={fOpen} type="file" accept="application/pdf,.pdf" hidden
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void openFile(f); }} />
      <input ref={fInsert} type="file" accept="application/pdf,.pdf" hidden
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void pageService.insertFrom(f, insertAt.current); }} />
      <input ref={fReplace} type="file" accept="application/pdf,.pdf" hidden
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void pageService.replace(st().cur, f); }} />
      <input ref={fMerge} type="file" accept="application/pdf,.pdf" multiple hidden
        onChange={(e) => { const fs = [...(e.target.files ?? [])]; e.target.value = ""; if (fs.length) void openMergeDialog(fs); }} />
      <input ref={fImages} type="file" accept="image/png,image/jpeg" multiple hidden
        onChange={(e) => { const fs = [...(e.target.files ?? [])]; e.target.value = ""; if (fs.length) void imagesToPdf(fs); }} />
      <input ref={fImage} type="file" accept="image/png,image/jpeg" hidden
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void addImage(f); }} />

      <BusyOverlay />
      <DialogHost />
      <Toasts />
    </div>
  );
}

import type { TextKey } from "@/i18n";
import type { PdfObject, ToolId } from "@/types";

export const TOOL_LABEL: Record<ToolId, TextKey> = {
  select: "Seleccionar", text: "Cuadro de texto", note: "Comentario",
  highlight: "Resaltador", underline: "Subrayado", strike: "Tachado",
  line: "Línea", arrow: "Flecha", rect: "Rectángulo", ellipse: "Círculo",
  ink: "Dibujo libre", edittext: "Editar texto existente", redact: "Marcar zona a redactar",
};

export const OBJECT_LABEL: Record<PdfObject["type"], TextKey> = {
  text: "Texto", image: "Imagen", note: "Comentario", cover: "Tapa de fondo",
  highlight: "Resaltado", rect: "Rectángulo", ellipse: "Círculo",
  line: "Línea", arrow: "Flecha", underline: "Subrayado", strike: "Tachado", ink: "Dibujo libre",
};

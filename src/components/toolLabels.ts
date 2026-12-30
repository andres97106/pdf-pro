import type { ToolId } from "@/types";

export const TOOL_LABEL: Record<ToolId, string> = {
  select: "Seleccionar", text: "Cuadro de texto", note: "Comentario",
  highlight: "Resaltador", underline: "Subrayado", strike: "Tachado",
  line: "Línea", arrow: "Flecha", rect: "Rectángulo", ellipse: "Círculo",
  ink: "Dibujo libre", edittext: "Editar texto existente", redact: "Marcar zona a redactar",
};

export const OBJECT_LABEL: Record<string, string> = {
  text: "Texto", image: "Imagen", note: "Comentario", cover: "Tapa de fondo",
  highlight: "Resaltado", rect: "Rectángulo", ellipse: "Círculo",
  line: "Línea", arrow: "Flecha", underline: "Subrayado", strike: "Tachado", ink: "Dibujo libre",
};

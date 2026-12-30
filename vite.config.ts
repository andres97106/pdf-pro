import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";

export default defineConfig({
  // Rutas relativas: la misma compilación sirve en la raíz o en una subcarpeta.
  base: "./",
  plugins: [react(), tailwind()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // La app usa el código fuente del paquete que se publica en npm.
      "pdf-lib-scrub": fileURLToPath(new URL("./packages/pdf-lib-scrub/src/index.ts", import.meta.url)),
    },
  },
  // qpdf-wasm es un módulo Emscripten: se carga bajo demanda desde el servicio
  // de cifrado, así que no debe entrar en el pre-bundle de dependencias.
  optimizeDeps: { exclude: ["@neslinesli93/qpdf-wasm"] },
  build: {
    target: "es2022",
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: {
        // Rolldown (Vite 8) espera una función, no un mapa. Separamos las
        // librerías pesadas para que el navegador las cachee por su cuenta y
        // un cambio en el código de la app no invalide todo el bundle.
        manualChunks(id: string) {
          if (!id.includes("node_modules")) return;
          if (id.includes("pdfjs-dist")) return "vendor-pdfjs";
          if (id.includes("pdf-lib")) return "vendor-pdflib";
          if (id.includes("react") || id.includes("zustand")) return "vendor-react";
        },
      },
    },
  },
  worker: { format: "es" },
});

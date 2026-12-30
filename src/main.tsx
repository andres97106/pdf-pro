import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { useLang } from "./i18n";
import "./index.css";

/** Al cambiar de idioma se vuelve a dibujar todo; el documento vive en el
 *  estado central, así que no se pierde nada. */
function Root() {
  return <App key={useLang()} />;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);

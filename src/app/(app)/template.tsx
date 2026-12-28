import { ViewTransition } from "react";

/**
 * Capa 6 (CA-6.4): cada navegación vuelve a montar la plantilla. Con `<ViewTransition>` (React 19.3, sin
 * configuración en Next 16) la página nueva entra con un fundido y subiendo unos píxeles («pagina-entra»), y
 * cuando llega el contenido de verdad, el esqueleto se funde en él («pagina-revela»): lo que no cambia (títulos,
 * etiquetas) no parpadea, solo los bloques grises se convierten en datos. Las clases están en globals.css.
 */
export default function Plantilla({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter="pagina-entra" exit="pagina-sale" update="pagina-revela" default="none">
      <div className="t-pagina">{children}</div>
    </ViewTransition>
  );
}

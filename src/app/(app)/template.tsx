/**
 * Capa 6 (CA-6.4): cada navegación vuelve a montar la plantilla y su contenido entra con `.t-pagina`
 * (globals.css). La cabecera vive en el layout y no se mueve.
 */
export default function Plantilla({ children }: { children: React.ReactNode }) {
  return <div className="t-pagina">{children}</div>;
}

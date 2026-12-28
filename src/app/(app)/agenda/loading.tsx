import { EsqueletoPagina } from "@/components/esqueleto";

/**
 * Esqueleto mientras llegan los datos. Va por sección y no en (app): un loading.tsx empieza a enviar la
 * respuesta con 200, y las pantallas restringidas por rol (Actividad de la IA, Importar) deben seguir
 * respondiendo 404 con notFound().
 */
export default function Cargando() {
  return <EsqueletoPagina />;
}

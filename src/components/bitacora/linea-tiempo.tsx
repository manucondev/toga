import { agruparPorDiaPasado, horaMadrid, hoyMadrid } from "@/lib/agenda/fechas";
import { formatearCambio, type Cambio } from "@/lib/bitacora/formatear";
import { TIPOS_ACTUACION } from "@/lib/vocabulario";

type Actuacion = { id: string; fecha: string; tipo: string; texto: string; autor: string | null };
type Registro = Cambio & { id: string; created_at: string };

type Entrada = { id: string; fecha: string; etiqueta: string; autor: string | null; texto: string; esCambio: boolean };

/**
 * Bitácora: anotaciones y cambios relevantes, del más reciente al más antiguo (CA-1.15), agrupados por día («Hoy»,
 * «Ayer», «20 de diciembre»); cada entrada lleva solo la hora.
 */
export function LineaTiempo({ actuaciones, cambios, nombres, limite }: { actuaciones: Actuacion[]; cambios: Registro[]; nombres: Record<string, string>; limite?: number }) {
  const entradas: Entrada[] = [
    ...actuaciones.map((a) => ({
      id: `a-${a.id}`,
      fecha: a.fecha,
      etiqueta: TIPOS_ACTUACION[a.tipo as keyof typeof TIPOS_ACTUACION] ?? a.tipo,
      autor: a.autor,
      texto: a.texto,
      esCambio: false,
    })),
    ...cambios.flatMap((c) => {
      const texto = formatearCambio(c, nombres);
      return texto ? [{ id: `c-${c.id}`, fecha: c.created_at, etiqueta: "Cambio", autor: null, texto, esCambio: true }] : [];
    }),
  ]
    .sort((x, y) => y.fecha.localeCompare(x.fecha))
    .slice(0, limite);

  if (entradas.length === 0) return <p className="text-sm text-muted-foreground">La bitácora está vacía.</p>;
  return (
    <div className="flex flex-col gap-3 text-sm">
      {agruparPorDiaPasado(entradas, (e) => e.fecha, hoyMadrid()).map((g) => (
        <section key={g.dia} aria-label={g.etiqueta}>
          <h3 className="pb-0.5 text-[13px] font-semibold">{g.etiqueta}</h3>
          <ul className="divide-y">
            {g.filas.map((e) => (
              <li key={e.id} className="flex flex-col gap-1 py-2">
                <span className="text-xs text-muted-foreground">
                  <span className="cifras">{horaMadrid(e.fecha)}</span> · {e.etiqueta}
                  {e.autor && <> · {e.autor}</>}
                </span>
                <span className={e.esCambio ? "text-muted-foreground" : "whitespace-pre-line"}>{e.texto}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

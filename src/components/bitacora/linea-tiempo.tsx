import { formatearCambio, type Cambio } from "@/lib/bitacora/formatear";
import { TIPOS_ACTUACION } from "@/lib/vocabulario";

type Actuacion = { id: string; fecha: string; tipo: string; texto: string; autor: string | null };
type Registro = Cambio & { id: string; created_at: string };

type Entrada = { id: string; fecha: string; etiqueta: string; autor: string | null; texto: string; esCambio: boolean };

const fechaHora = (iso: string) =>
  new Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Madrid" }).format(new Date(iso));

/** Bitácora: anotaciones y cambios relevantes, del más reciente al más antiguo (CA-1.15). */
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
    <ul className="divide-y text-sm">
      {entradas.map((e) => (
        <li key={e.id} className="flex flex-col gap-1 py-2">
          <span className="text-xs text-muted-foreground">
            {fechaHora(e.fecha)} · {e.etiqueta}
            {e.autor && <> · {e.autor}</>}
          </span>
          <span className={e.esCambio ? "text-muted-foreground" : "whitespace-pre-line"}>{e.texto}</span>
        </li>
      ))}
    </ul>
  );
}

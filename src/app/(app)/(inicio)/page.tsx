import Link from "next/link";
import { AvisoRecorrido } from "@/components/recorrido/aviso-recorrido";
import { diaMadrid, horaMadrid, hoyMadrid, sumarDias } from "@/lib/agenda/fechas";
import { agendaEntre, documentosPorRevisar, misTareas, ultimosExpedientes } from "@/lib/datos/agenda";
import { obtenerUsuarioActual } from "@/lib/datos/usuario";
import { agruparPorDia, frase, recuento, textoVencidos, type DiaHoy, type ElementoHoy } from "@/lib/hoy/agrupar";
import { fechaLegible } from "@/lib/plazos/calcular";
import { cn } from "@/lib/utils";

const TIPO = { plazo: "Plazo", senalamiento: "Señalamiento", cita: "Cita", tarea: "Tarea" } as const;

/**
 * «Hoy» (capa 6, sustituye al panel de CA-3.9): una sola lista, como un libro registro, con los plazos vencidos y
 * los de las dos próximas semanas, los señalamientos y citas, y las tareas de quien mira. Cada asiento abre su
 * expediente. Debajo, lo que la IA ha leído y los últimos expedientes.
 */
export default async function Hoy() {
  const usuario = await obtenerUsuarioActual();
  const hoy = hoyMadrid();
  const [agenda, tareas, porRevisar, recientes] = await Promise.all([
    agendaEntre(sumarDias(hoy, -60), sumarDias(hoy, 14)),
    misTareas(usuario.id),
    documentosPorRevisar(),
    ultimosExpedientes(),
  ]);

  const elementos: ElementoHoy[] = [
    ...agenda.plazos.map((p): ElementoHoy => ({
      id: `plazo-${p.id}`, tipo: "plazo", fecha: p.vencimiento, hora: null, titulo: p.descripcion, detalle: null,
      expediente: p.expedientes, responsable: null, prioridad: null,
    })),
    ...agenda.eventos
      .filter((e) => diaMadrid(e.inicio) >= hoy)
      .map((e): ElementoHoy => ({
        id: `evento-${e.id}`, tipo: e.tipo, fecha: diaMadrid(e.inicio), hora: horaMadrid(e.inicio), titulo: e.titulo,
        detalle: e.lugar, expediente: e.expedientes ?? null, responsable: null, prioridad: null,
      })),
    ...tareas
      .filter((t) => t.fecha_limite && t.fecha_limite <= sumarDias(hoy, 14))
      .map((t): ElementoHoy => ({
        id: `tarea-${t.id}`, tipo: "tarea", fecha: t.fecha_limite!, hora: null, titulo: t.titulo, detalle: null,
        expediente: t.expedientes ?? null, responsable: t.perfiles?.nombre ?? null, prioridad: t.prioridad,
      })),
  ];
  const dias = agruparPorDia(elementos, hoy);
  const sinFecha = tareas.filter((t) => !t.fecha_limite);
  const r = recuento(elementos, hoy);
  const texto = frase(r);
  const rojo = textoVencidos(r);

  return (
    <section className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <h1 className="text-4xl leading-none">Hoy</h1>
          <span className="inline-block text-sm text-lapiz first-letter:uppercase">{fechaLegible(hoy)}</span>
        </div>
        <p data-testid="recuento-hoy" className="text-[15px]">
          {rojo && <span className="font-semibold text-burdeos">{rojo}</span>}
          {texto.slice(rojo?.length ?? 0)}
        </p>
      </header>

      <AvisoRecorrido />

      <div data-testid="hoy" className="overflow-hidden rounded-md border bg-card">
        {dias.length === 0 && sinFecha.length === 0 ? (
          <p className="px-5 py-8 text-sm text-lapiz">Nada vence en las dos próximas semanas. Los plazos nuevos aparecerán aquí en cuanto los confirmes.</p>
        ) : (
          <>
            {dias.map((d) => <Dia key={d.fecha} dia={d} hoy={hoy} />)}
            {sinFecha.length > 0 && (
              <Margen etiqueta="Sin fecha" pie="tareas tuyas">
                {sinFecha.map((t) => (
                  <Asiento
                    key={t.id}
                    href={t.expedientes ? `/expedientes/${t.expedientes.id}` : "/tareas"}
                    tipo={`Tarea${t.prioridad === "alta" ? ", alta" : ""}`}
                    titulo={t.titulo}
                    expediente={t.expedientes ?? null}
                  />
                ))}
              </Margen>
            )}
          </>
        )}
      </div>

      <div className="grid gap-8 md:grid-cols-2">
        <Lista titulo="Leídos por la IA, por revisar" vacio="Nada pendiente de revisar." testid="por-revisar">
          {porRevisar.map((d) => (
            <li key={d.id}>
              <Link href={`/documentos/${d.id}`} className="flex items-baseline gap-3 py-2.5 hover:text-burdeos">
                <span className="rounded-sm bg-muted px-1.5 py-0.5 text-[11px] font-medium text-foreground">IA</span>
                <span className="min-w-0 flex-1 truncate">{d.nombre}</span>
                {d.expedientes && <span className="cifras font-mono text-xs text-lapiz">{d.expedientes.numero}</span>}
              </Link>
            </li>
          ))}
        </Lista>
        <Lista titulo="Últimos expedientes" vacio="Sin expedientes." testid="ultimos-expedientes">
          {recientes.map((e) => (
            <li key={e.id}>
              <Link href={`/expedientes/${e.id}`} className="flex items-baseline gap-3 py-2.5 hover:text-burdeos">
                <span className="min-w-0 flex-1 truncate">{e.titulo}</span>
                <span className="cifras font-mono text-xs text-lapiz">{e.numero}</span>
              </Link>
            </li>
          ))}
        </Lista>
      </div>
    </section>
  );
}

const SEMANA = new Intl.DateTimeFormat("es-ES", { weekday: "short", timeZone: "UTC" });
const MES = new Intl.DateTimeFormat("es-ES", { month: "short", timeZone: "UTC" });

function Dia({ dia, hoy }: { dia: DiaHoy; hoy: string }) {
  const fecha = new Date(`${dia.fecha}T12:00:00Z`);
  const roja = dia.urgencia === "vencido" || dia.urgencia === "hoy";
  const pie = dia.fecha === hoy ? "hoy" : `${SEMANA.format(fecha).replace(".", "")}${fecha.getUTCDate() === 1 || dia.urgencia === "vencido" ? ` · ${MES.format(fecha).replace(".", "")}` : ""}`;
  return (
    <Margen etiqueta={String(fecha.getUTCDate())} pie={pie} roja={roja} urgencia={dia.urgencia}>
      {dia.elementos.map((e) => (
        <Asiento
          key={e.id}
          href={e.expediente ? `/expedientes/${e.expediente.id}` : e.tipo === "tarea" ? "/tareas" : "/agenda"}
          hora={e.hora}
          tipo={`${TIPO[e.tipo]}${e.tipo === "tarea" && e.prioridad === "alta" ? ", alta" : ""}`}
          plazo={e.tipo === "plazo"}
          sello={e.tipo === "plazo" && dia.urgencia === "vencido" ? "Vencido" : e.tipo === "plazo" && dia.urgencia === "hoy" ? "Vence hoy" : null}
          titulo={e.titulo}
          detalle={e.detalle}
          expediente={e.expediente}
        />
      ))}
    </Margen>
  );
}

/** Un día del libro: el número en el margen, tras la regla doble roja, y sus asientos a la derecha. */
function Margen({ etiqueta, pie, roja = false, urgencia, children }: { etiqueta: string; pie: string; roja?: boolean; urgencia?: string; children: React.ReactNode }) {
  return (
    <section data-urgencia={urgencia} className="grid grid-cols-[56px_minmax(0,1fr)] border-t first:border-t-0 sm:grid-cols-[88px_minmax(0,1fr)]">
      <div className="border-r-[3px] border-double border-burdeos px-2 py-3 text-right sm:px-4">
        <span className={cn("block font-heading leading-none", etiqueta.length > 2 ? "text-sm" : "text-[28px]", roja && "text-burdeos")}>{etiqueta}</span>
        <span className="text-[11px] font-medium text-lapiz">{pie}</span>
      </div>
      <ul className="divide-y divide-linea-suave">{children}</ul>
    </section>
  );
}

function Asiento(p: {
  href: string; hora?: string | null; tipo: string; plazo?: boolean; sello?: string | null; titulo: string; detalle?: string | null;
  expediente: { numero: string; titulo: string } | null;
}) {
  return (
    <li>
      <Link
        href={p.href}
        className="grid grid-cols-1 gap-x-4 gap-y-0.5 px-3 py-2.5 transition-colors duration-150 hover:bg-papel/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring sm:grid-cols-[52px_104px_1fr_minmax(0,170px)] sm:items-baseline sm:px-4"
      >
        <span className="cifras hidden font-mono text-xs text-lapiz sm:block">{p.hora}</span>
        <span className={cn("text-xs text-lapiz", p.plazo && "font-semibold text-burdeos")}>
          {p.hora && <span className="cifras font-mono sm:hidden">{p.hora} · </span>}
          {p.tipo}
        </span>
        <span className="min-w-0">
          <span className="font-medium">{p.titulo}</span>
          {p.sello && (
            <span className={cn("ml-2 inline-block rounded-sm border border-burdeos px-1.5 py-px align-[1px] text-[10.5px] font-semibold text-burdeos", p.sello === "Vencido" && "bg-burdeos text-hoja")}>
              {p.sello}
            </span>
          )}
          {p.detalle && <span className="block text-[12.5px] text-lapiz">{p.detalle}</span>}
        </span>
        {p.expediente ? (
          <span className="min-w-0 text-[12.5px]">
            <span className="cifras font-mono">{p.expediente.numero}</span>
            <span className="block truncate text-xs text-lapiz">{p.expediente.titulo}</span>
          </span>
        ) : (
          <span />
        )}
      </Link>
    </li>
  );
}

function Lista({ titulo, vacio, testid, children }: { titulo: string; vacio: string; testid: string; children: React.ReactNode[] }) {
  return (
    <div data-testid={testid} className="min-w-0">
      <h2 className="mb-2 text-xl">{titulo}</h2>
      {children.length === 0 ? (
        <p className="border-t py-2.5 text-sm text-lapiz">{vacio}</p>
      ) : (
        <ul className="divide-y border-y text-sm">{children}</ul>
      )}
    </div>
  );
}

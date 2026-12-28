import Link from "next/link";
import { Iniciales } from "@/components/iniciales";
import { NumeroExpediente } from "@/components/numero-expediente";
import { Button } from "@/components/ui/button";
import { diaMadrid, horaMadrid, hoyMadrid, sumarDias } from "@/lib/agenda/fechas";
import { agendaEntre, documentosPorRevisar, misTareas } from "@/lib/datos/agenda";
import { obtenerUsuarioActual } from "@/lib/datos/usuario";
import { SelectorAlcance } from "@/components/selector-alcance";
import { agruparPorDia, destacado, etiquetaDia, fechaHoy, primero, recuento, textoDias, type DiaHoy, type ElementoHoy } from "@/lib/hoy/agrupar";
import { alcanceDe, esMio, etiquetas, fraseAlcance } from "@/lib/hoy/alcance";
import { cn } from "@/lib/utils";
import { puedeEditar } from "@/lib/vocabulario";

const TIPO = { plazo: "Plazo", senalamiento: "Señalamiento", cita: "Cita", tarea: "Tarea" } as const;
type ConResponsable = { perfiles?: { nombre: string } | null } | null;
const responsableDe = (x: unknown) => (x as ConResponsable)?.perfiles?.nombre ?? null;

/**
 * «Hoy» (capa 6, sustituye al panel de CA-3.9). Arriba, cuatro tarjetas: en negro el plazo que no se puede dejar
 * pasar y, en gris, lo que vence esta semana. Debajo, la lista por días con los plazos vencidos y los de las dos
 * próximas semanas, los señalamientos y citas, y las tareas de quien mira. A la derecha, lo que la IA ha leído.
 */
export default async function Hoy({ searchParams }: PageProps<"/">) {
  const [usuario, sp] = await Promise.all([obtenerUsuarioActual(), searchParams]);
  // «Míos» o «Despacho» (B13): por defecto, lo suyo para abogado y becaria y todo para la socia.
  const alcance = alcanceDe(usuario.rol, sp.ver);
  const mios = alcance === "mios";
  const hoy = hoyMadrid();
  const [agenda, tareas, porRevisar] = await Promise.all([
    agendaEntre(sumarDias(hoy, -60), sumarDias(hoy, 14)),
    misTareas(usuario.id),
    documentosPorRevisar(),
  ]);

  const plazos = mios ? agenda.plazos.filter((p) => esMio({ responsableId: p.responsable_id, expedienteResponsableId: p.expedientes?.responsable_id }, usuario.id)) : agenda.plazos;
  const eventos = mios ? agenda.eventos.filter((e) => esMio({ expedienteResponsableId: e.expedientes?.responsable_id, creadoPor: e.created_by }, usuario.id)) : agenda.eventos;
  // Las tareas: con «Míos», las que tengo asignadas (también sin fecha); con «Despacho», las de todos con fecha.
  const listaTareas = mios ? tareas : agenda.tareas;
  const etq = etiquetas(alcance);

  const elementos: ElementoHoy[] = [
    ...plazos.map((p): ElementoHoy => ({
      id: `plazo-${p.id}`, tipo: "plazo", fecha: p.vencimiento, hora: null, titulo: p.descripcion, detalle: null,
      expediente: p.expedientes, responsable: responsableDe(p.expedientes), prioridad: null,
    })),
    ...eventos
      .filter((e) => diaMadrid(e.inicio) >= hoy)
      .map((e): ElementoHoy => ({
        id: `evento-${e.id}`, tipo: e.tipo, fecha: diaMadrid(e.inicio), hora: horaMadrid(e.inicio), titulo: e.titulo,
        detalle: e.lugar, expediente: e.expedientes ?? null, responsable: responsableDe(e.expedientes), prioridad: null,
      })),
    ...listaTareas
      .filter((t) => t.fecha_limite && t.fecha_limite <= sumarDias(hoy, 14))
      .map((t): ElementoHoy => ({
        id: `tarea-${t.id}`, tipo: "tarea", fecha: t.fecha_limite!, hora: null, titulo: t.titulo,
        detalle: t.prioridad === "alta" ? "prioridad alta" : null,
        expediente: t.expedientes ?? null, responsable: t.perfiles?.nombre ?? null, prioridad: t.prioridad,
      })),
  ];
  const dias = agruparPorDia(elementos, hoy);
  const sinFecha = mios ? tareas.filter((x) => !x.fecha_limite) : [];
  const r = recuento(elementos, hoy);
  const negro = destacado(elementos, hoy);
  const plazo1 = primero(elementos, "plazo", hoy);
  const senal1 = primero(elementos, "senalamiento", hoy);
  const altas = elementos.filter((e) => e.tipo === "tarea" && e.prioridad === "alta" && e.fecha <= sumarDias(hoy, 7)).length;

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 leading-tight tracking-[-0.024em]">
        <h1 className="text-[34px] sm:text-[40px]">Hoy</h1>
        <span className="font-serif text-[20px] text-tercera italic sm:text-[30px]">{fechaHoy(hoy)}</span>
        <span className="ml-auto self-center">
          <SelectorAlcance alcance={alcance} href={(a) => `/?ver=${a}`} />
        </span>
      </div>

      {/* La frase completa, para lectores de pantalla; a la vista, las tarjetas. */}
      <div data-testid="recuento-hoy" className="grid grid-cols-3 gap-2 sm:gap-2.5 lg:grid-cols-[minmax(0,1.55fr)_repeat(3,minmax(0,1fr))]">
        <p className="sr-only">{fraseAlcance(r, alcance)}</p>
        {negro && (
          <Link
            href={negro.elemento.expediente ? `/expedientes/${negro.elemento.expediente.id}` : "/agenda"}
            className="col-span-3 flex min-w-0 flex-col rounded-[20px] bg-granate px-4 py-3.5 text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.14),0_22px_44px_-22px_rgb(86_21_36/0.6)] transition-transform duration-200 active:scale-[0.99] sm:px-5 sm:py-4 lg:col-span-1"
          >
            <span className={cn("text-[12.5px] font-medium", negro.dias <= 0 ? "text-white" : "text-[#ecd3d8]")}>
              {negro.dias > 1 ? `Próximo plazo, en ${negro.dias} días` : textoDias(negro.dias)}
            </span>
            <span className="mt-2 line-clamp-2 text-[15px] leading-snug font-semibold">{negro.elemento.titulo}</span>
            <span className="mt-auto flex items-center justify-between gap-3 pt-3 text-[13px]">
              {negro.elemento.expediente ? <NumeroExpediente numero={negro.elemento.expediente.numero} className="text-[#ecd3d8] [&>span]:text-white" /> : <span />}
              <span className="font-medium">Abrir ›</span>
            </span>
          </Link>
        )}
        <Clave href={`/agenda?ver=${alcance}`} etiqueta={etq.plazos} n={r.plazosSemana} pie={plazo1 ? `El primero, ${etiquetaDia(plazo1.fecha, hoy).toLowerCase()}` : "Ninguno en 7 días"} />
        <Clave href={`/agenda?ver=${alcance}`} etiqueta={etq.senalamientos} n={r.senalamientosSemana} pie={senal1 ? `${etiquetaDia(senal1.fecha, hoy)} ${senal1.hora ?? ""}`.trim() : "Ninguno en 7 días"} />
        <Clave href="/tareas" etiqueta={etq.tareas} n={r.tareas} pie={altas ? `${altas} de prioridad alta` : "Ninguna de prioridad alta"} />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <div className="tarjeta min-w-0 rounded-[20px] bg-bloque px-4 pt-4 pb-2 sm:px-5">
          <div className="mb-1 flex items-baseline">
            <h2 className="text-[17px]">Próximas dos semanas</h2>
            <Link href={`/agenda?ver=${alcance}`} className="ml-auto text-[13px] font-medium text-naranja hover:underline">Ver la agenda ›</Link>
          </div>
          <div data-testid="hoy">
            {dias.length === 0 && sinFecha.length === 0 ? (
              <p className="py-6 text-sm text-muted-foreground">Nada vence en las dos próximas semanas.</p>
            ) : (
              <>
                {dias.map((d) => <Dia key={d.fecha} dia={d} hoy={hoy} />)}
                {sinFecha.length > 0 && (
                  <Bloque etiqueta="Sin fecha" pie="tareas tuyas">
                    {sinFecha.map((t) => (
                      <Asiento
                        key={t.id}
                        href={t.expedientes ? `/expedientes/${t.expedientes.id}` : "/tareas"}
                        titulo={t.titulo}
                        subtitulo={`Tarea${t.prioridad === "alta" ? ", prioridad alta" : ""}`}
                        expediente={t.expedientes ?? null}
                        responsable={t.perfiles?.nombre ?? null}
                      />
                    ))}
                  </Bloque>
                )}
              </>
            )}
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <div data-testid="por-revisar" className="tarjeta rounded-[20px] bg-bloque px-5 py-4">
            {/* La becaria no revisa: para ella es lo que espera a un abogado (B14). */}
            <h2 className="mb-1.5 text-[17px]">{puedeEditar(usuario.rol) ? "Leídos por la IA" : "Pendientes de revisar por un abogado"}</h2>
            {porRevisar.length === 0 ? (
              <p className="py-1 text-sm text-muted-foreground">Nada pendiente de revisar.</p>
            ) : (
              <>
                <ul className="text-[13.5px]">
                  {porRevisar.slice(0, 4).map((d) => (
                    <li key={d.id}>
                      <Link href={`/documentos/${d.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 py-1.5 hover:text-naranja">
                        <span className="truncate">{d.nombre}</span>
                        {d.expedientes && <NumeroExpediente numero={d.expedientes.numero} className="text-[12px]" />}
                      </Link>
                    </li>
                  ))}
                </ul>
                {porRevisar.length > 4 && <p className="pt-1 text-[12.5px] text-muted-foreground">Y {porRevisar.length - 4} más.</p>}
                {puedeEditar(usuario.rol) && (
                  <Button asChild size="sm" className="mt-2.5">
                    <Link href={`/documentos/${porRevisar[0].id}`}>Revisar el primero</Link>
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function Clave({ href, etiqueta, n, pie }: { href: string; etiqueta: { que: string; de: string; semana: boolean; completa: string; uno: string }; n: number; pie: string }) {
  return (
    <Link href={href} aria-label={`${n} ${n === 1 ? etiqueta.uno : etiqueta.completa}`} className="tarjeta flex min-w-0 flex-col rounded-[20px] bg-bloque px-3 py-3 sm:px-4 sm:py-3.5 transition-colors duration-200 hover:bg-bloque-hondo">
      {/* En el móvil la tarjeta mide un tercio de la pantalla: un punto menos y, si aun así no cabe, la etiqueta se parte por su guion blando (nunca por una letra suelta ni con puntos suspensivos). */}
      <span className="hyphens-manual break-words text-[12px] leading-tight font-medium text-muted-foreground sm:truncate sm:text-[12.5px]">{etiqueta.que}</span>
      <span className="text-[11.5px] leading-tight text-muted-foreground sm:truncate">{etiqueta.de}{etiqueta.semana && <span className="hidden sm:inline"> · 7 días</span>}</span>
      <span className="cifra-grande mt-auto pt-2 text-[38px] sm:text-[48px]">{n}</span>
      <span className="mt-1 hidden truncate text-[12.5px] text-muted-foreground sm:block">{pie}</span>
    </Link>
  );
}

const CORTA = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", timeZone: "UTC" });

function Dia({ dia, hoy }: { dia: DiaHoy; hoy: string }) {
  const vencido = dia.urgencia === "vencido";
  const etiqueta = vencido ? "Vencido" : etiquetaDia(dia.fecha, hoy);
  const fecha = CORTA.format(new Date(`${dia.fecha}T12:00:00Z`)).replace(".", "");
  return (
    <Bloque etiqueta={etiqueta} pie={fecha} roja={vencido || dia.urgencia === "hoy"} urgencia={dia.urgencia}>
      {dia.elementos.map((e) => (
        <Asiento
          key={e.id}
          href={e.expediente ? `/expedientes/${e.expediente.id}` : e.tipo === "tarea" ? "/tareas" : "/agenda"}
          hora={e.hora}
          titulo={e.titulo}
          subtitulo={[TIPO[e.tipo], e.detalle].filter(Boolean).join(", ")}
          rojo={e.tipo === "plazo" && (vencido || dia.urgencia === "hoy")}
          expediente={e.expediente}
          responsable={e.responsable}
        />
      ))}
    </Bloque>
  );
}

/** Un día: su nombre a la izquierda (en rojo si vence o venció) y sus asientos a la derecha. */
function Bloque({ etiqueta, pie, roja = false, urgencia, children }: { etiqueta: string; pie: string; roja?: boolean; urgencia?: string; children: React.ReactNode }) {
  return (
    <section data-urgencia={urgencia} className="grid grid-cols-[minmax(0,1fr)] gap-x-3.5 border-t py-3 first:border-t-0 first:pt-1 sm:grid-cols-[78px_minmax(0,1fr)]">
      <div className="pb-1 sm:pt-2 sm:pb-0">
        <span className={cn("text-sm font-semibold", roja && "text-rojo")}>{etiqueta}</span>
        <span className="ml-2 text-[12.5px] text-tercera sm:ml-0 sm:block">{pie}</span>
      </div>
      <ul className="flex flex-col">{children}</ul>
    </section>
  );
}

function Asiento(p: {
  href: string; hora?: string | null; titulo: string; subtitulo: string; rojo?: boolean;
  expediente: { numero: string } | null; responsable: string | null;
}) {
  return (
    <li>
      <Link
        href={p.href}
        className="-mx-2 grid grid-cols-[minmax(0,1fr)_auto_28px] items-center gap-3 rounded-xl px-2 py-2 transition-colors duration-200 hover:bg-bloque-hondo focus-visible:outline-2 focus-visible:outline-ring"
      >
        <span className="min-w-0">
          <span className="block truncate font-semibold">{p.titulo}</span>
          <span className={cn("block truncate text-[13px] text-muted-foreground", p.rojo && "text-rojo")}>{p.subtitulo}</span>
        </span>
        <span className="text-right whitespace-nowrap">
          {p.hora && <span className="cifras block font-semibold">{p.hora}</span>}
          {p.expediente && <NumeroExpediente numero={p.expediente.numero} className="text-[12px]" />}
        </span>
        {p.responsable ? <Iniciales nombre={p.responsable} className="size-[26px]" /> : <span />}
      </Link>
    </li>
  );
}

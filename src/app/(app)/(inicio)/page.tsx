import Link from "next/link";
import { Iniciales } from "@/components/iniciales";
import { NumeroExpediente } from "@/components/numero-expediente";
import { Button } from "@/components/ui/button";
import { diaMadrid, horaMadrid, hoyMadrid, sumarDias } from "@/lib/agenda/fechas";
import { agendaEntre, documentosPorRevisar, misTareas } from "@/lib/datos/agenda";
import { obtenerUsuarioActual } from "@/lib/datos/usuario";
import { SelectorAlcance } from "@/components/selector-alcance";
import { agruparPorDia, destacado, etiquetaDia, fechaHoy, primero, recuento, ritmo, semanaDe, textoDias, transcurrido, type DiaHoy, type ElementoHoy } from "@/lib/hoy/agrupar";
import { ArrowUpRight, CalendarDays, CircleCheck, FileText, Gavel, Plus, Scale, type LucideIcon } from "lucide-react";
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

  // Para la tarjeta naranja: cuánto del próximo plazo se ha consumido y quién lleva lo de las dos semanas.
  const plazoNegro = negro ? plazos.find((p) => `plazo-${p.id}` === negro.elemento.id) : null;
  const consumido = plazoNegro ? transcurrido(plazoNegro.fecha_inicio, plazoNegro.vencimiento, hoy) : null;
  const personas = [...new Set(elementos.map((e) => e.responsable).filter((x): x is string => !!x))].slice(0, 6);
  const enSemana = r.plazosSemana + r.senalamientosSemana;
  const vencidos = r.plazosVencidos;
  const paraHoy = elementos.filter((e) => e.fecha === hoy).length;
  // El calendario de la semana: qué días tienen algo y las próximas citas y señalamientos.
  const semana = semanaDe(hoy);
  const conAlgo = new Set(elementos.map((e) => e.fecha));
  const proximos = elementos.filter((e) => (e.tipo === "senalamiento" || e.tipo === "cita") && e.fecha >= hoy).slice(0, 3);
  const nombre = usuario.nombre.split(/\s+/)[0];

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h1 className="text-[30px] leading-tight font-bold tracking-[-0.03em] sm:text-[34px]">Hoy</h1>
          <p className="mt-0.5 text-[13.5px] text-muted-foreground first-letter:uppercase">
            {fechaHoy(hoy)} · {saludo()}, {nombre}
          </p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <SelectorAlcance alcance={alcance} href={(a) => `/?ver=${a}`} />
          {puedeEditar(usuario.rol) && (
            <Button asChild className="hidden sm:inline-flex">
              <Link href="/expedientes/nuevo"><Plus aria-hidden className="size-4" />Nuevo expediente</Link>
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        {/* La tarjeta naranja: cómo viene la semana, lo primero que vence y quién lleva lo próximo. */}
        <div className="acento t-entra relative flex min-w-0 flex-col overflow-hidden rounded-[26px] p-5 sm:p-6" style={{ "--i": 0 } as React.CSSProperties}>
          <span className="w-fit rounded-full bg-black/20 px-2.5 py-1 text-[12px] font-medium text-white">
            <span aria-hidden className="mr-1.5 inline-block size-1.5 rounded-full bg-white align-middle" />
            {enSemana} {enSemana === 1 ? "cosa" : "cosas"} en 7 días · {mios ? "tuyo" : "despacho"}
          </span>
          <div className="mt-4 flex items-center gap-6">
            <div className="min-w-0 flex-1">
              <p className="text-[26px] leading-[1.1] font-semibold tracking-[-0.025em] sm:text-[32px]">
                Una semana <span className="cursiva">{ritmo(enSemana)}</span> {mios ? "para ti" : "en el despacho"}
              </p>
              <p className="mt-2.5 max-w-[46ch] text-[13.5px] leading-snug text-white">
                {negro
                  ? <>Lo primero: {negro.elemento.titulo.charAt(0).toLowerCase() + negro.elemento.titulo.slice(1)}, {textoDias(negro.dias).toLowerCase()}.</>
                  : "Ningún plazo pendiente en las dos próximas semanas."}
              </p>
            </div>
            {consumido !== null && <Anillo fraccion={consumido} personas={personas} />}
          </div>
          <dl className="mt-5 flex gap-5 text-white">
            <Cifra etiqueta="Vencidos" n={vencidos} />
            <Cifra etiqueta="Para hoy" n={paraHoy} />
            <Cifra etiqueta={mios ? "Tareas tuyas" : "Tareas"} n={r.tareas} />
          </dl>
          <div className="mt-5 flex flex-wrap gap-2">
            {negro && (
              <Link
                href={negro.elemento.expediente ? `/expedientes/${negro.elemento.expediente.id}` : "/agenda"}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-4 text-[13px] font-semibold text-tinta transition-transform duration-200 active:scale-[0.98]"
              >
                Abrir el plazo <ArrowUpRight aria-hidden className="size-3.5" />
              </Link>
            )}
            <Link href={`/agenda?ver=${alcance}`} className="inline-flex h-9 items-center rounded-full border border-white/45 px-4 text-[13px] font-medium text-white hover:bg-white/10">
              Abrir la agenda
            </Link>
          </div>
        </div>

        {/* La semana: hoy en naranja, un punto en los días con algo, y las próximas citas y señalamientos. */}
        <div className="tarjeta t-entra flex min-w-0 flex-col rounded-[26px] bg-bloque p-5" style={{ "--i": 1 } as React.CSSProperties}>
          <div className="flex items-start gap-3">
            <span className="cifra-grande text-[44px] text-acento-hondo">{hoy.slice(8)}</span>
            <span className="min-w-0 pt-1 leading-tight">
              <span className="block text-[15px] font-semibold first-letter:uppercase">{DIA_SEMANA.format(new Date(`${hoy}T12:00:00Z`))}</span>
              <span className="block text-[12.5px] text-muted-foreground">{MES.format(new Date(`${hoy}T12:00:00Z`))} · {r.senalamientosSemana} {r.senalamientosSemana === 1 ? "señalamiento" : "señalamientos"}</span>
            </span>
            <span aria-hidden className="icono-circulo ml-auto"><CalendarDays className="size-4" /></span>
          </div>
          <ol aria-label="Esta semana" className="mt-4 grid grid-cols-7 gap-1 rounded-2xl bg-white/55 p-1.5 text-center">
            {semana.map((d) => {
              const esHoy = d === hoy;
              return (
                <li key={d} aria-current={esHoy ? "date" : undefined} className={cn("flex flex-col items-center rounded-xl py-1.5", esHoy && "bg-acento text-white shadow-[0_6px_14px_-6px_rgb(196_80_10/0.55)]")}>
                  <span className={cn("text-[10.5px] font-medium uppercase", esHoy ? "text-white" : "text-muted-foreground")}>{INICIAL.format(new Date(`${d}T12:00:00Z`)).charAt(0)}</span>
                  <span className="cifras text-[14px] font-semibold">{Number(d.slice(8))}</span>
                  <span aria-hidden className={cn("mt-0.5 size-1 rounded-full", conAlgo.has(d) ? (esHoy ? "bg-white" : "bg-acento") : "bg-transparent")} />
                </li>
              );
            })}
          </ol>
          <ul className="mt-3 flex flex-col gap-1.5">
            {proximos.length === 0 ? (
              <li className="py-2 text-[13px] text-muted-foreground">Sin citas ni señalamientos próximos.</li>
            ) : (
              proximos.map((e, i) => (
                <li key={e.id}>
                  <Link
                    href={e.expediente ? `/expedientes/${e.expediente.id}` : "/agenda"}
                    className="flex items-center gap-3 rounded-2xl bg-white/60 px-3 py-2 transition-colors duration-200 hover:bg-white/90"
                  >
                    <span className="cifras w-11 shrink-0 text-[12.5px] font-semibold text-muted-foreground">{e.hora ?? etiquetaDia(e.fecha, hoy)}</span>
                    <span aria-hidden className={cn("h-8 w-[3px] shrink-0 rounded-full", e.tipo === "senalamiento" ? "bg-acento" : "bg-tinta/35")} />
                    <span className="min-w-0 flex-1 leading-tight">
                      <span className="block truncate text-[13px] font-semibold">{e.titulo}</span>
                      <span className="block truncate text-[12px] text-muted-foreground">{etiquetaDia(e.fecha, hoy)}{e.detalle ? ` · ${e.detalle}` : ""}</span>
                    </span>
                    {i === 0 && <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold shadow-[0_1px_2px_rgb(60_30_25/0.1)]">Próximo</span>}
                  </Link>
                </li>
              ))
            )}
          </ul>
        </div>
      </div>

      {/* La frase completa, para lectores de pantalla; a la vista, las tarjetas. */}
      <div data-testid="recuento-hoy" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <p className="sr-only">{fraseAlcance(r, alcance)}</p>
        <Clave orden={2} destacada icono={Scale} href={`/agenda?ver=${alcance}`} etiqueta={etq.plazos} n={r.plazosSemana} pie={plazo1 ? `El primero, ${etiquetaDia(plazo1.fecha, hoy).toLowerCase()}` : "Ninguno en 7 días"} marca={vencidos ? `${vencidos} vencido${vencidos === 1 ? "" : "s"}` : null} />
        <Clave orden={3} icono={Gavel} href={`/agenda?ver=${alcance}`} etiqueta={etq.senalamientos} n={r.senalamientosSemana} pie={senal1 ? `${etiquetaDia(senal1.fecha, hoy)} ${senal1.hora ?? ""}`.trim() : "Ninguno en 7 días"} marca={null} />
        <Clave orden={4} icono={CircleCheck} href="/tareas" etiqueta={etq.tareas} n={r.tareas} pie={altas ? `${altas} de prioridad alta` : "Ninguna de prioridad alta"} marca={altas ? "Alta" : null} />
        <Clave
          orden={5}
          icono={FileText}
          href={porRevisar[0] ? `/documentos/${porRevisar[0].id}` : "/expedientes"}
          etiqueta={{ que: "Leídos por la IA", de: "por revisar", semana: false, completa: "documentos leídos por la IA por revisar", uno: "documento leído por la IA por revisar" }}
          n={porRevisar.length}
          pie={porRevisar.length ? "Esperan a un abogado" : "Nada pendiente"}
          marca={null}
        />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <div className="tarjeta t-entra min-w-0 rounded-[26px] bg-bloque px-4 pt-4 pb-2 sm:px-5" style={{ "--i": 6 } as React.CSSProperties}>
          <div className="mb-1 flex items-baseline">
            <h2 className="text-[16px] font-semibold">Próximas dos semanas</h2>
            <Link href={`/agenda?ver=${alcance}`} className="ml-auto text-[13px] font-medium text-acento-hondo hover:underline">Ver la agenda ›</Link>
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
          <div data-testid="por-revisar" className="tarjeta t-entra rounded-[26px] bg-bloque px-5 py-4" style={{ "--i": 6 } as React.CSSProperties}>
            {/* La becaria no revisa: para ella es lo que espera a un abogado (B14). */}
            <div className="mb-1.5 flex items-center gap-3">
              <span aria-hidden className="icono-circulo"><FileText className="size-4" /></span>
              <h2 className="text-[16px] font-semibold">{puedeEditar(usuario.rol) ? "Leídos por la IA" : "Pendientes de revisar por un abogado"}</h2>
            </div>
            {porRevisar.length === 0 ? (
              <p className="py-1 text-sm text-muted-foreground">Nada pendiente de revisar.</p>
            ) : (
              <>
                <ul className="text-[13.5px]">
                  {porRevisar.slice(0, 4).map((d) => (
                    <li key={d.id}>
                      <Link href={`/documentos/${d.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 border-b py-2 last:border-b-0 hover:text-acento-hondo">
                        <span className="truncate">{d.nombre}</span>
                        {d.expedientes && <NumeroExpediente numero={d.expedientes.numero} className="text-[12px]" />}
                      </Link>
                    </li>
                  ))}
                </ul>
                {porRevisar.length > 4 && <p className="pt-1 text-[12.5px] text-muted-foreground">Y {porRevisar.length - 4} más.</p>}
                {puedeEditar(usuario.rol) && (
                  <Button asChild size="sm" className="mt-3">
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

const DIA_SEMANA = new Intl.DateTimeFormat("es-ES", { weekday: "long", timeZone: "UTC" });
const MES = new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric", timeZone: "UTC" });
const INICIAL = new Intl.DateTimeFormat("es-ES", { weekday: "short", timeZone: "UTC" });

function saludo() {
  const h = Number(new Date().toLocaleString("es-ES", { hour: "numeric", hour12: false, timeZone: "Europe/Madrid" }));
  return h < 14 ? "Buenos días" : h < 21 ? "Buenas tardes" : "Buenas noches";
}

/** Una cifra de la tarjeta naranja, separada de la siguiente por una línea fina. */
function Cifra({ etiqueta, n }: { etiqueta: string; n: number }) {
  return (
    <div className="flex flex-col-reverse border-l border-white/25 pl-3 first:border-l-0 first:pl-0">
      <dt className="mt-1 text-[11.5px] text-white">{etiqueta}</dt>
      <dd className="cifra-grande text-[26px]">{n}</dd>
    </div>
  );
}

/** El anillo: cuánto del próximo plazo se ha consumido, con las personas que llevan lo de estas semanas alrededor. */
function Anillo({ fraccion, personas }: { fraccion: number; personas: string[] }) {
  const r = 46;
  const vuelta = 2 * Math.PI * r;
  return (
    <div className="relative hidden size-[148px] shrink-0 sm:block">
      <svg viewBox="0 0 120 120" aria-hidden className="absolute inset-0 size-full -rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" stroke="white" strokeOpacity={0.18} strokeWidth={7} />
        <circle cx="60" cy="60" r={r} fill="none" stroke="white" strokeWidth={7} strokeLinecap="round" strokeDasharray={`${vuelta * fraccion} ${vuelta}`} />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <span className="cifra-grande text-[30px]">{Math.round(fraccion * 100)}<span className="text-[16px]">%</span></span>
        <span className="mt-1 text-[10.5px] leading-tight text-white">del plazo<br />consumido</span>
      </div>
      {personas.map((p, i) => {
        const angulo = (-60 + i * (300 / Math.max(personas.length, 1))) * (Math.PI / 180);
        return (
          <span key={p} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${50 + 50 * Math.cos(angulo)}%`, top: `${50 + 50 * Math.sin(angulo)}%` }}>
            <Iniciales nombre={p} className="size-7 ring-2 ring-[#a8420a]" />
          </span>
        );
      })}
    </div>
  );
}

function Clave({ href, etiqueta, n, pie, icono: Icono, marca, destacada = false, orden }: {
  href: string; etiqueta: { que: string; de: string; semana: boolean; completa: string; uno: string }; n: number; pie: string;
  icono: LucideIcon; marca: string | null; destacada?: boolean; orden: number;
}) {
  return (
    <Link
      href={href}
      aria-label={`${n} ${n === 1 ? etiqueta.uno : etiqueta.completa}`}
      style={{ "--i": orden } as React.CSSProperties}
      className={cn(
        "t-entra flex min-w-0 flex-col rounded-[22px] p-4 transition-transform duration-200 active:scale-[0.99]",
        destacada ? "acento" : "tarjeta bg-bloque hover:bg-bloque-hondo",
      )}
    >
      <span className="flex items-start justify-between gap-2">
        <span aria-hidden className="icono-circulo"><Icono className="size-4" /></span>
        {marca && (
          <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", destacada ? "bg-white text-acento-hondo" : "bg-rojo-suave text-rojo")}>{marca}</span>
        )}
      </span>
      <span className="cifra-grande mt-4 text-[34px] sm:text-[38px]">{n}</span>
      <span className="mt-1.5 truncate text-[13px] font-semibold">{etiqueta.que} <span className={cn("font-normal", destacada ? "text-white" : "text-muted-foreground")}>{etiqueta.de}{etiqueta.semana && " · 7 días"}</span></span>
      <span className={cn("mt-0.5 truncate text-[12px]", destacada ? "text-white" : "text-muted-foreground")}>{pie}</span>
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

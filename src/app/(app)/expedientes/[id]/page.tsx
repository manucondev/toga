import { fechaRelativa } from "@/lib/ai/asistente/historial";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { EtiquetaConfidencial } from "@/components/estado-expediente";
import Link from "next/link";
import { FormularioAnotacion } from "@/components/bitacora/formulario-anotacion";
import { LineaTiempo } from "@/components/bitacora/linea-tiempo";
import { EtiquetaLectura } from "@/components/lectura/etiqueta-lectura";
import { FormularioPlazo } from "@/components/plazos/formulario-plazo";
import { ListaPlazos } from "@/components/plazos/lista-plazos";
import { SubirDocumento } from "@/components/subir-documento";
import { Iniciales } from "@/components/iniciales";
import { NumeroExpediente } from "@/components/numero-expediente";
import { ZonaSoltar } from "./zona-soltar";
import { FormularioTarea, ListaTareas } from "@/components/tareas/tareas";
import { SalgoDelJuzgado } from "@/components/dictado/salgo-del-juzgado";
import { Button } from "@/components/ui/button";
import { TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { diaLargo, diaMadrid, horaMadrid, hoyMadrid } from "@/lib/agenda/fechas";
import { FormularioEvento } from "@/components/agenda/formulario-evento";
import { eventosDeExpediente, festivosDelDespacho, personasDelDespacho, plazosDeExpediente, tareasDeExpediente } from "@/lib/datos/agenda";
import { obtenerFichaExpediente } from "@/lib/datos/expedientes";
import { obtenerUsuarioActual } from "@/lib/datos/usuario";
import { TIPOS_ESCRITO } from "@/lib/escritos/plantillas";
import { diasHasta, textoDias, transcurrido } from "@/lib/hoy/agrupar";
import { AnilloTranscurrido } from "@/components/plazos/transcurrido";
import type { Jurisdiccion } from "@/lib/plazos/calcular";
import { fechaLegible } from "@/lib/plazos/calcular";
import { cn } from "@/lib/utils";
import { ESTADOS_EXPEDIENTE, JURISDICCIONES, ROLES_PARTE, fechaCorta, puedeEditar } from "@/lib/vocabulario";
import { FormularioParte } from "./formulario-parte";
import { MenuEscritos } from "./menu-escritos";
import { MenuMas } from "./menu-mas";
import { PestanasFicha } from "./pestanas";
import { PESTANAS } from "./pestanas-lista";

const PIDE_MEMORIA = "Actualiza la memoria de este expediente con lo último de la bitácora y los documentos.";

/**
 * Ficha del expediente (capa 6): cabecera con lo esencial y el próximo plazo, y cuatro pestañas (Resumen,
 * Documentos, Plazos y tareas, Bitácora). Los escritos son un menú y la memoria se actualiza con el asistente.
 */
export default async function FichaExpediente({ params, searchParams }: PageProps<"/expedientes/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const pestana = PESTANAS.find((x) => x === sp.tab) ?? "resumen";
  const supabase = await crearClienteServidor();
  const [{ expediente: e, partes, documentos, actuaciones, cambios, nombres }, usuario, plazos, tareas, festivos, personas, conversaciones, eventos] = await Promise.all([
    obtenerFichaExpediente(id),
    obtenerUsuarioActual(),
    plazosDeExpediente(id),
    tareasDeExpediente(id),
    festivosDelDespacho(),
    personasDelDespacho(),
    // Las conversaciones del asistente sobre este expediente (solo las tuyas, por la RLS) (B10).
    supabase.from("conversaciones_ia").select("id, titulo, updated_at", { count: "exact" }).eq("expediente_id", id).order("updated_at", { ascending: false }).limit(2),
    eventosDeExpediente(id),
  ]);
  const cliente = e.clientes as unknown as { id: string; nombre: string } | null;
  const responsable = e.perfiles as unknown as { nombre: string } | null;
  const editor = puedeEditar(usuario.rol);
  const hoy = hoyMadrid();
  const pendientes = plazos.filter((p) => p.estado !== "cumplido");
  const proximo = pendientes[0] ?? null;

  const dias = proximo ? diasHasta(proximo.vencimiento, hoy) : null;
  const contrarios = partes.filter((p) => p.rol === "contrario").map((p) => p.nombre);
  const estado = ESTADOS_EXPEDIENTE[e.estado as keyof typeof ESTADOS_EXPEDIENTE];

  // «Próximo señalamiento» en lugar de los días que lleva abierto (B3): si no hay ninguno, la tarjeta no sale.
  const senalamiento = eventos.find((x) => x.tipo === "senalamiento") ?? null;
  const tareasPendientes = tareas.filter((t) => t.estado !== "hecha").length;
  const ultimoDocumento = documentos.reduce<string | null>((m, d) => (!m || d.created_at > m ? d.created_at : m), null);

  const ficha = (
    <section className="flex flex-col gap-4">
      <header className="flex flex-col gap-5">
        <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
          <div className="min-w-0">
            {/* El número va también en el título, oculto, para que el encabezado identifique el expediente. */}
            <h1 className="text-[28px] leading-tight font-bold tracking-[-0.03em] sm:text-[34px]">
              <span className="sr-only">{e.numero} · </span>
              {e.titulo}
            </h1>
            <p className="mt-0.5 text-[13.5px] text-muted-foreground">
              Expediente <NumeroExpediente numero={e.numero} />, {estado.toLowerCase()} · {cliente?.nombre ?? "Sin cliente"}
              {contrarios.length > 0 && ` contra ${contrarios.join(", ")}`}
              {e.confidencial && <EtiquetaConfidencial className="ml-2 align-[1px]" />}
            </p>
          </div>
          <div className="ml-auto flex flex-wrap gap-2 max-sm:w-full max-sm:flex-nowrap">
            {/* En el móvil, «Generar escrito» y «Editar» van al «⋯» (B2), y las tres acciones caben en una fila. */}
            {editor && (
              <div className="contents max-sm:hidden">
                <MenuEscritos expedienteId={e.id} tipos={TIPOS_ESCRITO} />
                <Button asChild variant="outline">
                  <Link href={`/expedientes/${e.id}/editar`}>Editar</Link>
                </Button>
              </div>
            )}
            {editor && (
              <div className="sm:hidden">
                <MenuMas expedienteId={e.id} tipos={TIPOS_ESCRITO} />
              </div>
            )}
            <SalgoDelJuzgado expedienteId={e.id} numero={e.numero} />
            {/* En el móvil, «Preguntar» a secas para que las acciones quepan en una fila; el nombre accesible no cambia. */}
            <Button asChild>
              <Link href={`/asistente?expediente=${e.id}`} aria-label="Preguntar al asistente">
                <span>Preguntar<span className="max-sm:hidden"> al asistente</span></span>
              </Link>
            </Button>
          </div>
        </div>

        <div className={cn("grid grid-cols-[minmax(0,1fr)] gap-3", senalamiento ? "lg:grid-cols-5" : "lg:grid-cols-4")}>
          {/* La cuenta atrás: la única tarjeta naranja de la ficha. El anillo es la parte del plazo ya consumida. Ocupa
              dos columnas, con sitio para la descripción entera; con señalamiento próximo, la rejilla es de cinco. */}
          <div data-testid="proximo-plazo" style={{ "--i": 0 } as React.CSSProperties} className={cn("t-entra relative flex min-w-0 flex-col rounded-[22px] p-5 lg:col-span-2", proximo ? "acento" : "tarjeta bg-bloque")}>
            {proximo && dias !== null && dias < 7 && (
              <span className="absolute top-4 right-4 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-[#9a3c06]">{dias <= 0 ? textoDias(dias) : "Esta semana"}</span>
            )}
            {proximo && dias !== null ? (
              <span className="flex flex-1 items-end justify-between gap-3">
                <span className="min-w-0">
                  <span className="cifra-grande block text-[38px]">{dias > 0 ? <>{dias} <span className="text-[20px]">{dias === 1 ? "día" : "días"}</span></> : dias === 0 ? "Hoy" : `−${-dias} d`}</span>
                  <span className="mt-1.5 line-clamp-2 text-[13px] leading-snug font-semibold">Próximo plazo: <span className="font-normal text-white">{proximo.descripcion}</span></span>
                  <span className="mt-0.5 block text-[12px] text-white first-letter:uppercase" title={fechaLegible(proximo.vencimiento)}>{fechaBreve(proximo.vencimiento)}</span>
                </span>
                <AnilloTranscurrido fraccion={transcurrido(proximo.fecha_inicio, proximo.vencimiento, hoy)} className="text-white" />
              </span>
            ) : (
              <>
                <span className="mt-4 text-[15px] font-semibold">Próximo plazo: ninguno</span>
                <span className="mt-1 text-[12px] text-muted-foreground">Los plazos se calculan en «Plazos y tareas».</span>
              </>
            )}
          </div>
          {/* Las demás cifras, en un solo panel separadas por una línea: una tarjeta por número eran demasiados marcos. */}
          <div style={{ "--i": 1 } as React.CSSProperties} className={cn("tarjeta t-entra grid grid-cols-2 overflow-hidden rounded-[22px] bg-bloque", senalamiento ? "lg:col-span-3 lg:grid-cols-3" : "lg:col-span-2")}>
          <Cifra i={0} n={pendientes.length + tareasPendientes} etiqueta="Pendientes" pie={`${pendientes.length} ${pendientes.length === 1 ? "plazo" : "plazos"} · ${tareasPendientes} ${tareasPendientes === 1 ? "tarea" : "tareas"}`} />
          <Cifra i={1} n={documentos.length} etiqueta="Documentos" pie={ultimoDocumento ? `El último, ${fechaCorta(ultimoDocumento)}` : "Ninguno todavía"} />
          {senalamiento && (
            <Cifra
              i={2}
              n={<span className="cifras">{fechaBreve(diaMadrid(senalamiento.inicio)).replace(/^\S+ /, "")}</span>}
              etiqueta="Próximo señalamiento"
              pie={`${horaMadrid(senalamiento.inicio)} · ${senalamiento.titulo}`}
              ancha
            />
          )}
          </div>
        </div>

        <dl style={{ "--i": 4 } as React.CSSProperties} className="tarjeta t-entra grid grid-cols-[minmax(0,1fr)] gap-x-7 gap-y-4 rounded-[22px] bg-bloque px-5 py-[18px] sm:grid-cols-[repeat(2,minmax(0,1fr))] lg:grid-cols-[repeat(3,minmax(0,1fr))]">
          <Dato etiqueta="Cliente">
            {cliente ? <Link href={`/clientes/${cliente.id}`} className="underline decoration-input underline-offset-4 hover:decoration-foreground">{cliente.nombre}</Link> : "Sin cliente"}
          </Dato>
          <Dato etiqueta="Responsable">
            {responsable ? (
              <span className="flex items-center gap-2"><Iniciales nombre={responsable.nombre} className="size-[22px] text-[9.5px]" />{responsable.nombre}</span>
            ) : (
              "Sin asignar"
            )}
          </Dato>
          <Dato etiqueta="Órgano judicial">{e.organo_judicial || "Sin indicar"}</Dato>
          <Dato etiqueta="Nº de autos"><span className="cifras">{e.numero_autos || "Sin indicar"}</span></Dato>
          <Dato etiqueta="Jurisdicción">{JURISDICCIONES[e.jurisdiccion as keyof typeof JURISDICCIONES]}{e.materia && `, ${e.materia.toLowerCase()}`}</Dato>
          <Dato etiqueta="Abierto el">{fechaCorta(e.created_at)}</Dato>
        </dl>
      </header>

      <PestanasFicha inicial={pestana}>
        <TabsList variant="pildora">
          <TabsTrigger value="resumen">Resumen</TabsTrigger>
          <TabsTrigger value="documentos">Documentos <Cuenta n={documentos.length} /></TabsTrigger>
          <TabsTrigger value="plazos">Plazos y tareas <Cuenta n={pendientes.length + tareas.filter((t) => t.estado !== "hecha").length} /></TabsTrigger>
          <TabsTrigger value="bitacora">Bitácora</TabsTrigger>
        </TabsList>

        <TabsContent value="resumen" className="flex flex-col gap-8 pt-4">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <Bloque titulo="Últimas actuaciones" tarjeta>
              <LineaTiempo actuaciones={actuaciones} cambios={cambios} nombres={nombres} limite={5} />
            </Bloque>
            <Bloque titulo="Plazos pendientes" tarjeta>
              <ListaPlazos plazos={pendientes.slice(0, 4)} puedeEditar={editor} hoy={hoy} />
            </Bloque>
          </div>

          <Bloque
            linea
            titulo="Memoria"
            accion={
              editor && <Link href={`/asistente?expediente=${e.id}&pregunta=${encodeURIComponent(PIDE_MEMORIA)}`} className="text-[13px] font-medium text-acento-hondo hover:underline">
                Actualizar con el asistente
              </Link>
            }
          >
            {e.memoria ? (
              <p className="max-w-[70ch] text-sm whitespace-pre-line">{e.memoria}</p>
            ) : (
              <p className="text-sm text-muted-foreground">Sin memoria todavía.</p>
            )}
          </Bloque>

          <Bloque
            linea
            titulo={`Conversaciones sobre este expediente${conversaciones.count ? ` (${conversaciones.count})` : ""}`}
            accion={
              (conversaciones.count ?? 0) > 0 && (
                <Link href={`/asistente?expediente=${e.id}`} className="text-[13px] font-medium text-acento-hondo hover:underline">Ver todas</Link>
              )
            }
          >
            {(conversaciones.data ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Sin conversaciones.{" "}
                <Link href={`/asistente?expediente=${e.id}`} className="font-medium text-acento-hondo hover:underline">Preguntar</Link>
              </p>
            ) : (
              <ul className="flex flex-col divide-y text-sm" data-testid="conversaciones-expediente">
                {(conversaciones.data ?? []).map((c) => (
                  <li key={c.id} className="flex items-baseline gap-3 py-2">
                    <Link href={`/asistente?c=${c.id}`} className="min-w-0 truncate font-medium hover:text-acento-hondo">{c.titulo}</Link>
                    <span className="cifras ml-auto shrink-0 text-muted-foreground">{fechaRelativa(c.updated_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Bloque>

          <div>
            <Bloque titulo="Partes">
              <div className="flex flex-col gap-4">
                {partes.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No hay partes registradas.</p>
                ) : (
                  <ul className="divide-y text-sm">
                    {partes.map((p) => (
                      <li key={p.id} className="flex flex-wrap items-baseline gap-x-3 py-2">
                        <span className="font-medium">{p.nombre}</span>
                        <span className="text-muted-foreground">{ROLES_PARTE[p.rol as keyof typeof ROLES_PARTE]}</span>
                        {p.documento_identidad && <span className="cifras ml-auto font-mono text-xs text-muted-foreground">{p.documento_identidad}</span>}
                      </li>
                    ))}
                  </ul>
                )}
                {editor && <FormularioParte expedienteId={e.id} />}
              </div>
            </Bloque>
          </div>
        </TabsContent>

        <TabsContent value="documentos" className="flex flex-col gap-4 pt-4">
          {editor && cliente && <SubirDocumento clienteId={cliente.id} expedienteId={e.id} />}
          {documentos.length === 0 ? (
            <p className="text-sm text-muted-foreground">No hay documentos en este expediente.</p>
          ) : (
            <ul className="tarjeta divide-y rounded-[22px] bg-denso px-1 text-sm">
              {documentos.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5">
                  <Link href={`/documentos/${d.id}`} className="font-medium hover:underline">{d.nombre}</Link>
                  <EtiquetaLectura estado={d.estado_lectura} />
                  <span className="cifras ml-auto text-muted-foreground">{fechaCorta(d.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="plazos" className="grid gap-8 pt-4 lg:grid-cols-2">
          <Bloque titulo="Plazos">
            <div className="flex flex-col gap-4">
              {editor && <FormularioPlazo expedienteId={e.id} jurisdiccion={e.jurisdiccion as Jurisdiccion} festivos={festivos} />}
              <ListaPlazos plazos={plazos} puedeEditar={editor} hoy={hoy} />
            </div>
          </Bloque>
          <Bloque titulo="Tareas">
            <div className="flex flex-col gap-4">
              <FormularioTarea expedienteId={e.id} personas={personas} usuarioId={usuario.id} />
              <ListaTareas tareas={tareas} usuario={{ id: usuario.id, rol: usuario.rol }} />
            </div>
          </Bloque>
          {/* Los señalamientos y citas del expediente (B16): la vista que se prepara está en su ficha. */}
          <div className="lg:col-span-2">
            <Bloque titulo="Señalamientos y citas">
              <div className="flex flex-col gap-4">
                {eventos.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Sin señalamientos ni citas próximos.</p>
                ) : (
                  <ul className="divide-y text-sm" data-testid="eventos-expediente">
                    {eventos.map((ev) => (
                      <li key={ev.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 py-2">
                        <span className="cifras w-12 shrink-0 font-medium">{horaMadrid(ev.inicio)}</span>
                        <span className="font-medium">{ev.titulo}</span>
                        <span className="text-muted-foreground">{ev.tipo === "senalamiento" ? "Señalamiento" : "Cita"}{ev.lugar ? ` · ${ev.lugar}` : ""}</span>
                        <span className="ml-auto text-muted-foreground">{diaLargo(diaMadrid(ev.inicio))}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {editor && <FormularioEvento expedienteId={e.id} />}
              </div>
            </Bloque>
          </div>
        </TabsContent>

        <TabsContent value="bitacora" className="flex flex-col gap-4 pt-4">
          <FormularioAnotacion expedienteId={e.id} />
          <div className="tarjeta rounded-[22px] bg-denso px-5 py-4">
            <LineaTiempo actuaciones={actuaciones} cambios={cambios} nombres={nombres} />
          </div>
        </TabsContent>
      </PestanasFicha>
    </section>
  );
  // Quien puede subir documentos puede soltarlos en cualquier parte de la ficha (capa 6).
  return editor && cliente ? (
    <ZonaSoltar clienteId={cliente.id} expedienteId={e.id} numero={e.numero}>{ficha}</ZonaSoltar>
  ) : (
    ficha
  );
}

function Cuenta({ n }: { n: number }) {
  return n > 0 ? <span className="cifras ml-1 text-xs font-normal text-tercera">{n}</span> : null;
}

/** `tarjeta`: en un panel; `linea`: sin marco, separado por una línea arriba (Memoria y Conversaciones). */
function Bloque({ titulo, accion, tarjeta = false, linea = false, children }: { titulo: string; accion?: React.ReactNode; tarjeta?: boolean; linea?: boolean; children: React.ReactNode }) {
  return (
    <section aria-label={titulo} className={cn("flex min-w-0 flex-col gap-3", tarjeta && "tarjeta rounded-[22px] bg-bloque px-5 pt-5 pb-3", linea && "border-t border-separador pt-5")}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[16px] font-semibold">{titulo}</h2>
        {accion}
      </div>
      {children}
    </section>
  );
}

/** «vie 29 ene»: la fecha del plazo en la tarjeta, sin cortarse. */
const BREVE = new Intl.DateTimeFormat("es-ES", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
function fechaBreve(dia: string): string {
  return BREVE.format(new Date(`${dia}T12:00:00Z`)).replace(/\./g, "").replace(",", "");
}

/** Una celda del panel de cifras. `ancha`: la tercera cifra, que en el móvil ocupa la fila entera para no quedarse sola en media fila. */
function Cifra({ n, etiqueta, pie, i, ancha = false }: { n: React.ReactNode; etiqueta: string; pie: string; i: number; ancha?: boolean }) {
  return (
    <div className={cn("flex min-w-0 flex-col border-separador p-4", i > 0 && "lg:border-l", i % 2 === 1 && "max-lg:border-l", i >= 2 && "max-lg:border-t", ancha && "max-lg:col-span-2")}>
      <span className="cifra-grande text-[38px]">{n}</span>
      <span className="mt-1.5 text-[13px] leading-snug font-semibold">{etiqueta}</span>
      <span className="mt-0.5 truncate text-[12px] text-muted-foreground" title={pie}>{pie}</span>
    </div>
  );
}

function Dato({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[12.5px] text-muted-foreground">{etiqueta}</dt>
      <dd className="mt-0.5 text-[15px] font-semibold">{children}</dd>
    </div>
  );
}

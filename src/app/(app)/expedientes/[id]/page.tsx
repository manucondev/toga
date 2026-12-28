import { MessageSquareText, Pencil } from "lucide-react";
import Link from "next/link";
import { FormularioAnotacion } from "@/components/bitacora/formulario-anotacion";
import { LineaTiempo } from "@/components/bitacora/linea-tiempo";
import { EtiquetaLectura } from "@/components/lectura/etiqueta-lectura";
import { FormularioPlazo } from "@/components/plazos/formulario-plazo";
import { ListaPlazos } from "@/components/plazos/lista-plazos";
import { SubirDocumento } from "@/components/subir-documento";
import { ZonaSoltar } from "./zona-soltar";
import { FormularioTarea, ListaTareas } from "@/components/tareas/tareas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { hoyMadrid } from "@/lib/agenda/fechas";
import { festivosDelDespacho, personasDelDespacho, plazosDeExpediente, tareasDeExpediente } from "@/lib/datos/agenda";
import { obtenerFichaExpediente } from "@/lib/datos/expedientes";
import { obtenerUsuarioActual } from "@/lib/datos/usuario";
import { TIPOS_ESCRITO } from "@/lib/escritos/plantillas";
import { urgencia } from "@/lib/hoy/agrupar";
import type { Jurisdiccion } from "@/lib/plazos/calcular";
import { fechaLegible } from "@/lib/plazos/calcular";
import { cn } from "@/lib/utils";
import { ESTADOS_EXPEDIENTE, JURISDICCIONES, ROLES_PARTE, fechaCorta, puedeEditar } from "@/lib/vocabulario";
import { FormularioParte } from "./formulario-parte";
import { MenuEscritos } from "./menu-escritos";

const PIDE_MEMORIA = "Actualiza la memoria de este expediente con lo último de la bitácora y los documentos.";

/**
 * Ficha del expediente (capa 6): cabecera con lo esencial y el próximo plazo, y cuatro pestañas (Resumen,
 * Documentos, Plazos y tareas, Bitácora). Los escritos son un menú y la memoria se actualiza con el asistente.
 */
export default async function FichaExpediente({ params }: PageProps<"/expedientes/[id]">) {
  const { id } = await params;
  const [{ expediente: e, partes, documentos, actuaciones, cambios, nombres }, usuario, plazos, tareas, festivos, personas] = await Promise.all([
    obtenerFichaExpediente(id),
    obtenerUsuarioActual(),
    plazosDeExpediente(id),
    tareasDeExpediente(id),
    festivosDelDespacho(),
    personasDelDespacho(),
  ]);
  const cliente = e.clientes as unknown as { id: string; nombre: string } | null;
  const responsable = e.perfiles as unknown as { nombre: string } | null;
  const editor = puedeEditar(usuario.rol);
  const hoy = hoyMadrid();
  const pendientes = plazos.filter((p) => p.estado !== "cumplido");
  const proximo = pendientes[0] ?? null;
  const urgenciaProximo = proximo ? urgencia(proximo.vencimiento, hoy) : null;

  const ficha = (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-5 border-b pb-6">
        <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <h1 className="text-3xl leading-tight">
              <span className="cifras align-middle font-mono text-base text-lapiz">{e.numero}</span>
              <span className="text-lapiz"> · </span>
              {e.titulo}
            </h1>
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary">{ESTADOS_EXPEDIENTE[e.estado as keyof typeof ESTADOS_EXPEDIENTE]}</Badge>
              {e.confidencial && <Badge variant="outline" className="border-burdeos text-burdeos">Confidencial</Badge>}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href={`/asistente?expediente=${e.id}`}>
                <MessageSquareText aria-hidden />
                Preguntar al asistente
              </Link>
            </Button>
            {editor && <MenuEscritos expedienteId={e.id} tipos={TIPOS_ESCRITO} />}
            {editor && (
              <Button asChild variant="outline">
                <Link href={`/expedientes/${e.id}/editar`}>
                  <Pencil aria-hidden />
                  Editar
                </Link>
              </Button>
            )}
          </div>
        </div>

        <dl className="grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-3 text-sm sm:grid-cols-[repeat(2,minmax(0,1fr))] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1fr)_minmax(15rem,1.2fr)]">
          <Dato etiqueta="Cliente">
            {cliente ? <Link href={`/clientes/${cliente.id}`} className="underline decoration-linea underline-offset-4 hover:decoration-foreground">{cliente.nombre}</Link> : "Sin cliente"}
          </Dato>
          <Dato etiqueta="Órgano judicial">{e.organo_judicial || "Sin indicar"}</Dato>
          <Dato etiqueta="Nº de autos"><span className="cifras">{e.numero_autos || "Sin indicar"}</span></Dato>
          <div
            data-testid="proximo-plazo"
            className={cn(
              "rounded-md border px-3 py-2",
              urgenciaProximo === "vencido" && "border-burdeos bg-burdeos-suave",
              urgenciaProximo === "hoy" && "border-burdeos",
              urgenciaProximo === "semana" && "border-ambar/60 bg-ambar-suave",
            )}
          >
            <dt className="text-xs text-lapiz">Próximo plazo</dt>
            <dd>
              {proximo ? (
                <>
                  <span className={cn("font-medium", (urgenciaProximo === "vencido" || urgenciaProximo === "hoy") && "text-burdeos", urgenciaProximo === "semana" && "text-ambar")}>
                    {urgenciaProximo === "vencido" ? "Vencido el " : urgenciaProximo === "hoy" ? "Vence hoy, " : "Vence el "}
                    {fechaLegible(proximo.vencimiento)}
                  </span>
                  <span className="block truncate text-lapiz">{proximo.descripcion}</span>
                </>
              ) : (
                <span className="text-lapiz">Ninguno pendiente</span>
              )}
            </dd>
          </div>
        </dl>
      </header>

      <Tabs defaultValue="resumen">
        <TabsList>
          <TabsTrigger value="resumen">Resumen</TabsTrigger>
          <TabsTrigger value="documentos">Documentos <Cuenta n={documentos.length} /></TabsTrigger>
          <TabsTrigger value="plazos">Plazos y tareas <Cuenta n={pendientes.length + tareas.filter((t) => t.estado !== "hecha").length} /></TabsTrigger>
          <TabsTrigger value="bitacora">Bitácora</TabsTrigger>
        </TabsList>

        <TabsContent value="resumen" className="flex flex-col gap-8 pt-4">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <Bloque titulo="Últimas actuaciones">
              <LineaTiempo actuaciones={actuaciones} cambios={cambios} nombres={nombres} limite={5} />
            </Bloque>
            <Bloque titulo="Plazos pendientes">
              <ListaPlazos plazos={pendientes.slice(0, 4)} puedeEditar={editor} />
            </Bloque>
          </div>

          <Bloque
            titulo="Memoria"
            accion={
              editor && <Link href={`/asistente?expediente=${e.id}&pregunta=${encodeURIComponent(PIDE_MEMORIA)}`} className="text-sm text-lapiz underline decoration-linea underline-offset-4 hover:text-foreground">
                Actualizar con el asistente
              </Link>
            }
          >
            {e.memoria ? (
              <p className="max-w-[70ch] text-sm whitespace-pre-line">{e.memoria}</p>
            ) : (
              <p className="text-sm text-lapiz">Sin memoria todavía.{editor && " El asistente puede proponer una; solo se guarda si la confirmas."}</p>
            )}
          </Bloque>

          <div className="grid gap-8 lg:grid-cols-[1fr_1.4fr]">
            <Bloque titulo="Datos">
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <Dato etiqueta="Materia">{e.materia || "Sin indicar"}</Dato>
                <Dato etiqueta="Jurisdicción">{JURISDICCIONES[e.jurisdiccion as keyof typeof JURISDICCIONES]}</Dato>
                <Dato etiqueta="Responsable">{responsable?.nombre ?? "Sin asignar"}</Dato>
                <Dato etiqueta="Abierto el">{fechaCorta(e.created_at)}</Dato>
              </dl>
            </Bloque>
            <Bloque titulo="Partes">
              <div className="flex flex-col gap-4">
                {partes.length === 0 ? (
                  <p className="text-sm text-lapiz">No hay partes registradas.</p>
                ) : (
                  <ul className="divide-y border-y text-sm">
                    {partes.map((p) => (
                      <li key={p.id} className="flex flex-wrap items-baseline gap-x-3 py-2">
                        <span className="font-medium">{p.nombre}</span>
                        <span className="text-lapiz">{ROLES_PARTE[p.rol as keyof typeof ROLES_PARTE]}</span>
                        {p.documento_identidad && <span className="cifras ml-auto font-mono text-xs text-lapiz">{p.documento_identidad}</span>}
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
            <p className="text-sm text-lapiz">No hay documentos en este expediente.</p>
          ) : (
            <ul className="divide-y rounded-md border bg-card text-sm">
              {documentos.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5">
                  <Link href={`/documentos/${d.id}`} className="font-medium hover:underline">{d.nombre}</Link>
                  <EtiquetaLectura estado={d.estado_lectura} />
                  <span className="cifras ml-auto text-lapiz">{fechaCorta(d.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="plazos" className="grid gap-8 pt-4 lg:grid-cols-2">
          <Bloque titulo="Plazos">
            <div className="flex flex-col gap-4">
              {editor && <FormularioPlazo expedienteId={e.id} jurisdiccion={e.jurisdiccion as Jurisdiccion} festivos={festivos} />}
              <ListaPlazos plazos={plazos} puedeEditar={editor} />
            </div>
          </Bloque>
          <Bloque titulo="Tareas">
            <div className="flex flex-col gap-4">
              <FormularioTarea expedienteId={e.id} personas={personas} usuarioId={usuario.id} />
              <ListaTareas tareas={tareas} />
            </div>
          </Bloque>
        </TabsContent>

        <TabsContent value="bitacora" className="flex flex-col gap-4 pt-4">
          <FormularioAnotacion expedienteId={e.id} />
          <div className="rounded-md border bg-card px-4">
            <LineaTiempo actuaciones={actuaciones} cambios={cambios} nombres={nombres} />
          </div>
        </TabsContent>
      </Tabs>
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
  return n > 0 ? <span className="cifras ml-1 text-xs text-lapiz">{n}</span> : null;
}

function Bloque({ titulo, accion, children }: { titulo: string; accion?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-label={titulo} className="flex min-w-0 flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-xl">{titulo}</h2>
        {accion}
      </div>
      {children}
    </section>
  );
}

function Dato({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-lapiz">{etiqueta}</dt>
      <dd>{children}</dd>
    </div>
  );
}

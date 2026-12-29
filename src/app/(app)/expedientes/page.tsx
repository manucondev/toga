import { EstadoExpediente, EtiquetaConfidencial } from "@/components/estado-expediente";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { Iniciales } from "@/components/iniciales";
import { NumeroExpediente } from "@/components/numero-expediente";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listarExpedientes, opcionesExpedientes } from "@/lib/datos/expedientes";
import { obtenerUsuarioActual } from "@/lib/datos/usuario";
import { leerFiltros } from "@/lib/expedientes/filtros";
import { ESTADOS_EXPEDIENTE, JURISDICCIONES, puedeEditar } from "@/lib/vocabulario";

export default async function ListaExpedientes({ searchParams }: PageProps<"/expedientes">) {
  const filtros = leerFiltros(await searchParams);
  const [expedientes, opciones, usuario] = await Promise.all([listarExpedientes(filtros), opcionesExpedientes(), obtenerUsuarioActual()]);
  const hayFiltros = Object.keys(filtros).length > 0;

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-[30px] leading-[1.15]">Expedientes</h1>
        {puedeEditar(usuario.rol) && (
          <Button asChild className="ml-auto">
            <Link href="/expedientes/nuevo">Nuevo expediente</Link>
          </Button>
        )}
      </div>

      {/* key: al cambiar los filtros (p. ej. "Quitar filtros") los desplegables se regeneran con sus valores. */}
      <form key={JSON.stringify(filtros)} className="flex flex-wrap items-center gap-2 text-sm" aria-label="Filtros">
        <Filtro id="estado" etiqueta="Estado" valor={filtros.estado} opciones={Object.entries(ESTADOS_EXPEDIENTE)} />
        <Filtro id="materia" etiqueta="Materia" valor={filtros.materia} opciones={opciones.materias.map((m) => [m, m])} />
        <Filtro id="jurisdiccion" etiqueta="Jurisdicción" valor={filtros.jurisdiccion} opciones={Object.entries(JURISDICCIONES)} />
        <Filtro id="responsable" etiqueta="Responsable" valor={filtros.responsable} opciones={opciones.responsables.map((r) => [r.id, r.nombre])} />
        <Button type="submit" variant="outline" className="h-9 rounded-full">
          Filtrar
        </Button>
        {hayFiltros && (
          <Link href="/expedientes" className="px-2 py-2 text-sm font-medium text-naranja hover:underline">
            Quitar filtros
          </Link>
        )}
      </form>

      {expedientes.length > 0 ? (
        <>
          <div className="max-md:hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Número y asunto</TableHead>
                  <TableHead>Cliente</TableHead>
                  <TableHead className="hidden md:table-cell">Jurisdicción</TableHead>
                  <TableHead className="hidden lg:table-cell">Responsable</TableHead>
                  {/* Sin una etiqueta de estado en cada fila: solo se marca lo que se sale de lo normal (suspendido,
                  cerrado). Abierto y en trámite se filtran arriba. */}
                  <TableHead>
                    <span className="sr-only">Estado</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {expedientes.map((e) => {
                  const cliente = e.clientes as unknown as { id: string; nombre: string } | null;
                  const responsable = e.perfiles as unknown as { nombre: string } | null;
                  return (
                    <TableRow key={e.id} data-testid="fila-expediente">
                      <TableCell className="min-w-[16rem] whitespace-normal">
                        <Link href={`/expedientes/${e.id}`} className="font-semibold hover:text-naranja">
                          <NumeroExpediente numero={e.numero} className="mr-1" /> · {e.titulo}
                        </Link>
                        {e.confidencial && <EtiquetaConfidencial className="ml-2" />}
                      </TableCell>
                      <TableCell className="whitespace-normal">
                        {cliente ? (
                          <Link href={`/clientes/${cliente.id}`} className="hover:text-naranja">
                            {cliente.nombre}
                          </Link>
                        ) : (
                          "Sin cliente"
                        )}
                      </TableCell>
                      <TableCell className="hidden whitespace-normal md:table-cell">
                        {JURISDICCIONES[e.jurisdiccion as keyof typeof JURISDICCIONES]}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        {responsable ? (
                          <span className="flex items-center gap-2">
                            <Iniciales nombre={responsable.nombre} className="size-6 text-[9.5px]" />
                            {responsable.nombre}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">Sin asignar</span>
                        )}
                      </TableCell>
                      <TableCell>{e.estado !== "abierto" && e.estado !== "en_tramite" && <EstadoExpediente estado={e.estado} />}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          {/* En el móvil, una lista (después de la tabla, que en el escritorio es lo primero que se lee): cada expediente es un enlace con su número y asunto, y debajo el cliente y, si se sale
            de lo normal, el estado. La tabla de cinco columnas no cabía y se desplazaba a lo ancho. */}
          <ul className="tarjeta flex flex-col rounded-[22px] bg-bloque px-1 md:hidden" aria-label="Expedientes">
            {expedientes.map((e) => {
              const cliente = e.clientes as unknown as { id: string; nombre: string } | null;
              const fueraDeLoNormal = e.estado !== "abierto" && e.estado !== "en_tramite";
              return (
                <li key={e.id} data-testid="fila-expediente-movil" className="border-b border-separador last:border-b-0">
                  <Link href={`/expedientes/${e.id}`} className="flex flex-col gap-1 rounded-[16px] px-3 py-3.5 active:bg-velo/[0.06]">
                    <span className="text-[15px] leading-snug font-semibold">
                      <NumeroExpediente numero={e.numero} className="mr-1" /> · {e.titulo}
                    </span>
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13.5px] text-segunda">
                      {cliente ? cliente.nombre : "Sin cliente"}
                      {e.confidencial && <EtiquetaConfidencial />}
                      {fueraDeLoNormal && <EstadoExpediente estado={e.estado} />}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <p className="text-muted-foreground">{hayFiltros ? "Ningún expediente cumple esos filtros." : "Todavía no hay expedientes."}</p>
      )}
    </section>
  );
}

/**
 * Un filtro en una píldora con su nombre dentro («Estado  Todos ⌄»), tan ancha como el valor elegido (field-sizing),
 * no como la opción más larga. Sigue siendo el desplegable nativo, accesible por su etiqueta. Con un valor elegido, la píldora pasa
 * a tinta para que se vea qué está filtrando.
 */
function Filtro({ id, etiqueta, valor, opciones }: { id: string; etiqueta: string; valor?: string; opciones: [string, string][] }) {
  const activo = Boolean(valor);
  return (
    <div
      className={
        activo
          ? "relative flex h-9 items-center gap-2 rounded-full bg-tinta pr-3 pl-3.5 text-white"
          : "relative flex h-9 items-center gap-2 rounded-full bg-bloque pr-3 pl-3.5 shadow-[inset_0_0_0_1px_var(--separador)] hover:bg-velo/[0.06]"
      }
    >
      <label htmlFor={id} className={activo ? "text-white/75" : "text-muted-foreground"}>
        {etiqueta}
      </label>
      <select
        id={id}
        name={id}
        data-slot="filtro"
        defaultValue={valor ?? ""}
        className="max-w-[14rem] cursor-pointer appearance-none truncate bg-transparent pr-5 font-medium outline-none [field-sizing:content] [&>option]:text-foreground focus-visible:underline"
      >
        <option value="">Todos</option>
        {opciones.map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute right-3 size-3.5 opacity-70" />
    </div>
  );
}

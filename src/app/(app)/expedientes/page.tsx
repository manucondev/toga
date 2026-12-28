import Link from "next/link";
import { Iniciales } from "@/components/iniciales";
import { NumeroExpediente } from "@/components/numero-expediente";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listarExpedientes, opcionesExpedientes } from "@/lib/datos/expedientes";
import { obtenerUsuarioActual } from "@/lib/datos/usuario";
import { leerFiltros } from "@/lib/expedientes/filtros";
import { ESTADOS_EXPEDIENTE, JURISDICCIONES, puedeEditar } from "@/lib/vocabulario";

const claseSelect = "h-9 rounded-lg border border-input bg-background px-2 text-sm";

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
      <form key={JSON.stringify(filtros)} className="flex flex-wrap items-end gap-3 text-sm" aria-label="Filtros">
        <Filtro id="estado" etiqueta="Estado" valor={filtros.estado} opciones={Object.entries(ESTADOS_EXPEDIENTE)} />
        <Filtro id="materia" etiqueta="Materia" valor={filtros.materia} opciones={opciones.materias.map((m) => [m, m])} />
        <Filtro id="jurisdiccion" etiqueta="Jurisdicción" valor={filtros.jurisdiccion} opciones={Object.entries(JURISDICCIONES)} />
        <Filtro id="responsable" etiqueta="Responsable" valor={filtros.responsable} opciones={opciones.responsables.map((r) => [r.id, r.nombre])} />
        <Button type="submit" variant="outline">Filtrar</Button>
        {hayFiltros && (
          <Link href="/expedientes" className="py-2 text-sm font-medium text-naranja hover:underline">Quitar filtros</Link>
        )}
      </form>

      {expedientes.length > 0 ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Número y asunto</TableHead>
              <TableHead>Cliente</TableHead>
              <TableHead className="hidden md:table-cell">Jurisdicción</TableHead>
              <TableHead className="hidden lg:table-cell">Responsable</TableHead>
              <TableHead>Estado</TableHead>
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
                    {e.confidencial && <Badge variant="outline" className="ml-2">Confidencial</Badge>}
                  </TableCell>
                  <TableCell className="whitespace-normal">{cliente ? <Link href={`/clientes/${cliente.id}`} className="hover:text-naranja">{cliente.nombre}</Link> : "Sin cliente"}</TableCell>
                  <TableCell className="hidden whitespace-normal md:table-cell">{JURISDICCIONES[e.jurisdiccion as keyof typeof JURISDICCIONES]}</TableCell>
                  <TableCell className="hidden lg:table-cell">
                    {responsable ? (
                      <span className="flex items-center gap-2"><Iniciales nombre={responsable.nombre} className="size-6 text-[9.5px]" />{responsable.nombre}</span>
                    ) : (
                      <span className="text-muted-foreground">Sin asignar</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">{ESTADOS_EXPEDIENTE[e.estado as keyof typeof ESTADOS_EXPEDIENTE]}</Badge>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      ) : (
        <p className="text-muted-foreground">{hayFiltros ? "Ningún expediente cumple esos filtros." : "Todavía no hay expedientes."}</p>
      )}
    </section>
  );
}

function Filtro({ id, etiqueta, valor, opciones }: { id: string; etiqueta: string; valor?: string; opciones: [string, string][] }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-xs text-muted-foreground">{etiqueta}</label>
      <select id={id} name={id} defaultValue={valor ?? ""} className={claseSelect}>
        <option value="">Todos</option>
        {opciones.map(([v, t]) => (
          <option key={v} value={v}>{t}</option>
        ))}
      </select>
    </div>
  );
}

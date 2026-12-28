import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { obtenerUsuarioActual } from "@/lib/datos/usuario";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { TIPOS_CLIENTE, puedeEditar } from "@/lib/vocabulario";

export default async function ListaClientes({ searchParams }: PageProps<"/clientes">) {
  const { q } = await searchParams;
  // Solo letras, números y espacios: así el texto nunca altera el filtro de PostgREST.
  const texto = typeof q === "string" ? q.replace(/[^\p{L}\p{N} ]/gu, " ").trim().slice(0, 80) : "";
  const usuario = await obtenerUsuarioActual();
  const supabase = await crearClienteServidor();
  let consulta = supabase
    .from("clientes")
    .select("id, tipo, nombre, documento_identidad, telefono, email")
    .is("deleted_at", null)
    .order("nombre");
  if (texto) {
    const documento = texto.toUpperCase().replace(/[^A-Z0-9]/g, "");
    consulta = consulta.or(`nombre.ilike.%${texto}%${documento ? `,documento_identidad.ilike.%${documento}%` : ""}`);
  }
  const { data: clientes } = await consulta;

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-[30px] leading-[1.15]">Clientes</h1>
        {puedeEditar(usuario.rol) && (
          <Button asChild className="ml-auto">
            <Link href="/clientes/nuevo">Nuevo cliente</Link>
          </Button>
        )}
      </div>
      <form className="flex max-w-md gap-2" role="search">
        <Input name="q" defaultValue={texto} placeholder="Buscar por nombre o DNI" aria-label="Buscar clientes" />
        <Button type="submit" variant="outline">Buscar</Button>
      </form>
      {clientes && clientes.length > 0 ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nombre</TableHead>
              <TableHead>DNI/NIE/CIF</TableHead>
              <TableHead className="hidden sm:table-cell">Tipo</TableHead>
              <TableHead className="hidden md:table-cell">Teléfono</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {clientes.map((c) => (
              <TableRow key={c.id}>
                <TableCell>
                  <Link href={`/clientes/${c.id}`} className="font-semibold hover:text-naranja">{c.nombre}</Link>
                </TableCell>
                <TableCell>{c.documento_identidad ?? "—"}</TableCell>
                <TableCell className="hidden sm:table-cell">{TIPOS_CLIENTE[c.tipo as keyof typeof TIPOS_CLIENTE]}</TableCell>
                <TableCell className="hidden md:table-cell">{c.telefono ?? "—"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <p className="text-muted-foreground">{texto ? `No hay clientes que coincidan con «${texto}».` : "Todavía no hay clientes."}</p>
      )}
    </section>
  );
}

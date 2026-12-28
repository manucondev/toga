import { opcionesExpedientes } from "@/lib/datos/expedientes";
import { obtenerUsuarioActual } from "@/lib/datos/usuario";
import { FormularioExpediente } from "../formulario-expediente";

export default async function NuevoExpediente({ searchParams }: PageProps<"/expedientes/nuevo">) {
  const { cliente } = await searchParams;
  const [opciones, usuario] = await Promise.all([opcionesExpedientes(), obtenerUsuarioActual()]);
  const clienteId = typeof cliente === "string" && opciones.clientes.some((c) => c.id === cliente) ? cliente : "";
  const responsable = opciones.responsables.some((r) => r.id === usuario.id) ? usuario.id : null;
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-[30px] leading-[1.15]">Nuevo expediente</h1>
      <p className="text-sm text-muted-foreground">El número se asigna automáticamente al guardarlo.</p>
      <FormularioExpediente
        opciones={opciones}
        inicial={{ cliente_id: clienteId, titulo: "", materia: "", jurisdiccion: "", estado: "abierto", organo_judicial: null, numero_autos: null, responsable_id: responsable, confidencial: false }}
      />
    </section>
  );
}

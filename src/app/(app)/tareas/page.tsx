import { FormularioTarea, ListaTareas } from "@/components/tareas/tareas";
import { Card, CardContent } from "@/components/ui/card";
import { misTareas, personasDelDespacho } from "@/lib/datos/agenda";
import { obtenerUsuarioActual } from "@/lib/datos/usuario";

/** «Mis tareas» (CA-3.8): las pendientes y en curso asignadas a quien ha iniciado sesión. */
export default async function MisTareas() {
  const usuario = await obtenerUsuarioActual();
  const [tareas, personas] = await Promise.all([misTareas(usuario.id), personasDelDespacho()]);
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-[30px] leading-[1.15]">Mis tareas</h1>
      <FormularioTarea personas={personas} usuarioId={usuario.id} />
      <Card>
        <CardContent className="pt-6">
          <ListaTareas tareas={tareas} conExpediente />
        </CardContent>
      </Card>
    </section>
  );
}

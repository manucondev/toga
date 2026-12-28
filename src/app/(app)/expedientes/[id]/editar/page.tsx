import { obtenerFichaExpediente, opcionesExpedientes } from "@/lib/datos/expedientes";
import { FormularioExpediente } from "../../formulario-expediente";

export default async function EditarExpediente({ params }: PageProps<"/expedientes/[id]/editar">) {
  const { id } = await params;
  const [{ expediente }, opciones] = await Promise.all([obtenerFichaExpediente(id), opcionesExpedientes()]);
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-3xl leading-tight">Editar expediente {expediente.numero}</h1>
      <FormularioExpediente opciones={opciones} inicial={expediente} />
    </section>
  );
}

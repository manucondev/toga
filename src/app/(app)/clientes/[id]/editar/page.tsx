import { obtenerFichaCliente } from "@/lib/datos/clientes";
import { FormularioCliente, type ValoresCliente } from "../../formulario-cliente";

export default async function EditarCliente({ params }: PageProps<"/clientes/[id]/editar">) {
  const { id } = await params;
  const { cliente } = await obtenerFichaCliente(id);
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-[30px] leading-[1.15]">Editar cliente</h1>
      <FormularioCliente inicial={cliente as ValoresCliente} />
    </section>
  );
}

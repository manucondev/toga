import { FormularioCliente } from "../formulario-cliente";

export default function NuevoCliente() {
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-[30px] leading-[1.15]">Nuevo cliente</h1>
      <FormularioCliente />
    </section>
  );
}

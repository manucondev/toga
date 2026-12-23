import { obtenerUsuarioActual } from "@/lib/datos/usuario";

export default async function Panel() {
  const usuario = await obtenerUsuarioActual();
  return (
    <section className="flex flex-col gap-2">
      <h1 className="text-2xl font-semibold">Panel</h1>
      <p className="text-muted-foreground">
        {usuario.despacho}. Desde aquí llegas a tus clientes y expedientes.
      </p>
    </section>
  );
}

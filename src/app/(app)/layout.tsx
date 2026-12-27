import Link from "next/link";
import { PaletaBusqueda } from "@/components/busqueda/paleta";
import { Button } from "@/components/ui/button";
import { obtenerUsuarioActual } from "@/lib/datos/usuario";
import { cerrarSesion } from "../(auth)/login/acciones";

const ROLES = { socio: "Socio", abogado: "Abogado", becario: "Becario" } as const;

export default async function LayoutApp({ children }: LayoutProps<"/">) {
  const usuario = await obtenerUsuarioActual();
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 py-3">
          <Link href="/" className="text-lg font-semibold">Toga</Link>
          <nav className="flex flex-wrap gap-x-3 gap-y-1 text-sm [&>a]:whitespace-nowrap">
            <Link href="/" className="hover:underline">Panel</Link>
            <Link href="/clientes" className="hover:underline">Clientes</Link>
            <Link href="/expedientes" className="hover:underline">Expedientes</Link>
            <Link href="/agenda" className="hover:underline">Agenda</Link>
            <Link href="/tareas" className="hover:underline">Mis tareas</Link>
            <Link href="/asistente" className="hover:underline">Asistente</Link>
            {usuario.rol !== "becario" && <Link href="/importar" className="hover:underline">Importar</Link>}
            <Link href="/conecta-tu-ia" className="hover:underline">Conecta tu IA</Link>
            {usuario.rol === "socio" && <Link href="/actividad-ia" className="hover:underline">Actividad de la IA</Link>}
          </nav>
          <PaletaBusqueda />
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span data-testid="usuario-actual">
              {usuario.nombre} · {ROLES[usuario.rol]}
            </span>
            <form action={cerrarSesion}>
              <Button type="submit" variant="outline" size="sm">Salir</Button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
    </div>
  );
}

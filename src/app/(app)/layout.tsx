import { LogOut } from "lucide-react";
import { cookies } from "next/headers";
import Link from "next/link";
import { BarraLateral, CajonMovil } from "@/components/navegacion/barra-lateral";
import { PaletaBusqueda } from "@/components/busqueda/paleta";
import { obtenerUsuarioActual } from "@/lib/datos/usuario";
import { cerrarSesion } from "../(auth)/login/acciones";

const ROLES = { socio: "Socio", abogado: "Abogado", becario: "Becario" } as const;

export default async function LayoutApp({ children }: LayoutProps<"/">) {
  const [usuario, almacen] = await Promise.all([obtenerUsuarioActual(), cookies()]);
  const plegada = almacen.get("toga-lateral")?.value === "plegada";

  // Usuario, rol y salida, al pie del menú. Con el menú plegado queda solo la inicial y el botón de salir.
  const pie = (
    <div className="flex items-center gap-2.5 px-1 group-data-[plegada]/lateral:flex-col group-data-[plegada]/lateral:px-0">
      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-primary font-heading text-sm text-primary-foreground">
        {usuario.nombre.charAt(0)}
      </span>
      <span data-testid="usuario-actual" className="min-w-0 flex-1 leading-tight group-data-[plegada]/lateral:sr-only">
        <span className="block truncate text-sm font-medium">{usuario.nombre}</span>
        <span className="block text-xs text-lapiz">{ROLES[usuario.rol]}</span>
      </span>
      <form action={cerrarSesion}>
        <button type="submit" className="flex h-8 items-center gap-1.5 rounded-md px-2 text-xs text-lapiz hover:bg-sidebar-accent hover:text-foreground">
          <LogOut className="size-3.5" aria-hidden />
          <span className="group-data-[plegada]/lateral:sr-only">Salir</span>
        </button>
      </form>
    </div>
  );

  return (
    <div className="flex min-h-full flex-1">
      <BarraLateral usuario={usuario} plegadaInicial={plegada} pie={pie} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur-sm md:px-8">
          <CajonMovil usuario={usuario} pie={pie} />
          <Link href="/" className="font-heading text-lg font-bold md:hidden">Toga</Link>
          <PaletaBusqueda />
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}

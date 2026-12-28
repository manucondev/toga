import { LogOut } from "lucide-react";
import { cookies } from "next/headers";
import Link from "next/link";
import { BarraLateral, CajonMovil } from "@/components/navegacion/barra-lateral";
import { PaletaBusqueda } from "@/components/busqueda/paleta";
import { ultimosExpedientes } from "@/lib/datos/agenda";
import { obtenerUsuarioActual } from "@/lib/datos/usuario";
import { cerrarSesion } from "../(auth)/login/acciones";

const ROLES = { socio: "Socio", abogado: "Abogado", becario: "Becario" } as const;

function iniciales(nombre: string) {
  return nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p.charAt(0)).join("").toUpperCase();
}

export default async function LayoutApp({ children }: LayoutProps<"/">) {
  const [usuario, almacen, recientes] = await Promise.all([obtenerUsuarioActual(), cookies(), ultimosExpedientes()]);
  const plegada = almacen.get("toga-lateral")?.value === "plegada";

  // Usuario, rol y salida, al pie del menú. Con el menú plegado quedan solo las iniciales y el botón de salir.
  const pie = (
    <div className="flex items-center gap-2.5 px-1 group-data-[plegada]/lateral:flex-col group-data-[plegada]/lateral:px-0">
      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-pizarra text-[11.5px] font-semibold text-white">
        {iniciales(usuario.nombre)}
      </span>
      <span data-testid="usuario-actual" className="min-w-0 flex-1 leading-tight group-data-[plegada]/lateral:sr-only">
        <span className="block truncate text-[13px] font-semibold">{usuario.nombre}</span>
        <span className="block text-xs text-muted-foreground">{ROLES[usuario.rol]}</span>
      </span>
      <form action={cerrarSesion}>
        <button type="submit" className="flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs text-muted-foreground hover:bg-bloque-hondo hover:text-foreground">
          <LogOut className="size-3.5" aria-hidden />
          <span className="group-data-[plegada]/lateral:sr-only">Salir</span>
        </button>
      </form>
    </div>
  );

  return (
    // El panel blanco flota sobre el marco cálido; en móvil ocupa toda la pantalla.
    <div className="flex min-h-full flex-1 bg-marco">
      <BarraLateral usuario={usuario} plegadaInicial={plegada} pie={pie} recientes={recientes} />
      <div className="flex min-w-0 flex-1 flex-col bg-background md:my-3 md:mr-3 md:rounded-[22px] md:shadow-[0_1px_3px_rgba(60,45,30,0.05)]">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 bg-background/90 px-4 backdrop-blur-md md:h-16 md:rounded-t-[22px] md:px-8">
          <CajonMovil usuario={usuario} pie={pie} />
          <Link href="/" className="text-lg font-semibold tracking-[-0.02em] md:hidden">Toga</Link>
          <PaletaBusqueda />
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-2 pb-8 md:px-8 md:pb-10">{children}</main>
      </div>
    </div>
  );
}

import { LogOut } from "lucide-react";
import { cookies } from "next/headers";
import Link from "next/link";
import { Avisos } from "@/components/avisos";
import { CambiarTema } from "@/components/cambiar-tema";
import { MarcaAtras } from "@/components/marca-atras";
import { BarraLateral, CajonMovil } from "@/components/navegacion/barra-lateral";
import { Cabecera } from "@/components/navegacion/cabecera";
import { ultimosExpedientes } from "@/lib/datos/agenda";
import { obtenerUsuarioActual } from "@/lib/datos/usuario";
import { cerrarSesion } from "../(auth)/login/acciones";

const ROLES = { socio: "Socio", abogado: "Abogado", becario: "Becario" } as const;

function iniciales(nombre: string) {
  return nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p.charAt(0)).join("").toUpperCase();
}

export default async function LayoutApp({ children }: LayoutProps<"/">) {
  const [usuario, almacen, recientes] = await Promise.all([obtenerUsuarioActual(), cookies(), ultimosExpedientes()]);
  // El menú se esconde solo salvo que la persona lo haya fijado abierto.
  const plegada = almacen.get("toga-lateral")?.value !== "abierta";
  // Modo oscuro salvo que el usuario haya elegido el claro (botón al pie del menú).
  const oscuro = almacen.get("toga-tema")?.value !== "claro";

  // Usuario, rol, tema y salida, al pie del menú. Con el menú plegado queda solo el avatar; al desplegarlo, lo demás.
  const pie = (
    <div className="flex items-center gap-2.5">
      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-acento text-[11.5px] font-semibold text-white">
        {iniciales(usuario.nombre)}
      </span>
      <span data-testid="usuario-actual" className="min-w-0 flex-1 leading-tight whitespace-nowrap group-data-[plegada]/lateral:sr-only">
        <span className="block truncate text-[13px] font-semibold">{usuario.nombre}</span>
        <span className="block text-xs text-muted-foreground">{ROLES[usuario.rol]}</span>
      </span>
      <div className="group-data-[plegada]/lateral:hidden">
        <CambiarTema inicial={oscuro ? "oscuro" : "claro"} />
      </div>
      <form action={cerrarSesion} className="group-data-[plegada]/lateral:hidden">
        <button type="submit" className="flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs text-muted-foreground hover:bg-velo/[0.08] hover:text-foreground">
          <LogOut className="size-3.5" aria-hidden />
          <span className="group-data-[plegada]/lateral:sr-only">Salir</span>
        </button>
      </form>
    </div>
  );

  return (
    // Propuesta «cristal»: el menú y el panel de contenido son vidrio esmerilado sobre un fondo liso (globals.css).
    // En móvil el panel ocupa toda la pantalla, sin desenfoque.
    <div className={`cristal flex min-h-full flex-1${oscuro ? " oscuro" : ""}`}>
      <BarraLateral usuario={usuario} plegadaInicial={plegada} pie={pie} recientes={recientes} />
      <div className="relative flex min-w-0 flex-1 flex-col md:my-4 md:mr-4">
        <Cabecera>
          <CajonMovil usuario={usuario} pie={pie} />
          <Link href="/" className="text-lg font-semibold tracking-[-0.02em] md:hidden">Toga</Link>
        </Cabecera>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-2 pb-8 md:mx-0 md:max-w-[1320px] md:px-4 md:pb-10">{children}</main>
        <Avisos />
        <MarcaAtras />
      </div>
    </div>
  );
}

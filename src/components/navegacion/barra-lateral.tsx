"use client";

import {
  BookOpenText, CalendarDays, CircleCheck, FolderOpen, Import, Menu, MessageSquareText,
  Pin, PinOff, PlugZap, ScrollText, Users, X, type LucideIcon,
} from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { LogoToga } from "@/components/logo-toga";
import { cn } from "@/lib/utils";
import type { UsuarioActual } from "@/lib/datos/usuario";

type Rol = UsuarioActual["rol"];
type Entrada = { href: string; texto: string; icono: LucideIcon; roles?: Rol[] };
type Grupo = { titulo: string; entradas: Entrada[]; abajo?: boolean };
export type Reciente = { id: string; numero: string; titulo: string };

/**
 * Menú principal. Trabajo arriba, IA, y lo del despacho más abajo; cada entrada se muestra solo a los roles que
 * pueden usarla (la RLS y las páginas lo imponen igualmente).
 */
export const GRUPOS: Grupo[] = [
  {
    titulo: "Trabajo",
    entradas: [
      { href: "/", texto: "Hoy", icono: BookOpenText },
      { href: "/expedientes", texto: "Expedientes", icono: FolderOpen },
      { href: "/clientes", texto: "Clientes", icono: Users },
      { href: "/agenda", texto: "Agenda", icono: CalendarDays },
      { href: "/tareas", texto: "Mis tareas", icono: CircleCheck },
    ],
  },
  { titulo: "IA", entradas: [{ href: "/asistente", texto: "Asistente", icono: MessageSquareText }] },
  {
    titulo: "Despacho",
    abajo: true,
    entradas: [
      { href: "/importar", texto: "Importar", icono: Import, roles: ["socio", "abogado"] },
      { href: "/conecta-tu-ia", texto: "Conecta tu IA", icono: PlugZap },
      { href: "/actividad-ia", texto: "Actividad de la IA", icono: ScrollText, roles: ["socio"] },
    ],
  },
];

export function gruposPara(rol: Rol) {
  return GRUPOS.map((g) => ({ ...g, entradas: g.entradas.filter((e) => !e.roles || e.roles.includes(rol)) })).filter(
    (g) => g.entradas.length > 0,
  );
}

function activa(ruta: string, href: string) {
  return href === "/" ? ruta === "/" : ruta === href || ruta.startsWith(`${href}/`);
}

const COOKIE = "toga-lateral";

/** El sello de Toga, en el color del texto (cajón del móvil). */
function Sello() {
  return (
    <Link href="/" aria-label="Toga, ir a Hoy" className="grid size-9 shrink-0 place-items-center rounded-[11px] text-tinta">
      <LogoToga className="size-[26px]" />
    </Link>
  );
}

/**
 * Menú lateral de escritorio: plegado, un carril de iconos apoyado en el fondo, sin caja; la sección en la que estás,
 * un círculo naranja. Desplegado, un panel de vidrio con la marca, las secciones (grupos separados por una línea),
 * la activa en una píldora de cristal naranja, los expedientes recientes y la persona al pie. Se esconde solo: queda un carril de iconos y, al pasar el ratón (o llegar con el teclado), se
 * despliega por encima de la página, sin moverla. Espera 120 ms antes de abrirse para que cruzarlo de camino a otra
 * cosa no lo despliegue. El botón del borde lo fija abierto (el estado va en una cookie).
 */
export function BarraLateral({
  usuario, plegadaInicial, pie, recientes,
}: { usuario: UsuarioActual; plegadaInicial: boolean; pie: React.ReactNode; recientes: Reciente[] }) {
  const [fijada, setFijada] = useState(!plegadaInicial);
  const [asomada, setAsomada] = useState(false);
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
  const ruta = usePathname();
  const plegada = !fijada && !asomada;
  function alternar() {
    const nueva = !fijada;
    setFijada(nueva);
    setAsomada(false);
    document.cookie = `${COOKIE}=${nueva ? "abierta" : "plegada"}; path=/; max-age=31536000; samesite=lax`;
  }
  function asomar() {
    clearTimeout(espera.current);
    espera.current = setTimeout(() => setAsomada(true), 120);
  }
  function esconder() {
    clearTimeout(espera.current);
    setAsomada(false);
  }
  // Desplegada, cada entrada es una píldora; plegada, un círculo de 40 px. Todo el carril se centra en el mismo eje
  // (x = 48 px): 16 de margen, 8 de relleno, y el logo, los círculos y el avatar centrados en los 48 de dentro.
  const entrada =
    "flex h-10 w-full items-center gap-3 rounded-full px-[11.5px] text-[13.5px] font-medium text-tinta/80 transition-[background-color,color,width,margin] duration-200 hover:bg-velo/[0.07] hover:text-tinta focus-visible:outline-2 focus-visible:outline-ring group-data-[plegada]/lateral:ml-1 group-data-[plegada]/lateral:w-10";
  const actual = "entrada-actual";
  return (
    // El hueco que ocupa en la página: el carril (84 px) o, fijado, el menú entero. El menú se despliega por encima.
    <div className={cn("sticky top-0 z-40 hidden h-dvh shrink-0 self-start transition-[width] duration-200 md:block", fijada ? "w-[264px]" : "w-[96px]")}>
    <aside
      data-plegada={plegada || undefined}
      data-asomada={(asomada && !fijada) || undefined}
      onMouseEnter={asomar}
      onMouseLeave={esconder}
      // Al elegir una sección el menú se recoge: lo siguiente que se mira es la página, no el menú.
      // Con el teclado (detail 0) no: recogerlo desmontaría «Recientes» con el foco dentro y el foco caería al body.
      onClick={(e) => { if (e.detail > 0 && (e.target as HTMLElement).closest("a")) esconder(); }}
      onFocus={() => setAsomada(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) esconder(); }}
      className="menu-lateral group/lateral vidrio vidrio-menu absolute top-4 bottom-4 left-4 flex w-[232px] flex-col rounded-[26px] px-2 pt-3 pb-2 transition-[width,box-shadow] duration-200 ease-out data-[asomada]:shadow-[0_24px_60px_-20px_rgb(0_0_0/0.45)] data-[plegada]:w-16 motion-reduce:transition-none"
    >
      <div className="flex items-center gap-2.5 pb-5">
        <Link href="/" aria-label="Toga, ir a Hoy" className="ml-1.5 grid size-9 shrink-0 place-items-center rounded-[11px] text-tinta">
          <LogoToga className="size-[26px]" />
        </Link>
        <span className="min-w-0 leading-tight whitespace-nowrap transition-opacity duration-150 group-data-[plegada]/lateral:opacity-0">
          <span className="block text-[14.5px] font-semibold tracking-[-0.01em]">Toga</span>
          <span className="block truncate text-[12px] text-muted-foreground">{usuario.despacho}</span>
        </span>
      </div>
      <button
        type="button"
        onClick={alternar}
        aria-label={fijada ? "Dejar que el menú se esconda" : "Fijar el menú abierto"}
        aria-pressed={fijada}
        title={fijada ? "Dejar que el menú se esconda" : "Fijar el menú abierto"}
        className="absolute top-6 -right-3 z-10 grid size-6 place-items-center rounded-full bg-popover text-tinta shadow-[0_1px_3px_rgb(0_0_0/0.25)] ring-1 ring-separador transition-[transform,opacity] duration-200 hover:scale-110 focus-visible:outline-2 focus-visible:outline-ring group-data-[plegada]/lateral:pointer-events-none group-data-[plegada]/lateral:opacity-0"
      >
        {fijada ? <PinOff className="size-3" aria-hidden /> : <Pin className="size-3" aria-hidden />}
      </button>

      <div className="-mr-2 flex min-h-0 flex-1 flex-col overflow-y-auto pr-2 [scrollbar-width:none]">
        {/* Sin títulos de grupo a la vista (solo para lectores de pantalla): una línea fina separa los grupos. */}
        <nav aria-label="Principal" className="flex flex-col">
          {gruposPara(usuario.rol).map((g, i) => (
            <div key={g.titulo} className="flex flex-col gap-0.5">
              {i > 0 && <div aria-hidden className="mx-3 my-2.5 h-px bg-separador" />}
              <h3 className="sr-only">{g.titulo}</h3>
              {g.entradas.map((e) => {
                const esta = activa(ruta, e.href);
                return (
                  <Link key={e.href} href={e.href} aria-current={esta ? "page" : undefined} title={plegada ? e.texto : undefined} className={cn(entrada, esta && actual)}>
                    <e.icono aria-hidden className="size-[17px] shrink-0" strokeWidth={1.8} />
                    <span className="truncate whitespace-nowrap group-data-[plegada]/lateral:sr-only">{e.texto}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        {!plegada && recientes.length > 0 && (
          <nav aria-label="Expedientes recientes" className="flex flex-col gap-0.5">
            <div aria-hidden className="mx-3 my-2.5 h-px bg-separador" />
            <h3 className="px-3 pb-1 text-[12px] font-medium whitespace-nowrap text-muted-foreground">Recientes</h3>
            {recientes.slice(0, 5).map((r) => {
              const esta = ruta === `/expedientes/${r.id}`;
              return (
                <Link
                  key={r.id}
                  href={`/expedientes/${r.id}`}
                  aria-current={esta ? "page" : undefined}
                  title={`${r.numero} ${r.titulo}`}
                  className={cn("flex h-8 items-center gap-2.5 rounded-full px-3 text-[13px] whitespace-nowrap text-tinta/75 transition-colors duration-200 hover:bg-velo/[0.07] hover:text-tinta", esta && actual)}
                >
                  <span className="truncate">{r.titulo}</span>
                </Link>
              );
            })}
          </nav>
        )}
      </div>
      <div className="mt-2 p-2">{pie}</div>
    </aside>
    </div>
  );
}

/** En móvil, el menú completo con nombres en un cajón que entra por la izquierda. */
export function CajonMovil({ usuario, pie }: { usuario: UsuarioActual; pie: React.ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  const ruta = usePathname();
  return (
    <DialogPrimitive.Root open={abierto} onOpenChange={setAbierto}>
      <DialogPrimitive.Trigger asChild>
        <button type="button" aria-label="Abrir el menú" className="grid size-9 place-items-center rounded-full hover:bg-bloque md:hidden">
          <Menu className="size-5" aria-hidden />
        </button>
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/55 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 motion-reduce:animate-none" />
        <DialogPrimitive.Content className="fixed inset-y-0 left-0 z-50 flex w-[272px] max-w-[85vw] flex-col gap-5 overflow-y-auto rounded-r-[26px] bg-popover px-3 py-4 duration-200 data-[state=open]:animate-in data-[state=open]:slide-in-from-left data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left motion-reduce:animate-none">
          <DialogPrimitive.Title className="sr-only">Menú</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">Secciones de Toga</DialogPrimitive.Description>
          <div className="flex items-center gap-3 px-1">
            <Sello />
            <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{usuario.despacho}</span>
            <DialogPrimitive.Close aria-label="Cerrar el menú" className="grid size-8 place-items-center rounded-full hover:bg-bloque-hondo">
              <X className="size-4" aria-hidden />
            </DialogPrimitive.Close>
          </div>
          <nav aria-label="Principal" className="flex flex-1 flex-col gap-4">
            {gruposPara(usuario.rol).map((g) => (
              <div key={g.titulo} className="flex flex-col gap-0.5">
                <h3 className="px-3 pb-1 text-[12px] font-medium text-muted-foreground">{g.titulo}</h3>
                {g.entradas.map((e) => {
                  const actual = activa(ruta, e.href);
                  return (
                    <Link
                      key={e.href}
                      href={e.href}
                      onClick={() => setAbierto(false)}
                      aria-current={actual ? "page" : undefined}
                      className={cn("flex h-10 items-center gap-3 rounded-xl px-3 text-[15px] font-medium text-tinta/80 hover:bg-velo/[0.07]", actual && "entrada-actual")}
                    >
                      <e.icono aria-hidden className="size-[18px] shrink-0" strokeWidth={1.6} />
                      {e.texto}
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>
          <div>{pie}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

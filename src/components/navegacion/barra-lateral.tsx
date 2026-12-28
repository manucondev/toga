"use client";

import {
  BookOpenText, CalendarDays, CircleCheck, FolderOpen, Import, Menu, MessageSquareText, PanelLeftClose,
  PanelLeftOpen, PlugZap, ScrollText, Users, X, type LucideIcon,
} from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { UsuarioActual } from "@/lib/datos/usuario";

type Rol = UsuarioActual["rol"];
type Entrada = { href: string; texto: string; icono: LucideIcon; roles?: Rol[] };
type Grupo = { titulo: string; entradas: Entrada[]; abajo?: boolean };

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

function Navegacion({ rol, plegada, alNavegar }: { rol: Rol; plegada: boolean; alNavegar?: () => void }) {
  const ruta = usePathname();
  return (
    <nav aria-label="Principal" className="flex flex-1 flex-col gap-5">
      {gruposPara(rol).map((g) => (
        <div key={g.titulo} className={cn("flex flex-col gap-0.5", g.abajo && "mt-3")}>
          <h2 className={cn("px-2.5 pb-1 font-sans text-[11px] font-medium tracking-normal text-lapiz", plegada && "sr-only")}>{g.titulo}</h2>
          {g.entradas.map((e) => {
            const actual = activa(ruta, e.href);
            const enlace = (
              <Link
                href={e.href}
                onClick={alNavegar}
                aria-current={actual ? "page" : undefined}
                className={cn(
                  "group/enlace flex h-8 items-center gap-2.5 rounded-md px-2.5 text-sm transition-colors duration-150 hover:bg-sidebar-accent focus-visible:outline-2 focus-visible:outline-ring",
                  actual && "bg-hoja font-medium shadow-[inset_2px_0_0_var(--burdeos)] hover:bg-hoja",
                  plegada && "justify-center px-0",
                )}
              >
                <e.icono aria-hidden className={cn("size-4 shrink-0 text-lapiz", actual && "text-burdeos")} strokeWidth={1.75} />
                <span className={cn(plegada ? "sr-only" : "t-pestana")}>{e.texto}</span>
              </Link>
            );
            return plegada ? (
              <Tooltip key={e.href}>
                <TooltipTrigger asChild>{enlace}</TooltipTrigger>
                <TooltipContent side="right">{e.texto}</TooltipContent>
              </Tooltip>
            ) : (
              <div key={e.href}>{enlace}</div>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

function Marca({ despacho, plegada }: { despacho: string; plegada: boolean }) {
  return (
    <Link href="/" className={cn("flex flex-col px-2.5 pt-1", plegada && "items-center px-0")}>
      <span className="font-heading text-[22px] leading-none font-bold">{plegada ? "T" : "Toga"}</span>
      {!plegada && <span className="mt-1.5 text-xs text-lapiz">{despacho}</span>}
    </Link>
  );
}

/** Barra lateral en escritorio, plegable a iconos (con tooltip); su estado se guarda en una cookie. */
export function BarraLateral({ usuario, plegadaInicial, pie }: { usuario: UsuarioActual; plegadaInicial: boolean; pie: React.ReactNode }) {
  const [plegada, setPlegada] = useState(plegadaInicial);
  function alternar() {
    const nueva = !plegada;
    setPlegada(nueva);
    document.cookie = `${COOKIE}=${nueva ? "plegada" : "abierta"}; path=/; max-age=31536000; samesite=lax`;
  }
  return (
    <TooltipProvider delayDuration={200}>
      <aside
        data-plegada={plegada || undefined}
        className={cn(
          "group/lateral sticky top-0 hidden h-dvh shrink-0 flex-col gap-6 overflow-y-auto border-r bg-sidebar px-3 py-4 md:flex",
          plegada ? "w-[60px] px-2" : "w-[232px]",
        )}
      >
        <Marca despacho={usuario.despacho} plegada={plegada} />
        {/* El ancho cambia sin animar (animarlo recalcula el layout en cada fotograma); las etiquetas entran con
            opacidad al desplegar, porque la `key` vuelve a montar el menú. */}
        <Navegacion key={String(plegada)} rol={usuario.rol} plegada={plegada} />
        <div className="flex flex-col gap-2 border-t pt-3">
          {pie}
          <button
            type="button"
            onClick={alternar}
            aria-label={plegada ? "Desplegar el menú" : "Plegar el menú"}
            aria-expanded={!plegada}
            className={cn("flex h-8 items-center gap-2.5 rounded-md px-2.5 text-xs text-lapiz hover:bg-sidebar-accent", plegada && "justify-center px-0")}
          >
            {plegada ? <PanelLeftOpen className="size-4" aria-hidden /> : <PanelLeftClose className="size-4" aria-hidden />}
            {!plegada && "Plegar el menú"}
          </button>
        </div>
      </aside>
    </TooltipProvider>
  );
}

/** En móvil, el mismo menú en un cajón que entra por la izquierda. */
export function CajonMovil({ usuario, pie }: { usuario: UsuarioActual; pie: React.ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <DialogPrimitive.Root open={abierto} onOpenChange={setAbierto}>
      <DialogPrimitive.Trigger asChild>
        <button type="button" aria-label="Abrir el menú" className="grid size-9 place-items-center rounded-md hover:bg-muted md:hidden">
          <Menu className="size-5" aria-hidden />
        </button>
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-tinta/30 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 motion-reduce:animate-none" />
        <DialogPrimitive.Content className="fixed inset-y-0 left-0 z-50 flex w-[272px] max-w-[85vw] flex-col gap-6 overflow-y-auto border-r bg-sidebar px-3 py-4 duration-200 data-[state=open]:animate-in data-[state=open]:slide-in-from-left data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left motion-reduce:animate-none">
          <DialogPrimitive.Title className="sr-only">Menú</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">Secciones de Toga</DialogPrimitive.Description>
          <div className="flex items-start justify-between">
            <Marca despacho={usuario.despacho} plegada={false} />
            <DialogPrimitive.Close aria-label="Cerrar el menú" className="grid size-8 place-items-center rounded-md hover:bg-sidebar-accent">
              <X className="size-4" aria-hidden />
            </DialogPrimitive.Close>
          </div>
          <Navegacion rol={usuario.rol} plegada={false} alNavegar={() => setAbierto(false)} />
          <div className="border-t pt-3">{pie}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

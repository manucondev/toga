"use client";

import {
  BookOpenText, CalendarDays, CircleCheck, FolderOpen, Import, Menu, MessageSquareText, PanelLeftClose,
  PanelLeftOpen, PlugZap, ScrollText, Users, X, type LucideIcon,
} from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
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

/** Las vistas de cada sección que muestra el árbol: solo filtros que la página ya entiende por la URL. */
function vistasDe(href: string, usuarioId: string): { titulo?: string; enlaces: { href: string; texto: string }[] }[] {
  if (href !== "/expedientes") return [];
  return [
    {
      enlaces: [
        { href: "/expedientes", texto: "Todos" },
        { href: `/expedientes?responsable=${usuarioId}`, texto: "Míos" },
        { href: "/expedientes?estado=abierto", texto: "Abiertos" },
        { href: "/expedientes?estado=en_tramite", texto: "En trámite" },
        { href: "/expedientes?estado=suspendido", texto: "Suspendidos" },
        { href: "/expedientes?estado=cerrado", texto: "Cerrados" },
      ],
    },
    {
      titulo: "Por jurisdicción",
      enlaces: [
        { href: "/expedientes?jurisdiccion=civil", texto: "Civil" },
        { href: "/expedientes?jurisdiccion=penal", texto: "Penal" },
        { href: "/expedientes?jurisdiccion=social", texto: "Social" },
        { href: "/expedientes?jurisdiccion=contencioso", texto: "Contencioso" },
        { href: "/expedientes?jurisdiccion=administrativo", texto: "Administrativo" },
      ],
    },
  ];
}

const COOKIE = "toga-lateral";

/** El sello de Toga: el signo, sin fondo, en el color del texto. */
function Sello({ className }: { className?: string }) {
  return (
    <Link href="/" aria-label="Toga, ir a Hoy" className={cn("grid size-10 shrink-0 place-items-center rounded-full text-tinta", className)}>
      <LogoToga className="size-[26px]" />
    </Link>
  );
}

/**
 * Carril de iconos: la navegación principal en escritorio. Al pasar el ratón (o al llegar con el teclado) se
 * despliega por encima del árbol con el nombre de cada sección. El carril mide siempre 64 px: el fondo
 * desplegado y los nombres son capas encima, así que nada de alrededor se recoloca (globals.css, «.carril»).
 */
function Carril({ rol, pie, plegada, alternar }: { rol: Rol; pie: React.ReactNode; plegada: boolean; alternar: () => void }) {
  const ruta = usePathname();
  const icono =
    "relative grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors duration-200 hover:bg-bloque-hondo hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring";
  return (
    <nav aria-label="Principal" className="carril relative z-40 flex w-16 shrink-0 flex-col items-center gap-1.5 pt-4 pb-3">
      <span aria-hidden className="carril-fondo" />
      <div className="relative mb-4">
        <Sello />
        <span aria-hidden className="carril-etiqueta text-[15px] font-semibold tracking-[-0.01em] text-foreground">Toga</span>
      </div>
      {gruposPara(rol).map((g) => (
        <div key={g.titulo} className={cn("flex flex-col items-center gap-1.5", g.abajo && "mt-auto")}>
          {g.entradas.map((e) => {
            const actual = activa(ruta, e.href);
            return (
              <Link
                key={e.href}
                href={e.href}
                aria-label={e.texto}
                aria-current={actual ? "page" : undefined}
                className={cn(icono, actual && "bg-naranja text-white hover:bg-naranja hover:text-white")}
              >
                <e.icono aria-hidden className="size-[19px]" strokeWidth={1.6} />
                <span aria-hidden className={cn("carril-etiqueta", actual ? "font-medium text-foreground" : "text-muted-foreground")}>{e.texto}</span>
              </Link>
            );
          })}
        </div>
      ))}
      <div className="mt-3 flex flex-col items-center gap-1.5">
        {plegada && pie}
        <button type="button" onClick={alternar} aria-label={plegada ? "Desplegar el menú" : "Plegar el menú"} aria-expanded={!plegada} className={icono}>
          {plegada ? <PanelLeftOpen className="size-[18px]" aria-hidden /> : <PanelLeftClose className="size-[18px]" aria-hidden />}
          <span aria-hidden className="carril-etiqueta text-muted-foreground">{plegada ? "Mostrar el árbol" : "Ocultar el árbol"}</span>
        </button>
      </div>
    </nav>
  );
}

const claseRama =
  "block truncate rounded-lg px-2.5 py-1.5 text-[13.5px] text-muted-foreground transition-colors duration-200 hover:bg-bloque-hondo/70 hover:text-foreground";
const claseRamaActual = "bg-background font-medium text-foreground shadow-[0_1px_2px_rgba(60,45,30,0.06)] hover:bg-background";

function Vistas({ href, usuarioId }: { href: string; usuarioId: string }) {
  const ruta = usePathname();
  const parametros = useSearchParams().toString();
  const aqui = parametros ? `${ruta}?${parametros}` : ruta;
  return vistasDe(href, usuarioId).map((grupo, i) => (
    <div key={i} className="flex flex-col gap-px">
      {grupo.titulo && <h3 className="px-2.5 pt-3 pb-1 text-[12.5px] font-normal text-muted-foreground">{grupo.titulo}</h3>}
      <div className={cn("flex flex-col gap-px", grupo.titulo && "ml-3.5 border-l border-input pl-1.5")}>
        {grupo.enlaces.map((e) => (
          <Link key={e.href} href={e.href} aria-current={aqui === e.href ? "page" : undefined} className={cn(claseRama, aqui === e.href && claseRamaActual)}>
            {e.texto}
          </Link>
        ))}
      </div>
    </div>
  ));
}

/** Árbol de la sección: sus vistas y los expedientes tocados hace poco. Se pliega y deja solo el carril. */
function Arbol({ usuario, recientes, pie }: { usuario: UsuarioActual; recientes: Reciente[]; pie: React.ReactNode }) {
  const ruta = usePathname();
  const seccion = gruposPara(usuario.rol).flatMap((g) => g.entradas).find((e) => activa(ruta, e.href));
  return (
    <div className="t-pestana flex h-full w-[212px] shrink-0 flex-col py-4 pr-3.5 pl-1">
      <p className="truncate px-2.5 text-[12.5px] text-muted-foreground">{usuario.despacho}</p>
      <p className="truncate px-2.5 pb-3 text-[15px] font-semibold">{seccion?.texto ?? "Toga"}</p>
      <div className="-mr-2 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto pr-2 [scrollbar-width:thin]">
      <Suspense>
        <Vistas href={seccion?.href ?? ""} usuarioId={usuario.id} />
      </Suspense>
      {recientes.length > 0 && (
        <nav aria-label="Expedientes recientes" className="flex flex-col gap-px">
          <h3 className="px-2.5 pt-3 pb-1 text-[12.5px] font-normal text-muted-foreground">Recientes</h3>
          <div className="ml-3.5 flex flex-col gap-px border-l border-input pl-1.5">
            {recientes.map((r) => {
              const actual = ruta === `/expedientes/${r.id}`;
              return (
                <Link
                  key={r.id}
                  href={`/expedientes/${r.id}`}
                  aria-current={actual ? "page" : undefined}
                  title={`${r.numero} ${r.titulo}`}
                  className={cn(claseRama, actual && claseRamaActual)}
                >
                  {r.titulo}
                </Link>
              );
            })}
          </div>
        </nav>
      )}
      </div>
      <div className="pt-4">{pie}</div>
    </div>
  );
}

/** En escritorio: carril de iconos y, al lado, el árbol de la sección (plegable; el estado va en una cookie). */
export function BarraLateral({
  usuario, plegadaInicial, pie, recientes,
}: { usuario: UsuarioActual; plegadaInicial: boolean; pie: React.ReactNode; recientes: Reciente[] }) {
  const [plegada, setPlegada] = useState(plegadaInicial);
  function alternar() {
    const nueva = !plegada;
    setPlegada(nueva);
    document.cookie = `${COOKIE}=${nueva ? "plegada" : "abierta"}; path=/; max-age=31536000; samesite=lax`;
  }
  return (
    <>
      <aside data-plegada={plegada || undefined} className="group/lateral vidrio sticky top-3 my-3 mr-3 ml-3 hidden h-[calc(100dvh-1.5rem)] shrink-0 rounded-[24px] md:flex">
        <Carril rol={usuario.rol} pie={pie} plegada={plegada} alternar={alternar} />
        {/* Sin animar el ancho (recalcula el layout en cada fotograma): el árbol aparece con opacidad. */}
        {!plegada && <Arbol usuario={usuario} recientes={recientes} pie={pie} />}
      </aside>
    </>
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
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-tinta/30 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 motion-reduce:animate-none" />
        <DialogPrimitive.Content className="fixed inset-y-0 left-0 z-50 flex w-[272px] max-w-[85vw] flex-col gap-5 overflow-y-auto bg-marco px-3 py-4 duration-200 data-[state=open]:animate-in data-[state=open]:slide-in-from-left data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left motion-reduce:animate-none">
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
              <div key={g.titulo} className={cn("flex flex-col gap-0.5", g.abajo && "mt-auto")}>
                {g.entradas.map((e) => {
                  const actual = activa(ruta, e.href);
                  return (
                    <Link
                      key={e.href}
                      href={e.href}
                      onClick={() => setAbierto(false)}
                      aria-current={actual ? "page" : undefined}
                      className={cn("flex h-10 items-center gap-3 rounded-full px-3 text-[15px] hover:bg-bloque-hondo", actual && "bg-naranja font-medium text-white hover:bg-naranja")}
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

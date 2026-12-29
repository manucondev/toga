"use client";

import { History, X } from "lucide-react";
import Link from "next/link";
import { Dialog as DialogPrimitive } from "radix-ui";
import { useState } from "react";
import { cn } from "cn";
import type { FilaHistorial } from "@/lib/ai/asistente/historial";

type Props = { filas: FilaHistorial[]; actual: string | null; nueva: string; filtro: { numero: string; todas: string } | null };

/** Las filas: título, el número del expediente o «General», la fecha corta y un punto si hay propuestas pendientes. */
function Lista({ filas, actual, filtro, alElegir }: Omit<Props, "nueva"> & { alElegir?: () => void }) {
  return (
    <>
      <h2 className="px-2.5 pt-2 pb-1 text-[12.5px] font-normal text-muted-foreground">
        {filtro ? <>Conversaciones de {filtro.numero} · <Link href={filtro.todas} onClick={alElegir} className="text-naranja hover:underline">Ver todas</Link></> : "Conversaciones"}
      </h2>
      {filas.length === 0 ? (
        <p className="px-2.5 text-[13px] text-muted-foreground">Aún no hay conversaciones.</p>
      ) : (
        <ul className="-mr-2 flex min-h-0 flex-col gap-px overflow-y-auto pr-2" data-testid="historial">
          {filas.map((c) => (
            <li key={c.id}>
              <Link
                href={`/asistente?c=${c.id}`}
                onClick={alElegir}
                aria-current={c.id === actual ? "page" : undefined}
                className={cn(
                  "flex flex-col gap-0.5 rounded-lg px-2.5 py-1.5 transition-colors duration-200",
                  c.id === actual ? "bg-bloque" : "hover:bg-bloque",
                )}
              >
                <span className={cn("flex items-center gap-1.5", c.id === actual ? "font-medium" : "text-foreground")}>
                  {c.pendientes > 0 && <span className="size-1.5 shrink-0 rounded-full bg-naranja" aria-label={`${c.pendientes} propuesta${c.pendientes > 1 ? "s" : ""} pendiente${c.pendientes > 1 ? "s" : ""}`} />}
                  <span className="truncate">{c.titulo}</span>
                </span>
                <span className="flex gap-1.5 text-[12px] text-muted-foreground">
                  <span className="cifras truncate">{c.numero ?? "General"}</span>
                  <span aria-hidden>·</span>
                  <span className="cifras shrink-0">{c.cuando}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** Columna de conversaciones en escritorio. */
export function HistorialLateral(p: Props) {
  return (
    <aside className="hidden min-h-0 flex-col gap-1 text-[13.5px] md:flex">
      <Link
        href={p.nueva}
        className="mb-2 flex h-9 items-center justify-center rounded-full bg-tinta px-4 text-sm font-medium text-white transition-colors duration-200 hover:bg-tinta/90"
      >
        Nueva conversación
      </Link>
      <Lista filas={p.filas} actual={p.actual} filtro={p.filtro} />
    </aside>
  );
}

/** En el móvil, «Conversaciones» abre un panel que entra desde la izquierda, como el menú (B10). */
export function HistorialMovil(p: Props) {
  const [abierto, setAbierto] = useState(false);
  const pendientes = p.filas.some((f) => f.pendientes > 0);
  return (
    <DialogPrimitive.Root open={abierto} onOpenChange={setAbierto}>
      <DialogPrimitive.Trigger asChild>
        <button type="button" aria-label="Conversaciones" title="Conversaciones" className="relative flex size-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-foreground transition-colors duration-200 hover:bg-white/[0.1] md:hidden">
          <History className="size-4" aria-hidden />
          {pendientes && <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-naranja" aria-hidden />}
        </button>
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/55 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 motion-reduce:animate-none" />
        <DialogPrimitive.Content className="fixed inset-y-0 left-0 z-50 flex w-[300px] max-w-[85vw] flex-col gap-1 overflow-y-auto bg-background px-3 py-4 text-[14px] duration-200 data-[state=open]:animate-in data-[state=open]:slide-in-from-left data-[state=closed]:animate-out data-[state=closed]:slide-out-to-left motion-reduce:animate-none">
          <div className="mb-1 flex items-center gap-2 px-1">
            <DialogPrimitive.Title className="flex-1 text-[17px] font-semibold">Conversaciones</DialogPrimitive.Title>
            <DialogPrimitive.Close aria-label="Cerrar las conversaciones" className="grid size-8 place-items-center rounded-full hover:bg-bloque">
              <X className="size-4" aria-hidden />
            </DialogPrimitive.Close>
          </div>
          <DialogPrimitive.Description className="sr-only">Tus conversaciones con el asistente</DialogPrimitive.Description>
          <Link
            href={p.nueva}
            onClick={() => setAbierto(false)}
            className="mb-2 flex h-9 items-center justify-center rounded-full bg-tinta px-4 text-sm font-medium text-white hover:bg-tinta/90"
          >
            Nueva conversación
          </Link>
          <Lista filas={p.filas} actual={p.actual} filtro={p.filtro} alElegir={() => setAbierto(false)} />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

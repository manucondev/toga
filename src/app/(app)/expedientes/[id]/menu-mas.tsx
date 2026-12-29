"use client";

import { Ellipsis, FileText, Pencil } from "lucide-react";
import Link from "next/link";
import { DropdownMenu } from "radix-ui";
import { Button } from "@/components/ui/button";

const ITEM = "flex cursor-default items-center gap-2 rounded-sm px-2 py-2 outline-none data-[highlighted]:bg-muted";

/**
 * Las acciones secundarias de la ficha en el móvil (B2): «Editar» y los borradores de «Generar escrito», detrás de
 * un «⋯», para que la fila de acciones quepa en una línea y la cuenta atrás no baje. En escritorio siguen a la vista.
 */
export function MenuMas({ expedienteId, tipos }: { expedienteId: string; tipos: Record<string, string> }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button variant="outline" size="icon" aria-label="Más acciones">
          <Ellipsis aria-hidden />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          className="z-50 max-w-[calc(100vw-2rem)] min-w-64 rounded-xl bg-popover p-1 text-sm shadow-[0_10px_30px_-12px_rgb(0_0_0/0.6)] ring-1 ring-white/10"
        >
          <DropdownMenu.Item asChild className={ITEM}>
            <Link href={`/expedientes/${expedienteId}/editar`}>
              <Pencil className="size-4 text-muted-foreground" aria-hidden />
              Editar el expediente
            </Link>
          </DropdownMenu.Item>
          <DropdownMenu.Separator className="my-1 h-px bg-separador" />
          <DropdownMenu.Label className="px-2 py-1.5 text-xs text-muted-foreground">Generar escrito (borrador en Word)</DropdownMenu.Label>
          {Object.entries(tipos).map(([tipo, nombre]) => (
            <DropdownMenu.Item key={tipo} asChild className={ITEM}>
              <a href={`/expedientes/${expedienteId}/escritos/${tipo}`} download>
                <FileText className="size-4 text-muted-foreground" aria-hidden />
                {nombre} (.docx)
              </a>
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

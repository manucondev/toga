"use client";

import { ChevronDown, FileText } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { Button } from "@/components/ui/button";

/**
 * «Generar escrito ▾» (CA-6.1). Los tipos llegan del servidor para no meter la librería de Word en el navegador.
 * Borradores en Word con los datos del expediente; lo que falta sale entre corchetes. */
export function MenuEscritos({ expedienteId, tipos }: { expedienteId: string; tipos: Record<string, string> }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button variant="outline">
          Generar escrito
          <ChevronDown aria-hidden />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          className="z-50 min-w-64 rounded-xl bg-popover p-1 text-sm shadow-[0_10px_30px_-12px_rgb(60_45_30/0.3)] ring-1 ring-white/10 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-top-1 motion-reduce:animate-none"
        >
          <DropdownMenu.Label className="px-2 py-1.5 text-xs text-muted-foreground">Borrador en Word con los datos del expediente</DropdownMenu.Label>
          {Object.entries(tipos).map(([tipo, nombre]) => (
            <DropdownMenu.Item key={tipo} asChild className="flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 outline-none data-[highlighted]:bg-muted">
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

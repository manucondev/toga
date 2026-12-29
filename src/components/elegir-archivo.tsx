"use client";

import { Paperclip } from "lucide-react";
import type { ReactNode, Ref } from "react";
import { Button } from "@/components/ui/button";

/**
 * Selector de archivo en español (V-5, M6). El control nativo («Choose File / No file chosen») queda oculto; el
 * botón del sistema de diseño es su etiqueta y al lado sale el nombre elegido. `children` va tras el nombre.
 */
export function ElegirArchivo({
  id,
  etiqueta,
  accept,
  name,
  required,
  elegido,
  onElegir,
  entrada,
  children,
}: {
  id: string;
  /** Nombre accesible del control. */
  etiqueta: string;
  accept: string;
  name?: string;
  required?: boolean;
  elegido: string | null;
  onElegir: (nombre: string | null) => void;
  entrada?: Ref<HTMLInputElement>;
  children?: ReactNode;
}) {
  return (
    <>
      <input
        id={id}
        ref={entrada}
        name={name}
        type="file"
        aria-label={etiqueta}
        accept={accept}
        required={required}
        className="peer sr-only"
        onChange={(e) => onElegir(e.target.files?.[0]?.name ?? null)}
      />
      <div className="flex flex-wrap items-center gap-3 rounded-lg peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50">
        <Button asChild variant="outline">
          <label htmlFor={id} className="cursor-pointer">
            <Paperclip aria-hidden />
            {elegido ? "Cambiar archivo" : "Elegir archivo"}
          </label>
        </Button>
        {elegido ? (
          <>
            <span className="min-w-0 truncate text-sm" title={elegido}>{elegido}</span>
            {children}
          </>
        ) : (
          <span className="text-sm text-muted-foreground">Ningún archivo elegido</span>
        )}
      </div>
    </>
  );
}

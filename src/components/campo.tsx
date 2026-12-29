import type { ReactNode } from "react";
import { PistaFormato } from "@/components/pista-formato";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/**
 * Campo de formulario con etiqueta y mensaje de error accesible. `formato` añade, junto a la etiqueta, la pista
 * «dd/mm/aaaa» o «24 h» si el navegador no está en español (B1).
 */
export function Campo({ id, etiqueta, error, ayuda, formato, className, children }: { id: string; etiqueta: string; error?: string; ayuda?: string; formato?: "fecha" | "hora"; className?: string; children: ReactNode }) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {formato ? (
        <div className="flex items-baseline justify-between gap-2">
          <Label htmlFor={id}>{etiqueta}</Label>
          <PistaFormato formato={formato} />
        </div>
      ) : (
        <Label htmlFor={id}>{etiqueta}</Label>
      )}
      {children}
      {ayuda && !error && <p className="text-xs text-muted-foreground">{ayuda}</p>}
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

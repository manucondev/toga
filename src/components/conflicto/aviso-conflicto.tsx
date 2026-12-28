"use client";

import Link from "next/link";
import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { describirCoincidencia, type Coincidencia } from "@/lib/conflictos/mensajes";

/**
 * Aviso de posible conflicto de intereses (CA-1.14). Avisa sin bloquear: "Continuar igualmente" reenvía los mismos
 * datos con la confirmación, y el servidor deja la decisión en la bitácora; "Cancelar" cierra el aviso.
 */
export function AvisoConflicto({
  persona,
  coincidencias,
  valores,
  accion,
  enviando,
}: {
  persona: string;
  coincidencias: Coincidencia[];
  valores: Record<string, string>;
  accion: (formulario: FormData) => void;
  enviando: boolean;
}) {
  const [cerrado, setCerrado] = useState(false);
  if (cerrado) return null;
  return (
    <Alert className="border-amber-500/60 bg-amber-50 text-amber-950 dark:bg-amber-950/30 dark:text-amber-100">
      <AlertTitle>Posible conflicto de intereses</AlertTitle>
      <AlertDescription className="flex flex-col gap-3">
        <p>Antes de continuar, revisa si {persona} tiene relación con otros asuntos del despacho:</p>
        <ul className="list-disc pl-5">
          {coincidencias.map((c) => (
            <li key={`${c.origen}-${c.id}`}>
              {c.origen === "cliente" ? (
                <>
                  {describirCoincidencia(c)}: <Link href={`/clientes/${c.cliente_id}`} className="text-naranja hover:underline">{c.nombre}</Link>
                </>
              ) : (
                <>
                  {describirCoincidencia(c)}:{" "}
                  <Link href={`/expedientes/${c.expediente_id}`} className="text-naranja hover:underline">
                    {c.expediente_numero} · {c.expediente_titulo}
                  </Link>{" "}
                  ({c.nombre})
                </>
              )}
              {c.coincidencia === "dni" ? " · mismo DNI, NIE o CIF" : " · nombre parecido"}
            </li>
          ))}
        </ul>
        <form action={accion} className="flex flex-wrap gap-2">
          {Object.entries(valores).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
          <input type="hidden" name="confirmar" value="1" />
          <Button type="submit" disabled={enviando}>Continuar igualmente</Button>
          <Button type="button" variant="outline" onClick={() => setCerrado(true)}>Cancelar</Button>
        </form>
        <p className="text-xs">Si continúas, la decisión quedará anotada en la bitácora.</p>
      </AlertDescription>
    </Alert>
  );
}

"use client";

import { useActionState, useTransition } from "react";
import { crearToken, revocarToken } from "@/app/(app)/conecta-tu-ia/acciones";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { avisar } from "@/components/avisos";
import { Input } from "@/components/ui/input";

export function FormularioToken() {
  const [estado, accion, enviando] = useActionState(crearToken, {});
  return (
    <form action={accion} className="flex flex-col gap-3">
      <div className="flex gap-2">
        <label htmlFor="nombre-token" className="sr-only">Nombre del token</label>
        <Input id="nombre-token" name="nombre" placeholder="Claude del portátil" className="max-w-xs" />
        <Button type="submit" disabled={enviando}>Generar token</Button>
      </div>
      {estado.error && (
        <Alert variant="destructive">
          <AlertDescription>{estado.error}</AlertDescription>
        </Alert>
      )}
      {estado.token && (
        <Alert>
          <AlertDescription className="flex flex-col gap-2">
            <span>Cópialo ahora: por seguridad, Toga no lo guarda y no podrás volver a verlo.</span>
            <code className="break-all rounded bg-muted px-2 py-1 text-xs" data-testid="token-nuevo">{estado.token}</code>
            <span>
              <Button type="button" size="sm" variant="outline" onClick={() => navigator.clipboard.writeText(estado.token!).then(() => avisar("Token copiado. Pégalo en tu IA."))}>Copiar</Button>
            </span>
          </AlertDescription>
        </Alert>
      )}
    </form>
  );
}

export function BotonRevocar({ id }: { id: string }) {
  const [enviando, iniciar] = useTransition();
  return (
    <Button size="sm" variant="outline" disabled={enviando} onClick={() => iniciar(() => revocarToken(id))}>
      Revocar
    </Button>
  );
}

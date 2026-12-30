"use client";

import { useActionState, useState, useTransition } from "react";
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
        <Input id="nombre-token" name="nombre" placeholder="Ej.: Claude del portátil" className="max-w-xs" />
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

/** Revocar pide confirmación (M8): el token deja de funcionar al momento y no se puede deshacer. */
export function BotonRevocar({ id }: { id: string }) {
  const [enviando, iniciar] = useTransition();
  const [confirmando, setConfirmando] = useState(false);
  if (!confirmando) {
    return (
      <Button size="sm" variant="outline" onClick={() => setConfirmando(true)}>
        Revocar
      </Button>
    );
  }
  return (
    <span role="group" aria-label="Confirmar revocación" className="flex flex-wrap items-center gap-2 text-sm">
      <span>¿Revocar? No se puede deshacer.</span>
      <Button size="sm" variant="destructive" disabled={enviando} onClick={() => iniciar(() => revocarToken(id))}>
        Sí, revocar
      </Button>
      <Button size="sm" variant="ghost" disabled={enviando} onClick={() => setConfirmando(false)}>
        Cancelar
      </Button>
    </span>
  );
}

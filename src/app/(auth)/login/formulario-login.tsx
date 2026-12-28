"use client";

import { useActionState, useRef } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { iniciarSesion, type EstadoLogin } from "./acciones";

const inicial: EstadoLogin = { error: null };

/**
 * Usuarios ficticios de la demo (los mismos del README). El botón solo escribe el email: la contraseña la teclea
 * quien evalúa, que la tiene aquí mismo y en el README (B9, auditoría de UX).
 */
const DEMO = [
  { email: "javier.morales@despacho-ruiz.test", nombre: "Javier Morales", rol: "abogado", nota: "empieza por este" },
  { email: "ana.ruiz@despacho-ruiz.test", nombre: "Ana Ruiz", rol: "socia", nota: "ve la actividad de la IA" },
  { email: "lucia.ortega@despacho-ruiz.test", nombre: "Lucía Ortega", rol: "becaria", nota: "con permisos limitados" },
] as const;
const CONTRASENA_DEMO = "Toga-Demo-2026";

export function FormularioLogin() {
  const [estado, accion, enviando] = useActionState(iniciarSesion, inicial);
  const email = useRef<HTMLInputElement>(null);
  const clave = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-col gap-6">
    <form action={accion} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="email">Email</Label>
        <Input ref={email} id="email" name="email" type="email" autoComplete="username" placeholder="tu@despacho.es" required className="h-11 rounded-lg" />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="password">Contraseña</Label>
        <Input ref={clave} id="password" name="password" type="password" autoComplete="current-password" required className="h-11 rounded-lg" />
      </div>
      {estado.error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{estado.error}</AlertDescription>
        </Alert>
      )}
      <Button type="submit" disabled={enviando} className="mt-1 h-11 rounded-lg bg-tinta text-[15px] text-white hover:bg-tinta/90">
        {enviando ? "Entrando…" : "Entrar"}
      </Button>
    </form>
    <section aria-labelledby="demo-titulo" className="flex flex-col gap-2.5 border-t pt-5" data-testid="acceso-demo">
      <h3 id="demo-titulo" className="text-sm font-semibold">¿Evalúas la demo?</h3>
      <p className="text-[13px] leading-snug text-muted-foreground">
        Elige un usuario ficticio y escribe la contraseña <code className="rounded bg-bloque px-1 py-0.5 text-[12.5px] text-tinta">{CONTRASENA_DEMO}</code>.
      </p>
      <ul className="flex flex-col gap-1.5">
        {DEMO.map((u) => (
          <li key={u.email}>
            <button
              type="button"
              className="flex w-full items-baseline gap-2 rounded-lg px-3 py-2 text-left text-sm ring-1 ring-black/[0.08] transition-colors hover:bg-bloque focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              onClick={() => {
                if (email.current) email.current.value = u.email;
                clave.current?.focus();
              }}
            >
              <span className="font-medium">{u.nombre}</span>
              <span className="text-muted-foreground">{u.rol} · {u.nota}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
    </div>
  );
}

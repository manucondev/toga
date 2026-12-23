"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export type EstadoLogin = { error: string | null };

const esquemaLogin = z.object({
  email: z.email(),
  password: z.string().min(1),
});

// Mismo mensaje para todo fallo: no revela si el email existe.
const MENSAJE_ERROR = "El email o la contraseña no son correctos.";

export async function iniciarSesion(_previo: EstadoLogin, formulario: FormData): Promise<EstadoLogin> {
  const datos = esquemaLogin.safeParse({ email: formulario.get("email"), password: formulario.get("password") });
  if (!datos.success) return { error: MENSAJE_ERROR };

  const supabase = await crearClienteServidor();
  const { error } = await supabase.auth.signInWithPassword(datos.data);
  if (error) {
    if (error.status === 429) return { error: "Demasiados intentos. Espera unos minutos y vuelve a probar." };
    return { error: MENSAJE_ERROR };
  }
  redirect("/");
}

export async function cerrarSesion() {
  const supabase = await crearClienteServidor();
  await supabase.auth.signOut();
  redirect("/login");
}

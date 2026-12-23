"use client";

import { createBrowserClient } from "@supabase/ssr";

/** Cliente de Supabase en el navegador (clave anon + cookies de sesión). Solo se usa para subir archivos. */
export function crearClienteNavegador() {
  return createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
}

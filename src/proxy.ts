import type { NextRequest } from "next/server";
import { actualizarSesion } from "@/lib/supabase/sesion-proxy";

export async function proxy(request: NextRequest) {
  return actualizarSesion(request);
}

// /api/mcp se autentica con su propio token (Bearer) y /api/normalizar es la función de Python que llama el
// servidor con su clave: ninguna de las dos usa la sesión del navegador.
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/mcp|api/normalizar|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};

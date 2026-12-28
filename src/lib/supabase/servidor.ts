import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";
import { entornoSupabase } from "./entorno";

/**
 * Cliente de Supabase para Server Components y Server Actions, con la sesión del usuario (clave anon + cookies).
 * Toda regla de acceso la impone la RLS de la base de datos.
 *
 * Uno por petición (`cache`): el layout y la página comparten cliente, y si el token está a punto de caducar
 * lo refresca una sola vez en vez de varios clientes a la vez con el mismo refresh token.
 */
export const crearClienteServidor = cache(async () => {
  const { url, clave } = entornoSupabase();
  const almacen = await cookies();
  return createServerClient(url, clave, {
    cookies: {
      getAll: () => almacen.getAll(),
      setAll: (cookiesNuevas) => {
        try {
          for (const { name, value, options } of cookiesNuevas) almacen.set(name, value, options);
        } catch {
          // Desde un Server Component no se pueden escribir cookies; el proxy ya refresca la sesión.
        }
      },
    },
  });
});

/**
 * Claims verificados de la sesión, una vez por petición. Con el secreto HS256 heredado del proyecto,
 * getClaims() no puede verificar en local y llama a Supabase Auth (getUser): sin `cache`, el layout y la
 * página lo hacían cada uno.
 */
export const obtenerClaims = cache(async () => {
  const supabase = await crearClienteServidor();
  const { data } = await supabase.auth.getClaims();
  return data?.claims ?? null;
});

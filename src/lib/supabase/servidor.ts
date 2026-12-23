import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { entornoSupabase } from "./entorno";

/**
 * Cliente de Supabase para Server Components y Server Actions, con la sesión del usuario (clave anon + cookies).
 * Toda regla de acceso la impone la RLS de la base de datos.
 */
export async function crearClienteServidor() {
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
}

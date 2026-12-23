import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { entornoSupabase } from "./entorno";

const RUTAS_PUBLICAS = ["/login"];

/** Refresca la sesión de Supabase en cada petición y protege las rutas privadas. */
export async function actualizarSesion(request: NextRequest) {
  let respuesta = NextResponse.next({ request });
  const { url, clave } = entornoSupabase();
  const supabase = createServerClient(url, clave, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesNuevas, cabeceras) => {
        for (const { name, value } of cookiesNuevas) request.cookies.set(name, value);
        respuesta = NextResponse.next({ request });
        for (const { name, value, options } of cookiesNuevas) respuesta.cookies.set(name, value, options);
        for (const [nombre, valor] of Object.entries(cabeceras)) respuesta.headers.set(nombre, valor);
      },
    },
  });

  // getClaims() verifica el JWT; no fiarse de getSession() en el servidor.
  const { data } = await supabase.auth.getClaims();
  const autenticado = Boolean(data?.claims?.sub);
  const ruta = request.nextUrl.pathname;
  const publica = RUTAS_PUBLICAS.some((r) => ruta === r || ruta.startsWith(`${r}/`));

  if (!autenticado && !publica) {
    const destino = request.nextUrl.clone();
    destino.pathname = "/login";
    destino.search = "";
    return NextResponse.redirect(destino);
  }
  if (autenticado && publica) {
    const destino = request.nextUrl.clone();
    destino.pathname = "/";
    destino.search = "";
    return NextResponse.redirect(destino);
  }
  return respuesta;
}

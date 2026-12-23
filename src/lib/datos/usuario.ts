import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/servidor";

export type UsuarioActual = { id: string; nombre: string; rol: "socio" | "abogado" | "becario"; despacho: string };

/** Usuario de la sesión con su perfil y despacho. Sin sesión o sin perfil, vuelve al login. */
export async function obtenerUsuarioActual(): Promise<UsuarioActual> {
  const supabase = await crearClienteServidor();
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims?.sub;
  if (!id) redirect("/login");
  const { data: perfil } = await supabase
    .from("perfiles")
    .select("id, nombre, rol, despachos(nombre)")
    .eq("id", id)
    .single();
  if (!perfil) redirect("/login");
  const despacho = perfil.despachos as unknown as { nombre: string } | null;
  return { id: perfil.id, nombre: perfil.nombre, rol: perfil.rol, despacho: despacho?.nombre ?? "" };
}

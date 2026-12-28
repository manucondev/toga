import { redirect } from "next/navigation";
import { cache } from "react";
import { crearClienteServidor, obtenerClaims } from "@/lib/supabase/servidor";

export type UsuarioActual = { id: string; nombre: string; rol: "socio" | "abogado" | "becario"; despacho: string };

/**
 * Usuario de la sesión con su perfil y despacho. Sin sesión o sin perfil, vuelve al login.
 * Una vez por petición (`cache`): el layout y la página lo piden los dos.
 */
export const obtenerUsuarioActual = cache(async (): Promise<UsuarioActual> => {
  const id = (await obtenerClaims())?.sub;
  if (!id) redirect("/login");
  const supabase = await crearClienteServidor();
  const { data: perfil } = await supabase
    .from("perfiles")
    .select("id, nombre, rol, despachos(nombre)")
    .eq("id", id)
    .single();
  if (!perfil) redirect("/login");
  const despacho = perfil.despachos as unknown as { nombre: string } | null;
  return { id: perfil.id, nombre: perfil.nombre, rol: perfil.rol, despacho: despacho?.nombre ?? "" };
});

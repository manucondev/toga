/**
 * Clientes de Supabase para los tests de integración contra el Supabase local (CI: `supabase start`).
 * La clave de servicio solo se usa aquí, para preparar datos ficticios; nunca llega a la app.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

function variable(nombre: string): string {
  const valor = process.env[nombre];
  if (!valor) throw new Error(`Falta la variable de entorno ${nombre} (ver .env.example)`);
  return valor;
}

const opciones = { auth: { persistSession: false, autoRefreshToken: false } };

export function clienteAdmin(): SupabaseClient {
  return createClient(variable("NEXT_PUBLIC_SUPABASE_URL"), variable("SUPABASE_SERVICE_ROLE_KEY"), opciones);
}

export function clienteAnonimo(): SupabaseClient {
  return createClient(variable("NEXT_PUBLIC_SUPABASE_URL"), variable("NEXT_PUBLIC_SUPABASE_ANON_KEY"), opciones);
}

/** Crea un despacho ficticio con un usuario del rol indicado y devuelve un cliente con su sesión iniciada. */
export async function despachoConUsuario(rol: "socio" | "abogado" | "becario") {
  const admin = clienteAdmin();
  const sufijo = crypto.randomUUID().slice(0, 8);
  const { data: despacho, error: e1 } = await admin
    .from("despachos")
    .insert({ nombre: `Despacho de prueba ${sufijo}`, ciudad: "Sevilla", comunidad_autonoma: "Andalucía" })
    .select("id")
    .single();
  if (e1) throw e1;
  const email = `${rol}-${sufijo}@prueba.test`;
  const password = `Prueba-${sufijo}-x9`;
  const { data: creado, error: e2 } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (e2) throw e2;
  const { error: e3 } = await admin
    .from("perfiles")
    .insert({ id: creado.user.id, despacho_id: despacho.id, nombre: `Usuario ${sufijo}`, rol });
  if (e3) throw e3;
  const usuario = clienteAnonimo();
  const { error: e4 } = await usuario.auth.signInWithPassword({ email, password });
  if (e4) throw e4;
  return { admin, usuario, despachoId: despacho.id as string, usuarioId: creado.user.id };
}

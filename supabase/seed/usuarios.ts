/**
 * Despacho de demo y sus tres usuarios de prueba (CA-0.4). Idempotente: si ya existen, los deja como están
 * (y repone la contraseña conocida). Todos los datos son ficticios.
 * Usa la clave de servicio: solo se ejecuta desde scripts de seed y tests, nunca desde la app.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

export const DESPACHO_DEMO = {
  nombre: "Despacho Ruiz & Asociados",
  ciudad: "Sevilla",
  comunidad_autonoma: "Andalucía",
} as const;

/** Contraseña pública de la demo: se publica en el README para que los evaluadores entren. */
export const PASSWORD_DEMO = "Toga-Demo-2026";

export const USUARIOS_DEMO = [
  { clave: "socia", email: "ana.ruiz@despacho-ruiz.test", nombre: "Ana Ruiz", rol: "socio" },
  { clave: "abogado", email: "javier.morales@despacho-ruiz.test", nombre: "Javier Morales", rol: "abogado" },
  { clave: "becaria", email: "lucia.ortega@despacho-ruiz.test", nombre: "Lucía Ortega", rol: "becario" },
] as const;

export type ClaveUsuarioDemo = (typeof USUARIOS_DEMO)[number]["clave"];

type Respuesta = { data: unknown; error: unknown };
type DatosSinError<R extends Respuesta> = Exclude<Extract<R, { error: null }>["data"], null>;

/** Devuelve data o lanza el error de Supabase. */
async function lanzar<R extends Respuesta>(promesa: PromiseLike<R>): Promise<DatosSinError<R>> {
  const { data, error } = await promesa;
  if (error) throw error;
  return data as DatosSinError<R>;
}

async function buscarUsuarioPorEmail(admin: SupabaseClient, email: string) {
  for (let page = 1; page < 50; page++) {
    const { users } = await lanzar(admin.auth.admin.listUsers({ page, perPage: 200 }));
    const encontrado = users.find((u) => u.email === email);
    if (encontrado) return encontrado;
    if (users.length < 200) return null;
  }
  return null;
}

export async function asegurarDespachoYUsuarios(admin: SupabaseClient) {
  const existentes = await lanzar(
    admin.from("despachos").select("id").eq("nombre", DESPACHO_DEMO.nombre).is("deleted_at", null).limit(1),
  );
  const despachoId: string =
    existentes[0]?.id ??
    (await lanzar(admin.from("despachos").insert(DESPACHO_DEMO).select("id").single())).id;

  const ids = {} as Record<ClaveUsuarioDemo, string>;
  for (const u of USUARIOS_DEMO) {
    let usuario = await buscarUsuarioPorEmail(admin, u.email);
    if (usuario) {
      await lanzar(admin.auth.admin.updateUserById(usuario.id, { password: PASSWORD_DEMO }));
    } else {
      usuario = (
        await lanzar(admin.auth.admin.createUser({ email: u.email, password: PASSWORD_DEMO, email_confirm: true }))
      ).user;
    }
    await lanzar(
      admin
        .from("perfiles")
        .upsert({ id: usuario.id, despacho_id: despachoId, nombre: u.nombre, rol: u.rol, deleted_at: null }),
    );
    ids[u.clave] = usuario.id;
  }
  return { despachoId, usuarios: ids };
}

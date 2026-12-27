import { createClient } from "@supabase/supabase-js";
import { leerPendientes } from "../../src/lib/ai/extraccion/leer-pendientes";
import { elegirProveedor } from "../../src/lib/ai/proveedor";
import { ejecutarSeed } from "../../supabase/seed/seed";
import { PASSWORD_DEMO, USUARIOS_DEMO } from "../../supabase/seed/usuarios";

/**
 * Contra el Supabase local (CI) carga el seed completo (idempotente) y lee sus documentos pendientes con el
 * proveedor de IA simulado, como hace el workflow de despliegue con el real (CA-2.12). Contra producción no
 * hace nada: allí los datos los pone el workflow «Desplegar base de datos».
 */
export default async function preparacionGlobal() {
  if (process.env.E2E_BASE_URL) return;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const servicio = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anonima = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !servicio || !anonima) throw new Error("Faltan las variables del Supabase local para los e2e");
  await ejecutarSeed(createClient(url, servicio, { auth: { persistSession: false } }), { silencioso: true });

  const sesion = createClient(url, anonima, { auth: { persistSession: false, autoRefreshToken: false } });
  const abogado = USUARIOS_DEMO.find((u) => u.clave === "abogado")!;
  const { data, error } = await sesion.auth.signInWithPassword({ email: abogado.email, password: PASSWORD_DEMO });
  if (error || !data.user) throw new Error(`No se ha podido entrar como el abogado de demo: ${error?.message}`);
  await leerPendientes(sesion, data.user.id, elegirProveedor({ TOGA_IA_SIMULADA: "1" }));
}

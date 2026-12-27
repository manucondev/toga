/**
 * Lee con IA los documentos del seed que sigan pendientes (CA-2.12). Lo lanza el workflow «Desplegar base de
 * datos» con la opción «Leer los documentos del seed», y la clave de DESARROLLO (CA-7.1).
 *
 * Usa la sesión del abogado de demo (contraseña pública de la demo), no la service_role: la lectura pasa por la
 * misma RLS que en la app y registro_ia queda a su nombre. La clave de servicio solo sirve aquí como apikey
 * del proyecto para iniciar esa sesión.
 * Las llamadas quedan con origen «seed»: no gastan el límite diario de IA del abogado de demo (CA-6.9).
 * Variables: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (o NEXT_PUBLIC_SUPABASE_ANON_KEY), ANTHROPIC_API_KEY.
 */
import { createClient } from "@supabase/supabase-js";
import { expect, it } from "vitest";
import { leerPendientes } from "@/lib/ai/extraccion/leer-pendientes";
import { elegirProveedor } from "@/lib/ai/proveedor";
import { PASSWORD_DEMO, USUARIOS_DEMO } from "../supabase/seed/usuarios";

it("leer_pendientes_del_seed", async () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const clave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !clave) throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL y una clave del proyecto");
  const proveedor = elegirProveedor();

  const supabase = createClient(url, clave, { auth: { persistSession: false, autoRefreshToken: false } });
  const abogado = USUARIOS_DEMO.find((u) => u.clave === "abogado")!;
  const { data, error } = await supabase.auth.signInWithPassword({ email: abogado.email, password: PASSWORD_DEMO });
  if (error || !data.user) throw new Error(`No se ha podido iniciar la sesión del abogado de demo: ${error?.message}`);

  const cuenta = await leerPendientes(supabase, data.user.id, proveedor, { origen: "seed" });
  console.log(`Documentos leídos: ${cuenta.leido} · con error: ${cuenta.error} · ya cogidos por otra lectura: ${cuenta.omitido}`);
  expect(cuenta.error, "Algún documento ha quedado en error: revisa su motivo en la app").toBe(0);
}, 20 * 60_000);

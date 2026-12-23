import { createClient } from "@supabase/supabase-js";
import { asegurarDespachoYUsuarios } from "../../supabase/seed/usuarios";

/**
 * Contra el Supabase local (CI) crea el despacho de demo y sus usuarios. Contra producción no hace nada:
 * allí los datos los pone el seed.
 */
export default async function preparacionGlobal() {
  if (process.env.E2E_BASE_URL) return;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const servicio = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !servicio) throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY para los e2e locales");
  await asegurarDespachoYUsuarios(createClient(url, servicio, { auth: { persistSession: false } }));
}

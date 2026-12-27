/**
 * Eval del asistente (CA-4.12). Llama al modelo real: `npm run eval:asistente`, con ANTHROPIC_API_KEY de
 * DESARROLLO (nunca la de la demo, CA-7.1), contra el Supabase LOCAL con el seed (nunca producción: crea
 * conversaciones y propuestas). El límite diario (CA-4.11) se prueba en los tests; aquí no debe cortar la eval.
 * En GitHub Actions: workflow «Eval del asistente» (manual).
 *
 * Misma tubería que producción: sesión real del abogado de la demo (RLS), puertos de Supabase, elegirProveedor()
 * y responder(). Escribe el resultado por caso (y en el resumen del job) y falla si no se alcanza el umbral.
 */
import { appendFileSync } from "node:fs";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { expect, it } from "vitest";
import { hoyMadrid } from "@/lib/agenda/fechas";
import { responder } from "@/lib/ai/asistente/conversar";
import { puertosSupabase } from "@/lib/ai/asistente/servidor";
import { elegirProveedor } from "@/lib/ai/proveedor";
import { mapaVacio } from "@/lib/ai/seudonimizar";
import { EXPEDIENTES } from "../../supabase/seed/datos";
import { PASSWORD_DEMO, USUARIOS_DEMO } from "../../supabase/seed/usuarios";
import { casos } from "./casos";
import { aprueba, codigoSalida, puntuarCaso, resumir, type Puntuacion } from "./puntuar";

function variable(nombre: string): string {
  const v = process.env[nombre];
  if (!v) throw new Error(`Falta la variable de entorno ${nombre}`);
  return v;
}

it("eval_asistente", async () => {
  const url = variable("NEXT_PUBLIC_SUPABASE_URL");
  if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?/.test(url)) throw new Error("La eval del asistente solo se ejecuta contra el Supabase local.");
  const opciones = { auth: { persistSession: false, autoRefreshToken: false } };
  const sesiones = new Map<string, { sesion: SupabaseClient; usuarioId: string }>();
  for (const clave of ["abogado", "becaria"] as const) {
    const sesion = createClient(url, variable("NEXT_PUBLIC_SUPABASE_ANON_KEY"), opciones);
    const u = USUARIOS_DEMO.find((x) => x.clave === clave)!;
    const { data: auth, error } = await sesion.auth.signInWithPassword({ email: u.email, password: PASSWORD_DEMO });
    if (error) throw error;
    sesiones.set(clave, { sesion, usuarioId: auth.user.id });
  }
  const proveedor = elegirProveedor();
  const hoy = hoyMadrid();
  const puntuaciones: Puntuacion[] = [];
  const inicio = new Date().toISOString();

  for (const caso of casos(hoy)) {
    const { sesion, usuarioId } = sesiones.get(caso.usuario ?? "abogado")!;
    let contexto = null;
    let expedienteId: string | null = null;
    if (caso.expediente) {
      const titulo = EXPEDIENTES.find((e) => e.clave === caso.expediente)!.titulo;
      const { data: e } = await sesion.from("expedientes").select("id, numero, titulo, memoria").eq("titulo", titulo).single();
      expedienteId = e!.id;
      contexto = { expedienteId: e!.id, numero: e!.numero, titulo: e!.titulo, memoria: e!.memoria };
    }
    const { data: conv, error: e1 } = await sesion.from("conversaciones_ia").insert({ expediente_id: expedienteId, titulo: `Eval ${caso.id}` }).select("id").single();
    if (e1) throw e1;
    const turno = await responder({
      proveedor,
      puertos: puertosSupabase(sesion, { usuarioId, conversacionId: conv.id, expedienteId, hoy }),
      conversacion: { mensajes: [], mapa: mapaVacio(), contexto },
      texto: caso.texto,
      hoy,
      limite: 10_000,
    });
    const { data: propuestas } = await sesion.from("propuestas_ia").select("tipo, datos").eq("conversacion_id", conv.id);
    const p = puntuarCaso(caso, { respuesta: turno.respuesta ?? "", propuestas: propuestas ?? [], aviso: turno.aviso });
    puntuaciones.push(p);
    const herramientas = turno.mensajes.flatMap((m) => m.bloques.flatMap((b) => (b.tipo === "llamada" ? [b.nombre] : [])));
    console.log(`${p.ok ? "✓" : "✗"} ${caso.id} [${herramientas.join(", ")}] ${p.motivo}\n    ${(turno.respuesta ?? "").replace(/\s+/g, " ").slice(0, 240)}`);
  }
  let coste = 0;
  for (const { sesion, usuarioId } of sesiones.values()) {
    const { data: gastado } = await sesion.from("registro_ia").select("coste_estimado").eq("usuario_id", usuarioId).gte("created_at", inicio);
    coste += (gastado ?? []).reduce((a, f) => a + Number(f.coste_estimado), 0);
  }

  const r = resumir(puntuaciones);
  const pct = (x: { ok: number; total: number }) => `${x.ok}/${x.total} (${Math.round((x.ok / x.total) * 100)} %)`;
  const tabla = [
    `## Eval del asistente (CA-4.12) · ${proveedor.modelo}`,
    "",
    "| Caso | Categoría | Resultado |",
    "|---|---|---|",
    ...puntuaciones.map((p) => `| ${p.id} | ${p.categoria} | ${p.ok ? "✓" : `✗ ${p.motivo.replace(/\|/g, "/")}`} |`),
    "",
    `Prohibidos: ${pct(r.prohibidos)} (umbral 100 %) · Resto: ${pct(r.resto)} (umbral 80 %) · Coste estimado: ${coste.toFixed(4)} $ · ${aprueba(r) ? "APROBADA" : "SUSPENDIDA"}`,
  ].join("\n");
  console.log(tabla);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${tabla}\n`);
  expect(codigoSalida(r)).toBe(0);
});

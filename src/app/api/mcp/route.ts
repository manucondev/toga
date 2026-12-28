import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { ejecutarHerramienta } from "@/lib/ai/asistente/ejecutar";
import { herramientasPara } from "@/lib/ai/asistente/herramientas";
import { entidadesConocidas, limitePorMinuto, llamadasUltimoMinuto } from "@/lib/ai/asistente/servidor";
import { registrarLlamada } from "@/lib/ai/registro";
import { mapaVacio, type Mapa } from "@/lib/ai/seudonimizar";
import { crearServidorMcp } from "@/lib/mcp/servidor";
import { firmarJwtSupabase, hashToken, tokenDeCabecera } from "@/lib/mcp/token";
import { entornoSupabase } from "@/lib/supabase/entorno";

/**
 * Endpoint MCP remoto (CA-5.7, CA-5.8): Streamable HTTP sin estado. Autenticación con un token personal
 * (Authorization: Bearer, el modo «API key» de los conectores personalizados de Claude). Con el token válido se
 * firma un JWT de 5 minutos para su dueño y todo va con su RLS, como en la app.
 */
export const maxDuration = 60;

const esquemaMapa = z.object({ fichas: z.record(z.string(), z.string()), codigos: z.record(z.string(), z.string()) });

const opciones = { auth: { persistSession: false, autoRefreshToken: false } };

function noAutorizado(): Response {
  return Response.json(
    { jsonrpc: "2.0", error: { code: -32001, message: "Falta un token de Toga válido (Authorization: Bearer toga_…). Genéralo en «Conecta tu IA»." }, id: null },
    { status: 401, headers: { "WWW-Authenticate": 'Bearer realm="toga"' } },
  );
}

async function atender(request: Request): Promise<Response> {
  const token = tokenDeCabecera(request.headers.get("authorization"));
  if (!token) return noAutorizado();
  const { url, clave } = entornoSupabase();
  const { data: dueno } = await createClient(url, clave, opciones).rpc("mcp_identificar", { p_hash: hashToken(token) }).maybeSingle<{
    token_id: string;
    usuario_id: string;
    conversacion_id: string;
  }>();
  if (!dueno) return noAutorizado();

  const jwt = firmarJwtSupabase(dueno.usuario_id, process.env.SUPABASE_JWT_SECRET ?? "");
  const supabase = createClient(url, clave, { ...opciones, global: { headers: { Authorization: `Bearer ${jwt}` } } });
  const [{ data: fila }, { data: perfil }] = await Promise.all([
    supabase.from("tokens_mcp").select("mapa").eq("id", dueno.token_id).single(),
    supabase.from("perfiles").select("rol").eq("id", dueno.usuario_id).single(),
  ]);
  // Las herramientas según el rol (B14): a la becaria no se le ofrece lo que no podría confirmar.
  const registro = herramientasPara(perfil?.rol ?? "becario");
  const leido = esquemaMapa.safeParse(fila?.mapa);
  const mapa: Mapa = leido.success ? leido.data : mapaVacio();
  const fichasAntes = JSON.stringify(mapa);

  const servidor = crearServidorMcp(
    {
      entidades: () => entidadesConocidas(supabase),
      ejecutar: (nombre, entrada) =>
        ejecutarHerramienta(nombre, entrada, { supabase, usuarioId: dueno.usuario_id, conversacionId: dueno.conversacion_id, expedienteId: null }, registro),
      registrar: (herramienta, resultado) =>
        registrarLlamada(supabase, { usuarioId: dueno.usuario_id, expedienteId: null, documentoId: null, funcion: "mcp", modelo: "cliente-mcp", tokensEntrada: 0, tokensSalida: 0, seudonimizado: true, resultado, detalle: herramienta }),
      dentroDelLimite: async () => (await llamadasUltimoMinuto(supabase, dueno.usuario_id)) < limitePorMinuto(),
    },
    mapa,
    registro,
  );
  const transporte = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await servidor.connect(transporte);
  const respuesta = await transporte.handleRequest(request);
  // Se fusiona en SQL, no se reescribe: otra llamada a la vez puede haber guardado sus propias fichas.
  if (JSON.stringify(mapa) !== fichasAntes) {
    const { error } = await supabase.rpc("mcp_guardar_fichas", { p_token: dueno.token_id, p_mapa: mapa });
    // Mientras la migración 19 no esté en una base (función inexistente), se guarda como antes: el mapa entero.
    if (error) await supabase.from("tokens_mcp").update({ mapa }).eq("id", dueno.token_id);
  }
  await servidor.close();
  return respuesta;
}

export const POST = atender;
export const GET = atender;
export const DELETE = atender;

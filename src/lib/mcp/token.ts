import { createHash, createHmac, randomBytes } from "node:crypto";

/**
 * Tokens personales del servidor MCP (CA-5.8) y el JWT de Supabase con el que el endpoint actúa como su dueño.
 * El token son 32 bytes aleatorios; en la base de datos solo se guarda su SHA-256. Se muestra una vez.
 */

const FORMATO = /^toga_[A-Za-z0-9_-]{43}$/;

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function generarToken(): { token: string; hash: string; prefijo: string } {
  const token = `toga_${randomBytes(32).toString("base64url")}`;
  return { token, hash: hashToken(token), prefijo: token.slice(0, 12) };
}

/** El token de «Authorization: Bearer …» (así lo envía Claude con un conector de tipo «API key»). */
export function tokenDeCabecera(cabecera: string | null): string | null {
  const m = /^Bearer\s+(\S+)$/i.exec(cabecera ?? "");
  return m && FORMATO.test(m[1]) ? m[1] : null;
}

/**
 * JWT de 5 minutos para el dueño del token, firmado con el secreto JWT del proyecto (solo en el servidor). Con él,
 * cada consulta del MCP pasa por la RLS de ese usuario, igual que en la app (CA-5.7, CA-4.6).
 */
export function firmarJwtSupabase(usuarioId: string, secreto: string, ahora = Math.floor(Date.now() / 1000)): string {
  if (!secreto) throw new Error("Falta SUPABASE_JWT_SECRET en el servidor.");
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const datos = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: usuarioId, role: "authenticated", aud: "authenticated", iat: ahora, exp: ahora + 300 })}`;
  return `${datos}.${createHmac("sha256", secreto).update(datos).digest("base64url")}`;
}

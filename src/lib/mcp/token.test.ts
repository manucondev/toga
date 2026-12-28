import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { estadoToken, firmarJwtSupabase, generarToken, hashToken, tokenDeCabecera } from "@/lib/mcp/token";

describe("tokens MCP (CA-5.8)", () => {
  it("el_token_es_aleatorio_y_solo_se_guarda_su_hash", () => {
    const a = generarToken();
    const b = generarToken();
    expect(a.token).toMatch(/^toga_[A-Za-z0-9_-]{43}$/);
    expect(a.token).not.toBe(b.token);
    expect(a.hash).toBe(hashToken(a.token));
    expect(a.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(a.prefijo).toBe(a.token.slice(0, 12));
    expect(a.hash).not.toContain(a.token.slice(5));
  });

  it("solo_acepta_bearer_con_formato_de_token", () => {
    const { token } = generarToken();
    expect(tokenDeCabecera(`Bearer ${token}`)).toBe(token);
    expect(tokenDeCabecera(`bearer ${token}`)).toBe(token);
    expect(tokenDeCabecera(token)).toBeNull();
    expect(tokenDeCabecera("Bearer otro-token")).toBeNull();
    expect(tokenDeCabecera(null)).toBeNull();
  });
});

describe("JWT de Supabase para el dueño del token", () => {
  it("firma_hs256_de_cinco_minutos_como_authenticated", () => {
    const secreto = "secreto-de-prueba-con-al-menos-32-caracteres";
    const ahora = 1_800_000_000;
    const jwt = firmarJwtSupabase("8d0e2c1a-0000-4000-8000-000000000001", secreto, ahora);
    const [cabecera, carga, firma] = jwt.split(".");
    expect(JSON.parse(Buffer.from(cabecera, "base64url").toString())).toEqual({ alg: "HS256", typ: "JWT" });
    expect(JSON.parse(Buffer.from(carga, "base64url").toString())).toEqual({
      sub: "8d0e2c1a-0000-4000-8000-000000000001", role: "authenticated", aud: "authenticated", iat: ahora, exp: ahora + 300,
    });
    expect(firma).toBe(createHmac("sha256", secreto).update(`${cabecera}.${carga}`).digest("base64url"));
  });

  it("sin_secreto_no_firma", () => {
    expect(() => firmarJwtSupabase("x", "", 1)).toThrow();
  });
});

describe("caducidad de los tokens (M-4)", () => {
  const ahora = new Date("2026-12-28T12:00:00Z");
  it("revocado manda sobre caducado", () => {
    expect(estadoToken({ revocado_at: "2026-12-01T00:00:00Z", caduca_at: "2026-12-02T00:00:00Z" }, ahora)).toEqual({ estado: "revocado" });
  });
  it("caducado si la fecha ya ha pasado", () => {
    expect(estadoToken({ revocado_at: null, caduca_at: "2026-12-28T11:59:59Z" }, ahora)).toEqual({ estado: "caducado" });
  });
  it("activo con los días que le quedan", () => {
    expect(estadoToken({ revocado_at: null, caduca_at: "2027-03-28T12:00:00Z" }, ahora)).toEqual({ estado: "activo", dias: 90 });
  });
  it("sin la columna (antes de la migración 21) sigue activo y sin fecha", () => {
    expect(estadoToken({ revocado_at: null }, ahora)).toEqual({ estado: "activo", dias: null });
  });
});

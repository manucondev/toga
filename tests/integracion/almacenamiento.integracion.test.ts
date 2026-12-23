import { beforeAll, describe, expect, it } from "vitest";
import { ejecutarSeed } from "../../supabase/seed/seed";
import { PASSWORD_DEMO, USUARIOS_DEMO } from "../../supabase/seed/usuarios";
import { clienteAdmin, clienteAnonimo } from "./entorno";

const URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL!;

async function sesionDemo(clave: "socia" | "abogado" | "becaria") {
  const u = USUARIOS_DEMO.find((x) => x.clave === clave)!;
  const cliente = clienteAnonimo();
  const { error } = await cliente.auth.signInWithPassword({ email: u.email, password: PASSWORD_DEMO });
  if (error) throw error;
  return cliente;
}

let rutaConfidencial = "";
let rutaNormal = "";

beforeAll(async () => {
  await ejecutarSeed(clienteAdmin(), { silencioso: true });
  const admin = clienteAdmin();
  const { data: conf } = await admin.from("documentos").select("ruta, expedientes!inner(confidencial)").eq("expedientes.confidencial", true).limit(1).single();
  const { data: normal } = await admin.from("documentos").select("ruta, expedientes!inner(confidencial)").eq("expedientes.confidencial", false).limit(1).single();
  rutaConfidencial = conf!.ruta;
  rutaNormal = normal!.ruta;
}, 120_000);

describe("almacenamiento de documentos (CA-1.7, CA-9.2)", () => {
  it("bucket_privado_sin_url_publica: sin firma, el objeto no se sirve", async () => {
    const publica = await fetch(`${URL_SUPABASE}/storage/v1/object/public/documentos/${rutaNormal}`);
    expect(publica.status).toBeGreaterThanOrEqual(400);
    const sinSesion = await clienteAnonimo().storage.from("documentos").createSignedUrl(rutaNormal, 60);
    expect(sinSesion.error).not.toBeNull();
  });

  it("url_firmada_denegada_sin_permiso: la becaria no obtiene URL de un documento confidencial", async () => {
    const becaria = await sesionDemo("becaria");
    const denegada = await becaria.storage.from("documentos").createSignedUrl(rutaConfidencial, 60);
    expect(denegada.error).not.toBeNull();
    const permitida = await becaria.storage.from("documentos").createSignedUrl(rutaNormal, 60);
    expect(permitida.error).toBeNull();
    const abogado = await sesionDemo("abogado");
    const delAbogado = await abogado.storage.from("documentos").createSignedUrl(rutaConfidencial, 60);
    expect(delAbogado.error).toBeNull();
    expect((await fetch(delAbogado.data!.signedUrl)).status).toBe(200);
  });

  it("una URL firmada caducada se deniega", async () => {
    const abogado = await sesionDemo("abogado");
    const { data, error } = await abogado.storage.from("documentos").createSignedUrl(rutaNormal, 1);
    expect(error).toBeNull();
    await new Promise((r) => setTimeout(r, 2500));
    expect((await fetch(data!.signedUrl)).status).toBeGreaterThanOrEqual(400);
  });

  it("la becaria no puede subir archivos y nadie sube fuera de su despacho", async () => {
    const becaria = await sesionDemo("becaria");
    const { data: perfil } = await becaria.from("perfiles").select("despacho_id").limit(1).single();
    const subida = await becaria.storage.from("documentos").upload(`${perfil!.despacho_id}/${crypto.randomUUID()}/x.pdf`, new Uint8Array([1]), { contentType: "application/pdf" });
    expect(subida.error).not.toBeNull();
    const abogado = await sesionDemo("abogado");
    const fuera = await abogado.storage.from("documentos").upload(`${crypto.randomUUID()}/${crypto.randomUUID()}/x.pdf`, new Uint8Array([1]), { contentType: "application/pdf" });
    expect(fuera.error).not.toBeNull();
  });
});

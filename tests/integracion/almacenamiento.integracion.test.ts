import { beforeAll, describe, expect, it } from "vitest";
import { ejecutarSeed } from "../../supabase/seed/seed";
import { DESPACHO_DEMO, PASSWORD_DEMO, USUARIOS_DEMO } from "../../supabase/seed/usuarios";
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
  // Solo documentos del seed: otros tests crean documentos sin archivo en otros despachos.
  const { data: demo } = await admin.from("despachos").select("id").eq("nombre", DESPACHO_DEMO.nombre).single();
  const delSeed = () => admin.from("documentos").select("ruta, expedientes!inner(confidencial)").eq("despacho_id", demo!.id);
  const { data: conf } = await delSeed().eq("expedientes.confidencial", true).limit(1).single();
  const { data: normal } = await delSeed().eq("expedientes.confidencial", false).limit(1).single();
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

describe("documento borrado (CA-9.2, borrado lógico)", () => {
  it("documento_borrado_no_se_firma_ni_se_borra_el_archivo: ni siquiera quien lo subió", async () => {
    const abogado = await sesionDemo("abogado");
    const { data: perfil } = await abogado.from("perfiles").select("id, despacho_id").eq("id", (await abogado.auth.getUser()).data.user!.id).single();
    const { data: cliente } = await abogado.from("clientes").select("id").limit(1).single();
    const documentoId = crypto.randomUUID();
    const ruta = `${perfil!.despacho_id}/${documentoId}/borrable.pdf`;
    const bucket = abogado.storage.from("documentos");
    expect((await bucket.upload(ruta, new TextEncoder().encode("%PDF-1.4 ficticio"), { contentType: "application/pdf" })).error).toBeNull();

    const admin = clienteAdmin();
    const { error: eFila } = await admin.from("documentos").insert({
      id: documentoId, despacho_id: perfil!.despacho_id, cliente_id: cliente!.id,
      nombre: "borrable.pdf", mime: "application/pdf", tamano: 17, ruta,
    });
    expect(eFila).toBeNull();
    const { data: borrado, error: eBorrar } = await abogado.rpc("borrar", { p_tabla: "documentos", p_id: documentoId });
    expect(eBorrar).toBeNull();
    expect(borrado).toBe(true);

    const firmada = await bucket.createSignedUrl(ruta, 60);
    expect(firmada.error).not.toBeNull();
    await bucket.remove([ruta]);
    const sigue = await admin.storage.from("documentos").download(ruta);
    expect(sigue.error).toBeNull();
  });
});

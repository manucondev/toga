import { beforeAll, describe, expect, it } from "vitest";
import { HEIC_CORRUPTO } from "@/lib/documentos/fixtures";
import { tipoDeContenidoParaSubir } from "@/lib/documentos/tipo-contenido";
import { ejecutarSeed } from "../../supabase/seed/seed";
import { PASSWORD_DEMO, USUARIOS_DEMO } from "../../supabase/seed/usuarios";
import { clienteAdmin, clienteAnonimo } from "./entorno";

// CA-1.6: Windows suele dejar vacío File.type en los HEIC. El bucket solo admite los tipos permitidos, así
// que subir con "application/octet-stream" (lo que hacía el navegador) falla; con el tipo que sale de la
// extensión, entra. (Un e2e no lo reproduce: Playwright deduce el tipo por el nombre si se le pasa vacío.)
async function sesionAbogado() {
  const u = USUARIOS_DEMO.find((x) => x.clave === "abogado")!;
  const cliente = clienteAnonimo();
  const { error } = await cliente.auth.signInWithPassword({ email: u.email, password: PASSWORD_DEMO });
  if (error) throw error;
  return cliente;
}

beforeAll(async () => {
  await ejecutarSeed(clienteAdmin(), { silencioso: true });
}, 120_000);

describe("heic_sin_tipo_del_navegador_se_sube", () => {
  it("el bucket rechaza octet-stream y admite el tipo deducido de la extensión", async () => {
    const abogado = await sesionAbogado();
    const { data: perfil } = await abogado.from("perfiles").select("despacho_id").limit(1).single();
    const ruta = `${perfil!.despacho_id}/${crypto.randomUUID()}/foto-parte.heic`;
    const bucket = abogado.storage.from("documentos");

    const comoAntes = await bucket.upload(ruta, HEIC_CORRUPTO, { contentType: "application/octet-stream" });
    expect(comoAntes.error).not.toBeNull();

    const ahora = await bucket.upload(ruta, HEIC_CORRUPTO, { contentType: tipoDeContenidoParaSubir("foto-parte.heic", "") });
    expect(ahora.error).toBeNull();
    await clienteAdmin().storage.from("documentos").remove([ruta]);
  });
});

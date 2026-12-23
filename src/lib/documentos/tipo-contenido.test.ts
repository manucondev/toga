import { describe, expect, it } from "vitest";
import { tipoDeContenidoParaSubir } from "./tipo-contenido";

// CA-1.6: el navegador no siempre informa el tipo (Windows suele dejar vacío el de los HEIC) y el bucket
// solo admite los tipos permitidos; el tipo real se comprueba después por los bytes, en el servidor.
describe("tipoDeContenidoParaSubir", () => {
  it("heic_sin_tipo_del_navegador_se_sube_como_heic", () => {
    expect(tipoDeContenidoParaSubir("foto-parte.HEIC", "")).toBe("image/heic");
    expect(tipoDeContenidoParaSubir("foto.heif", "application/octet-stream")).toBe("image/heic");
  });

  it("cada_extension_admitida_tiene_su_tipo", () => {
    expect(tipoDeContenidoParaSubir("demanda.pdf", "")).toBe("application/pdf");
    expect(tipoDeContenidoParaSubir("escrito.docx", "")).toBe(
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    );
    expect(tipoDeContenidoParaSubir("dni.JPEG", "")).toBe("image/jpeg");
    expect(tipoDeContenidoParaSubir("captura.png", "")).toBe("image/png");
  });

  it("extension_no_admitida_conserva_el_tipo_del_navegador", () => {
    // El bucket y validarSubida la rechazan con su mensaje; aquí no se inventa un tipo.
    expect(tipoDeContenidoParaSubir("programa.exe", "application/x-msdownload")).toBe("application/x-msdownload");
    expect(tipoDeContenidoParaSubir("sin-extension", "")).toBe("application/octet-stream");
  });
});

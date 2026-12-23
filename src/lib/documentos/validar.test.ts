import { describe, expect, it } from "vitest";
import { validarSubida } from "@/lib/documentos/validar";
import { EJECUTABLE, HEIC_CORRUPTO, JPEG_1X1, PNG_1X1, docxConTexto, pdfConTexto } from "@/lib/documentos/fixtures";

describe("validarSubida", () => {
  it("acepta_pdf_docx_jpg_png_heic", async () => {
    expect(await validarSubida(await pdfConTexto("Demanda ficticia"), "demanda.pdf")).toEqual({ ok: true, mime: "application/pdf" });
    expect(await validarSubida(await docxConTexto("Contrato ficticio"), "contrato.docx")).toEqual({
      ok: true,
      mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
    expect(await validarSubida(JPEG_1X1, "foto.JPG")).toEqual({ ok: true, mime: "image/jpeg" });
    expect(await validarSubida(PNG_1X1, "captura.png")).toEqual({ ok: true, mime: "image/png" });
    expect(await validarSubida(HEIC_CORRUPTO, "foto.heic")).toEqual({ ok: true, mime: "image/heic" });
  });
});

describe("validarSubida: rechazos con mensaje claro", () => {
  it("rechaza_mas_de_20_mb", async () => {
    const grande = new Uint8Array(20 * 1024 * 1024 + 1);
    grande.set(await pdfConTexto("x"));
    expect(await validarSubida(grande, "enorme.pdf")).toEqual({ ok: false, motivo: "El archivo ocupa más de 20 MB." });
  });

  it("rechaza_extension_falsa: un ejecutable con nombre .pdf", async () => {
    expect(await validarSubida(EJECUTABLE, "demanda.pdf")).toEqual({
      ok: false,
      motivo: "Solo se admiten PDF, Word (DOCX), JPG, PNG y HEIC.",
    });
  });

  it("rechaza un archivo cuyo contenido no corresponde a su extensión", async () => {
    expect(await validarSubida(PNG_1X1, "demanda.pdf")).toEqual({
      ok: false,
      motivo: "El contenido del archivo no corresponde a su extensión (.pdf).",
    });
  });
});

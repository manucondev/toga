import { describe, expect, it } from "vitest";
import { extraerTexto } from "@/lib/documentos/extraer-texto";
import { JPEG_1X1, docxConTexto, pdfConTexto, pdfEscaneado } from "@/lib/documentos/fixtures";

const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

describe("extraerTexto (CA-1.8)", () => {
  it("extrae_texto_pdf_digital", async () => {
    const texto = await extraerTexto(await pdfConTexto("Sentencia ficticia sobre arrendamiento"), "application/pdf");
    expect(texto).toContain("Sentencia ficticia sobre arrendamiento");
  });

  it("extrae_texto_docx", async () => {
    const texto = await extraerTexto(await docxConTexto("Contrato de suministro ficticio con cooperativa"), DOCX);
    expect(texto).toContain("Contrato de suministro ficticio con cooperativa");
  });

  it("pdf_escaneado_queda_sin_texto", async () => {
    expect(await extraerTexto(await pdfEscaneado(), "application/pdf")).toBeNull();
  });

  it("las imágenes no tienen texto extraíble (se leerán con IA en la capa 2)", async () => {
    expect(await extraerTexto(JPEG_1X1, "image/jpeg")).toBeNull();
  });
});

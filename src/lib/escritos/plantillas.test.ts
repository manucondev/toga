import { describe, expect, it } from "vitest";
import { extraerTexto } from "@/lib/documentos/extraer-texto";
import { TIPOS_ESCRITO, esTipoEscrito, generarDocx, nombreArchivoEscrito, redactarEscrito, textoEscrito, type DatosEscrito } from "./plantillas";

const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const datos: DatosEscrito = {
  despacho: { nombre: "Despacho Ruiz & Asociados", ciudad: "Sevilla" },
  letrado: "Javier Morales",
  cliente: { nombre: "Carmen Vidal Ortiz", tipo: "fisica", documento_identidad: "12345678Z", direccion: "C/ Feria 3, Sevilla" },
  expediente: {
    numero: "2026/0007",
    titulo: "Reclamación de cantidad",
    materia: "Contratos",
    jurisdiccion: "civil",
    organo_judicial: "Juzgado de Primera Instancia nº 4 de Sevilla",
    numero_autos: "Juicio verbal 312/2026",
  },
  contrario: "Reformas Giralda, S.L.",
  senalamiento: { inicio: "2027-02-10T09:30:00Z", lugar: "Sala 3" },
  fecha: "2026-12-28",
};

describe("plantillas de escritos (CA-6.1)", () => {
  it.each(Object.keys(TIPOS_ESCRITO) as (keyof typeof TIPOS_ESCRITO)[])("%s lleva los datos del expediente y se abre como Word", async (tipo) => {
    const bytes = await generarDocx(tipo, datos);
    const texto = await extraerTexto(bytes, DOCX);
    expect(texto).toContain("Carmen Vidal Ortiz");
    expect(texto).toContain("12345678Z");
    expect(texto).toContain("Javier Morales");
    expect(texto).toContain("28 de diciembre de 2026");
    // Lo que el expediente no sabe queda como hueco visible.
    expect(texto).toContain("[nº de colegiado/a]");
  });

  it("los escritos judiciales van dirigidos al órgano y citan los autos", () => {
    for (const tipo of ["personacion", "suspension-vista"] as const) {
      const texto = textoEscrito(redactarEscrito(tipo, datos));
      expect(texto).toContain("AL JUZGADO DE PRIMERA INSTANCIA Nº 4 DE SEVILLA");
      expect(texto).toContain("Autos: Juicio verbal 312/2026");
    }
  });

  it("la suspensión usa el próximo señalamiento en hora de Madrid", () => {
    const texto = textoEscrito(redactarEscrito("suspension-vista", datos));
    expect(texto).toContain("10 de febrero de 2027, a las 10:30 horas, en Sala 3");
    expect(texto).toContain("artículo 188 de la Ley de Enjuiciamiento Civil");
  });

  it("sin órgano, autos ni señalamiento deja huecos en vez de inventar", () => {
    const sinDatos: DatosEscrito = {
      ...datos,
      expediente: { ...datos.expediente, organo_judicial: null, numero_autos: null, jurisdiccion: "social" },
      cliente: { ...datos.cliente, documento_identidad: null },
      senalamiento: null,
    };
    const texto = textoEscrito(redactarEscrito("suspension-vista", sinDatos));
    expect(texto).toContain("[ÓRGANO JUDICIAL]");
    expect(texto).toContain("Autos: [nº de autos]");
    expect(texto).toContain("[fecha y hora de la vista]");
    expect(texto).toContain("[DNI del cliente]");
    expect(texto).not.toContain("procurador"); // en lo social no hace falta procurador
    expect(texto).not.toContain("Enjuiciamiento Civil");
  });

  it("solo acepta los tres tipos y el nombre de archivo es seguro", () => {
    expect(esTipoEscrito("personacion")).toBe(true);
    expect(esTipoEscrito("toString")).toBe(false);
    expect(esTipoEscrito("../x")).toBe(false);
    expect(nombreArchivoEscrito("hoja-encargo", "2026/0007")).toBe("hoja-encargo-2026-0007.docx");
  });
});

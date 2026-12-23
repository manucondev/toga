import { describe, expect, it } from "vitest";
import { normalizarDocumentoIdentidad, validarDocumentoIdentidad } from "@/lib/dni";
import { CASOS_NORMALIZACION } from "@/lib/dni.casos";

describe("normalizarDocumentoIdentidad", () => {
  it("normaliza_puntos_guiones_espacios_minusculas", () => {
    expect(normalizarDocumentoIdentidad("12.345.678-z")).toBe("12345678Z");
    expect(normalizarDocumentoIdentidad(" x 1234567 l ")).toBe("X1234567L");
    expect(normalizarDocumentoIdentidad("b-1234567/2")).toBe("B12345672");
  });

  it.each(CASOS_NORMALIZACION)("tabla compartida con SQL: %j -> %j", (entrada, esperado) => {
    expect(normalizarDocumentoIdentidad(entrada)).toBe(esperado);
  });
});

describe("validarDocumentoIdentidad", () => {
  it("valida_letra_dni", () => {
    // 12345678 mod 23 = 14 -> Z (calculado a mano)
    expect(validarDocumentoIdentidad("12345678Z")).toEqual({ valido: true, tipo: "DNI" });
    expect(validarDocumentoIdentidad("12.345.678-z")).toEqual({ valido: true, tipo: "DNI" });
  });
});

describe("validarDocumentoIdentidad: rechazos", () => {
  it("rechaza_letra_dni_incorrecta", () => {
    expect(validarDocumentoIdentidad("12345678A")).toEqual({ valido: false, tipo: "DNI" });
    expect(validarDocumentoIdentidad("1234")).toEqual({ valido: false, tipo: null });
    expect(validarDocumentoIdentidad("")).toEqual({ valido: false, tipo: null });
  });
});

describe("validarDocumentoIdentidad: NIE", () => {
  it("valida_nie_xyz", () => {
    // X=0: 01234567 mod 23 = 19 -> L; Y=1: 11234567 mod 23 = 10 -> X (calculados a mano)
    expect(validarDocumentoIdentidad("X1234567L")).toEqual({ valido: true, tipo: "NIE" });
    expect(validarDocumentoIdentidad("y-1234567-x")).toEqual({ valido: true, tipo: "NIE" });
    expect(validarDocumentoIdentidad("X1234567T")).toEqual({ valido: false, tipo: "NIE" });
  });
});

describe("validarDocumentoIdentidad: CIF", () => {
  it("valida_cif_con_control", () => {
    // 1234567: posiciones impares 1,3,5,7 -> dobles 2,6,10,14 -> suma de cifras 2+6+1+5 = 14;
    // pares 2+4+6 = 12; total 26; control (10 - 6) % 10 = 4 -> dígito 4 o letra "JABCDEFGHI"[4] = D
    expect(validarDocumentoIdentidad("B12345674")).toEqual({ valido: true, tipo: "CIF" });
    expect(validarDocumentoIdentidad("Q1234567D")).toEqual({ valido: true, tipo: "CIF" }); // Q exige letra
    expect(validarDocumentoIdentidad("B12345675")).toEqual({ valido: false, tipo: "CIF" });
    expect(validarDocumentoIdentidad("A1234567D")).toEqual({ valido: false, tipo: "CIF" }); // A exige dígito
    expect(validarDocumentoIdentidad("Q12345674")).toEqual({ valido: false, tipo: "CIF" }); // Q exige letra
  });
});

import { describe, expect, it } from "vitest";
import { esquemaCliente } from "@/lib/esquemas/cliente";

const valido = { tipo: "fisica", nombre: "Lucía Prueba Ficticia" };

function errores(datos: unknown) {
  const r = esquemaCliente.safeParse(datos);
  return r.success ? {} : Object.fromEntries(r.error.issues.map((i) => [i.path.join("."), i.message]));
}

describe("esquemaCliente", () => {
  it("esquema_cliente_exige_nombre", () => {
    expect(errores({ ...valido, nombre: "   " })).toEqual({ nombre: "Escribe el nombre o la razón social." });
  });
});

describe("esquemaCliente: documento de identidad", () => {
  it("esquema_cliente_rechaza_dni_invalido", () => {
    expect(errores({ ...valido, documento_identidad: "12345678A" })).toEqual({
      documento_identidad: "El DNI, NIE o CIF no es válido: revisa los números y la letra.",
    });
  });

  it("acepta un DNI escrito de cualquier forma y lo guarda normalizado; vacío es opcional", () => {
    const r = esquemaCliente.parse({ ...valido, documento_identidad: "12.345.678-z" });
    expect(r.documento_identidad).toBe("12345678Z");
    expect(esquemaCliente.parse({ ...valido, documento_identidad: "" }).documento_identidad).toBeUndefined();
  });
});

describe("esquemaCliente: contacto", () => {
  it("esquema_cliente_email_opcional_valido", () => {
    expect(errores({ ...valido, email: "no-es-un-email" })).toEqual({ email: "El email no tiene un formato válido." });
    expect(errores({ ...valido, email: "" })).toEqual({});
    expect(esquemaCliente.parse({ ...valido, email: " lucia@correo-ficticio.test " }).email).toBe("lucia@correo-ficticio.test");
  });

  it("teléfono, dirección y notas son opcionales y se guardan sin espacios sobrantes", () => {
    const r = esquemaCliente.parse({ ...valido, telefono: " 600 000 000 ", direccion: "", notas: "  Llamar por la tarde " });
    expect(r).toMatchObject({ telefono: "600 000 000", notas: "Llamar por la tarde" });
    expect(r.direccion).toBeUndefined();
  });
});

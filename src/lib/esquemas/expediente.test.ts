import { describe, expect, it } from "vitest";
import { esquemaExpediente } from "@/lib/esquemas/expediente";

const CLIENTE = "5b1f0e0a-1c2d-4e3f-8a9b-0c1d2e3f4a5b";
const valido = { cliente_id: CLIENTE, titulo: "Reclamación de cantidad", materia: "Civil", jurisdiccion: "civil" };

function errores(datos: unknown) {
  const r = esquemaExpediente.safeParse(datos);
  return r.success ? {} : Object.fromEntries(r.error.issues.map((i) => [i.path.join("."), i.message]));
}

describe("esquemaExpediente", () => {
  it("exige cliente, título, materia y una jurisdicción conocida, con mensajes claros", () => {
    expect(errores({})).toEqual({
      cliente_id: "Elige el cliente del expediente.",
      titulo: "Escribe un título que identifique el asunto.",
      materia: "Indica la materia (por ejemplo, Despido o Familia).",
      jurisdiccion: "Elige la jurisdicción.",
    });
    expect(errores({ ...valido, jurisdiccion: "marciana" })).toEqual({ jurisdiccion: "Elige la jurisdicción." });
  });
});

describe("esquemaExpediente: campos opcionales y valores por defecto", () => {
  it("estado por defecto abierto, confidencial como casilla, órgano y autos opcionales", () => {
    const r = esquemaExpediente.parse({ ...valido, organo_judicial: "", numero_autos: " 123/2026 " });
    expect(r).toMatchObject({ estado: "abierto", confidencial: false, numero_autos: "123/2026" });
    expect(r.organo_judicial).toBeUndefined();
    expect(esquemaExpediente.parse({ ...valido, confidencial: "on" }).confidencial).toBe(true);
  });

  it("rechaza un estado desconocido y un responsable que no es un id", () => {
    expect(errores({ ...valido, estado: "archivado", responsable_id: "Ana" })).toEqual({
      estado: "Elige un estado de la lista.",
      responsable_id: "Elige un responsable de la lista.",
    });
  });
});

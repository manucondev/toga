import { describe, expect, it, vi } from "vitest";

// Si la validación dejara pasar los datos, la acción llegaría a Supabase: el doble lo detecta.
const crearClienteServidor = vi.fn(async () => {
  throw new Error("no debería llegar a la base de datos con datos inválidos");
});
vi.mock("@/lib/supabase/servidor", () => ({ crearClienteServidor }));

const { guardarCliente } = await import("./acciones");

function formulario(campos: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.set(k, v);
  return f;
}

describe("server_action_revalida_con_el_mismo_esquema", () => {
  it("una petición que salta el formulario con datos inválidos falla sin tocar la base de datos", async () => {
    const r = await guardarCliente({ errores: {} }, formulario({ tipo: "fisica", nombre: "", documento_identidad: "12345678A" }));
    expect(r.errores).toEqual({
      nombre: "Escribe el nombre o la razón social.",
      documento_identidad: "El DNI, NIE o CIF no es válido: revisa los números y la letra.",
    });
    expect(crearClienteServidor).not.toHaveBeenCalled();
  });

  it("un tipo de cliente que no existe también se rechaza", async () => {
    const r = await guardarCliente({ errores: {} }, formulario({ tipo: "marciano", nombre: "X" }));
    expect(Object.keys(r.errores)).toEqual(["tipo"]);
    expect(crearClienteServidor).not.toHaveBeenCalled();
  });
});

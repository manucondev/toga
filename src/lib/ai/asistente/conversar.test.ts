import { describe, expect, it } from "vitest";
import { LIMITE_DIARIO, limiteDiario, responder, type Puertos } from "@/lib/ai/asistente/conversar";
import type { PeticionChat, Proveedor, RespuestaChat } from "@/lib/ai/proveedor";
import { mapaVacio, type Entidad } from "@/lib/ai/seudonimizar";

/** Datos ficticios. */
const ENTIDADES: Entidad[] = [
  { tipo: "CLIENTE", valor: "Elena Popescu" },
  { tipo: "DNI", valor: "X9900123A" },
  { tipo: "EMAIL", valor: "elena.popescu@correo.test" },
  { tipo: "TELEFONO", valor: "612 345 678" },
  { tipo: "CONTRARIO", valor: "Construcciones Guadalquivir, S.L." },
];
const DATOS = ["Elena", "Popescu", "X9900123A", "elena.popescu@correo.test", "612 345 678", "Guadalquivir"];

/** Proveedor de prueba sobre la interfaz real: responde según un guion y guarda cada petición. */
function proveedorGuion(guion: Array<(p: PeticionChat) => RespuestaChat["bloques"]>) {
  const peticiones: PeticionChat[] = [];
  const proveedor: Proveedor = {
    nombre: "simulado",
    modelo: "guion",
    leer: () => Promise.reject(new Error("no se usa")),
    async conversar(p) {
      peticiones.push(structuredClone(p));
      const paso = guion[Math.min(peticiones.length - 1, guion.length - 1)];
      const bloques = paso(p);
      return { bloques, parada: bloques.some((b) => b.tipo === "llamada") ? "herramientas" : "fin", modelo: "guion", tokensEntrada: 10, tokensSalida: 5 };
    },
  };
  return { proveedor, peticiones };
}

function puertos(opciones: { llamadasHoy?: number; resultado?: string } = {}) {
  const ejecutadas: Array<{ nombre: string; entrada: unknown }> = [];
  const registradas: unknown[] = [];
  const p: Puertos = {
    llamadasHoy: async () => opciones.llamadasHoy ?? 0,
    entidades: async () => ENTIDADES,
    registrar: async (f) => void registradas.push(f),
    ejecutar: async (nombre, entrada) => {
      ejecutadas.push({ nombre, entrada });
      return { esError: false, contenido: opciones.resultado ?? JSON.stringify({ cliente: "Elena Popescu", dni: "X9900123A", email: "elena.popescu@correo.test", telefono: "612 345 678", contrario: "Construcciones Guadalquivir, S.L." }) };
    },
  };
  return { p, ejecutadas, registradas };
}

const fichaDe = (p: PeticionChat, tipo: string) => JSON.stringify(p.mensajes).match(new RegExp(`\\[${tipo}_[0-9A-F]{4}\\]`))?.[0];
const conversacionNueva = () => ({ mensajes: [], mapa: mapaVacio(), contexto: { expedienteId: "e1", numero: "2026/0012", titulo: "Arraigo", memoria: "Clienta: Elena Popescu (X9900123A). Contrario: Construcciones Guadalquivir, S.L." } });

describe("responder (CA-4.8, CA-7.5)", () => {
  it("la_peticion_al_modelo_no_lleva_datos_conocidos", async () => {
    const { proveedor, peticiones } = proveedorGuion([
      (p) => [{ tipo: "llamada", id: "t1", nombre: "buscar", entrada: { texto: fichaDe(p, "CLIENTE") } }],
      (p) => [{ tipo: "texto", texto: `La clienta es ${fichaDe(p, "CLIENTE")}, con DNI ${fichaDe(p, "DNI")}.` }],
    ]);
    const { p } = puertos();
    const r = await responder({ proveedor, puertos: p, conversacion: conversacionNueva(), texto: "¿Qué sabes de Elena Popescu, teléfono 612 345 678?", hoy: "2026-12-27" });

    expect(peticiones).toHaveLength(2);
    const enviado = JSON.stringify(peticiones);
    for (const dato of DATOS) expect(enviado).not.toContain(dato);
    // La respuesta se muestra con los datos reales.
    expect(r.respuesta).toBe("La clienta es Elena Popescu, con DNI X9900123A.");
  });

  it("los_argumentos_se_restauran_antes_de_ejecutar", async () => {
    const { proveedor } = proveedorGuion([
      (p) => [{ tipo: "llamada", id: "t1", nombre: "buscar", entrada: { texto: fichaDe(p, "CLIENTE") } }],
      () => [{ tipo: "texto", texto: "Hecho." }],
    ]);
    const { p, ejecutadas } = puertos();
    await responder({ proveedor, puertos: p, conversacion: conversacionNueva(), texto: "Busca a Elena Popescu", hoy: "2026-12-27" });
    expect(ejecutadas).toEqual([{ nombre: "buscar", entrada: { texto: "Elena Popescu" } }]);
  });

  it("fichas_estables_en_la_conversacion", async () => {
    const { proveedor, peticiones } = proveedorGuion([() => [{ tipo: "texto", texto: "Entendido." }]]);
    const { p } = puertos();
    const r1 = await responder({ proveedor, puertos: p, conversacion: conversacionNueva(), texto: "Hablemos de Elena Popescu", hoy: "2026-12-27" });
    const ficha1 = fichaDe(peticiones[0], "CLIENTE");
    await responder({ proveedor, puertos: p, conversacion: { ...conversacionNueva(), mensajes: r1.mensajes, mapa: r1.mapa }, texto: "¿Y Elena Popescu tiene plazos?", hoy: "2026-12-27" });
    const ultimoMensaje = JSON.stringify(peticiones[1].mensajes.at(-1));
    expect(ficha1).toBeDefined();
    expect(ultimoMensaje).toContain(ficha1);
  });

  it("cada_llamada_queda_registrada_y_seudonimizada (CA-4.10, CA-7.6)", async () => {
    const { proveedor } = proveedorGuion([
      () => [{ tipo: "llamada", id: "t1", nombre: "listar_plazos", entrada: {} }],
      () => [{ tipo: "texto", texto: "No hay plazos." }],
    ]);
    const { p, registradas } = puertos();
    await responder({ proveedor, puertos: p, conversacion: conversacionNueva(), texto: "¿Plazos?", hoy: "2026-12-27" });
    expect(registradas).toHaveLength(2);
    expect(registradas).toEqual(expect.arrayContaining([expect.objectContaining({ seudonimizado: true, resultado: "ok", expedienteId: "e1" })]));
  });
});

describe("resultados con caracteres que JSON escapa (CA-4.8)", () => {
  it("dato_con_salto_de_linea_o_comillas_no_llega_al_modelo", async () => {
    const entidades: Entidad[] = [
      { tipo: "DIRECCION", valor: "Calle Feria 12, 2.º B\n41003 Sevilla" },
      { tipo: "CLIENTE", valor: 'Bar "La Giralda", S.L.' },
    ];
    const { proveedor, peticiones } = proveedorGuion([
      () => [{ tipo: "llamada", id: "t1", nombre: "leer_expediente", entrada: {} }],
      () => [{ tipo: "texto", texto: "Listo." }],
    ]);
    const { p } = puertos({ resultado: JSON.stringify({ direccion: "Calle Feria 12, 2.º B\n41003 Sevilla", cliente: 'Bar "La Giralda", S.L.' }) });
    p.entidades = async () => entidades;
    await responder({ proveedor, puertos: p, conversacion: { mensajes: [], mapa: mapaVacio(), contexto: null }, texto: "Hola", hoy: "2026-12-27" });
    const enviado = JSON.stringify(peticiones);
    for (const d of ["Feria", "41003", "Giralda"]) expect(enviado).not.toContain(d);
  });
});

describe("límites (CA-4.11)", () => {
  it("limite_diario_corta_antes_de_llamar", async () => {
    const { proveedor, peticiones } = proveedorGuion([() => [{ tipo: "texto", texto: "no debería llegar" }]]);
    const { p } = puertos({ llamadasHoy: LIMITE_DIARIO });
    const r = await responder({ proveedor, puertos: p, conversacion: conversacionNueva(), texto: "Hola", hoy: "2026-12-27" });
    expect(peticiones).toHaveLength(0);
    expect(r.aviso).toMatch(/límite de 30/);
  });

  it("el_limite_tambien_corta_a_mitad_de_respuesta", async () => {
    const { proveedor, peticiones } = proveedorGuion([() => [{ tipo: "llamada", id: "t", nombre: "listar_plazos", entrada: {} }]]);
    const { p } = puertos({ llamadasHoy: LIMITE_DIARIO - 1 });
    const r = await responder({ proveedor, puertos: p, conversacion: conversacionNueva(), texto: "Hola", hoy: "2026-12-27" });
    expect(peticiones).toHaveLength(1);
    expect(r.aviso).toMatch(/límite/);
  });

  it("el_limite_es_configurable", async () => {
    expect(limiteDiario({})).toBe(30);
    expect(limiteDiario({ TOGA_LIMITE_IA_DIARIO: "5" })).toBe(5);
    expect(limiteDiario({ TOGA_LIMITE_IA_DIARIO: "-1" })).toBe(30);
    expect(limiteDiario({ TOGA_LIMITE_IA_DIARIO: "muchas" })).toBe(30);
    const { proveedor, peticiones } = proveedorGuion([() => [{ tipo: "texto", texto: "no debería llegar" }]]);
    const { p } = puertos({ llamadasHoy: 5 });
    const r = await responder({ proveedor, puertos: p, conversacion: conversacionNueva(), texto: "Hola", hoy: "2026-12-27", limite: 5 });
    expect(peticiones).toHaveLength(0);
    expect(r.aviso).toMatch(/límite de 5/);
  });

  it("bucle_acotado_por_mensaje", async () => {
    const { proveedor, peticiones } = proveedorGuion([() => [{ tipo: "llamada", id: "t", nombre: "listar_plazos", entrada: {} }]]);
    const { p } = puertos();
    const r = await responder({ proveedor, puertos: p, conversacion: conversacionNueva(), texto: "Hola", hoy: "2026-12-27" });
    expect(peticiones).toHaveLength(6);
    expect(r.aviso).toMatch(/demasiados pasos/);
  });
});

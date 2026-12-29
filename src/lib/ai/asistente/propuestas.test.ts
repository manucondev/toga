import { describe, expect, it } from "vitest";
import { resolverPropuesta } from "@/lib/ai/asistente/propuestas";

/**
 * Doble con estado de las dos tablas que toca confirmar un evento: propuestas_ia (con la regla de «solo una
 * petición pasa de pendiente a confirmada») y eventos. La RLS y el trigger de inmutabilidad se prueban contra
 * Postgres (supabase/tests/asistente.test.sql y tests/integracion/asistente.integracion.test.ts).
 */
function baseDeDatos(propuesta: Record<string, unknown>, eventos: Array<Record<string, unknown>> = []) {
  const tablas: Record<string, Array<Record<string, unknown>>> = { propuestas_ia: [{ estado: "pendiente", resultado: null, ...propuesta }], eventos };
  const escrituras: Array<{ tabla: string; op: string; datos: unknown }> = [];
  const supabase = {
    from(tabla: string) {
      const filtros: Array<[string, unknown]> = [];
      let op: "select" | "insert" | "update" = "select";
      let datos: Record<string, unknown> = {};
      const casa = (f: Record<string, unknown>) => filtros.every(([c, v]) => (v === null ? f[c] == null : f[c] === v));
      const ejecutar = async (uno: boolean) => {
        const filas = tablas[tabla];
        if (op === "insert") {
          escrituras.push({ tabla, op, datos });
          filas.push({ id: `nuevo-${filas.length}`, ...datos });
          return { data: null, error: null };
        }
        const elegidas = filas.filter(casa);
        if (op === "update") {
          escrituras.push({ tabla, op, datos });
          for (const f of elegidas) Object.assign(f, datos);
        }
        return { data: uno ? (elegidas[0] ?? null) : elegidas, error: null };
      };
      const b = {
        select: () => b,
        eq: (c: string, v: unknown) => (filtros.push([c, v]), b),
        is: (c: string, v: unknown) => (filtros.push([c, v]), b),
        insert: (d: Record<string, unknown>) => ((op = "insert"), (datos = d), b),
        update: (d: Record<string, unknown>) => ((op = "update"), (datos = d), b),
        maybeSingle: () => ejecutar(true),
        then: (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) => ejecutar(false).then(ok, ko),
      };
      return b;
    },
  };
  return { supabase: supabase as never, tablas, escrituras };
}

const EXP = "0b9c0d6e-2a3b-4c5d-8e9f-0a1b2c3d4e5f";
const EVENTO = "1c2d3e4f-5a6b-4c7d-8e9f-0a1b2c3d4e5f";
const crear = {
  id: "p1", conversacion_id: "c1", expediente_id: EXP, tipo: "evento",
  datos: { accion: "crear", expediente_id: EXP, tipo: "senalamiento", titulo: "Vista oral", fecha: "2099-02-16", hora: "10:00", fecha_dicha: "el 16 de febrero de 2099 a las diez" },
};
const mover = (inicioAnterior: string) => ({
  id: "p2", conversacion_id: "c1", expediente_id: EXP, tipo: "evento",
  datos: { accion: "mover", evento_id: EVENTO, expediente_id: EXP, tipo: "senalamiento", titulo: "Vista oral", fecha: "2099-02-16", hora: "10:00", fecha_dicha: "el 16 de febrero de 2099 a las diez", inicio_anterior: inicioAnterior },
});
const eventoActual = () => ({ id: EVENTO, expediente_id: EXP, inicio: "2099-01-20T09:00:00+00:00", fin: "2099-01-20T11:00:00+00:00", deleted_at: null });

describe("confirmar un evento propuesto (CA-6.38, CA-6.39)", () => {
  it("descartar_no_escribe_en_la_agenda", async () => {
    const db = baseDeDatos(crear);
    expect(await resolverPropuesta(db.supabase, "u1", "p1", "descartar")).toMatchObject({ ok: true });
    expect(db.escrituras.filter((e) => e.tabla === "eventos")).toEqual([]);
    expect(db.tablas.propuestas_ia[0].estado).toBe("descartada");
  });

  it("confirmar_crea_el_señalamiento_en_hora_de_madrid_una_sola_vez", async () => {
    const db = baseDeDatos(crear);
    const r = await resolverPropuesta(db.supabase, "u1", "p1", "confirmar");
    expect(r).toMatchObject({ ok: true, mensaje: "Señalamiento en la agenda: lunes 16 de febrero de 2099, a las 10:00." });
    expect(db.tablas.eventos).toEqual([expect.objectContaining({ tipo: "senalamiento", titulo: "Vista oral", inicio: "2099-02-16T10:00:00+01:00", expediente_id: EXP })]);
    // El segundo clic no crea otro.
    expect(await resolverPropuesta(db.supabase, "u1", "p1", "confirmar")).toMatchObject({ ok: false });
    expect(db.tablas.eventos).toHaveLength(1);
  });

  it("mover_cambia_la_fecha_y_conserva_la_duracion", async () => {
    const db = baseDeDatos(mover("2099-01-20T10:00:00+01:00"), [eventoActual()]);
    expect(await resolverPropuesta(db.supabase, "u1", "p2", "confirmar")).toMatchObject({ ok: true, mensaje: "Señalamiento movido al lunes 16 de febrero de 2099, a las 10:00." });
    expect(db.tablas.eventos[0]).toMatchObject({ inicio: "2099-02-16T10:00:00+01:00", fin: "2099-02-16T11:00:00.000Z" });
  });

  it("mover_no_pisa_un_evento_que_ha_cambiado_desde_la_propuesta", async () => {
    const db = baseDeDatos(mover("2099-01-19T10:00:00+01:00"), [eventoActual()]);
    const r = await resolverPropuesta(db.supabase, "u1", "p2", "confirmar");
    expect(r).toMatchObject({ ok: false });
    expect(db.tablas.eventos[0].inicio).toBe("2099-01-20T09:00:00+00:00");
    // Vuelve a pendiente: el usuario puede descartarla.
    expect(db.tablas.propuestas_ia[0].estado).toBe("pendiente");
  });

  it("mover_no_toca_un_evento_que_ya_es_de_otro_expediente", async () => {
    const OTRO = "2d3e4f5a-6b7c-4d8e-9f0a-1b2c3d4e5f6a";
    const db = baseDeDatos(mover("2099-01-20T10:00:00+01:00"), [{ ...eventoActual(), expediente_id: OTRO }]);
    const r = await resolverPropuesta(db.supabase, "u1", "p2", "confirmar");
    expect(r).toMatchObject({ ok: false, motivo: "El evento ha cambiado desde que se propuso: revisa la agenda y descarta esta propuesta." });
    expect(db.tablas.eventos[0].inicio).toBe("2099-01-20T09:00:00+00:00");
    expect(db.tablas.propuestas_ia[0].estado).toBe("pendiente");
  });

  it("una_propuesta_alterada_que_no_valida_no_se_confirma", async () => {
    const db = baseDeDatos({ ...crear, datos: { ...crear.datos, hora: "25:00" } });
    expect(await resolverPropuesta(db.supabase, "u1", "p1", "confirmar")).toMatchObject({ ok: false, motivo: "La propuesta no es válida." });
    expect(db.tablas.eventos).toEqual([]);
  });
});

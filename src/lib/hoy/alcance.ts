import type { Recuento } from "./agrupar";
import { textoVencidos } from "./agrupar";

/**
 * «Míos / Despacho» en Hoy y en la Agenda (B13). Javier quiere ver lo suyo; Ana, como socia, todo el despacho.
 * Lo «mío»: lo que tengo de responsable, lo de los expedientes que llevo y lo que he creado yo (citas sin
 * expediente). El alcance va en la URL (?ver=), así se puede enlazar y volver atrás.
 */
export type Alcance = "mios" | "despacho";

export function alcanceDe(rol: string, param: unknown): Alcance {
  if (param === "mios" || param === "despacho") return param;
  return rol === "socio" ? "despacho" : "mios";
}

export function esMio(x: { responsableId?: string | null; expedienteResponsableId?: string | null; creadoPor?: string | null }, usuarioId: string): boolean {
  return [x.responsableId, x.expedienteResponsableId, x.creadoPor].includes(usuarioId);
}

const contar = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/** La frase del recuento, diciendo de quién es cada cosa (para lectores de pantalla y la ayuda de las tarjetas). */
export function fraseAlcance(r: Recuento, alcance: Alcance): string {
  const mios = alcance === "mios";
  const partes = [
    textoVencidos(r),
    r.plazosSemana && contar(r.plazosSemana, mios ? "plazo tuyo esta semana" : "plazo del despacho esta semana", mios ? "plazos tuyos esta semana" : "plazos del despacho esta semana"),
    r.senalamientosSemana && contar(r.senalamientosSemana, mios ? "señalamiento tuyo" : "señalamiento del despacho", mios ? "señalamientos tuyos" : "señalamientos del despacho"),
    r.tareas && contar(r.tareas, mios ? "tarea tuya" : "tarea del despacho", mios ? "tareas tuyas" : "tareas del despacho"),
  ].filter((p): p is string => Boolean(p));
  if (partes.length === 0) return mios ? "Nada tuyo vence esta semana." : "Nada del despacho vence esta semana.";
  const ultima = partes.pop()!;
  return `${partes.length ? `${partes.join(", ")} y ` : ""}${ultima}.`;
}

export function etiquetas(alcance: Alcance) {
  return alcance === "mios"
    ? { plazos: "Plazos tuyos esta semana", senalamientos: "Señalamientos tuyos", tareas: "Tareas tuyas" }
    : { plazos: "Plazos del despacho esta semana", senalamientos: "Señalamientos del despacho", tareas: "Tareas del despacho" };
}

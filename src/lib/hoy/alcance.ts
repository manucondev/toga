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

/**
 * Las tarjetas de Hoy: qué se cuenta y, debajo, de quién. Van en dos líneas cortas porque en el móvil cada tarjeta
 * mide un tercio de la pantalla y una sola línea larga («Plazos del despacho esta semana») se cortaba.
 */
export function etiquetas(alcance: Alcance) {
  const mios = alcance === "mios";
  return {
    plazos: { que: "Plazos", de: mios ? "tuyos" : "del despacho", semana: true, completa: mios ? "plazos tuyos esta semana" : "plazos del despacho esta semana", uno: mios ? "plazo tuyo esta semana" : "plazo del despacho esta semana" },
    senalamientos: { que: "Señala\u00ADmientos" /* guion blando: en el móvil parte «Señala-mientos», no «Señalamiento-s» */, de: mios ? "tuyos" : "del despacho", semana: true, completa: mios ? "señalamientos tuyos esta semana" : "señalamientos del despacho esta semana", uno: mios ? "señalamiento tuyo esta semana" : "señalamiento del despacho esta semana" },
    tareas: { que: "Tareas", de: mios ? "tuyas" : "del despacho", semana: false, completa: mios ? "tareas tuyas pendientes" : "tareas del despacho pendientes", uno: mios ? "tarea tuya pendiente" : "tarea del despacho pendiente" },
  };
}

import { esFechaValida, instanteMadrid, sumarDias } from "@/lib/agenda/fechas";
import { fechaLegible } from "@/lib/plazos/calcular";

/**
 * Fechas de un dictado («Salgo del juzgado», CA-6.36 y siguientes). El modelo convierte «el 15 de febrero a las
 * diez» en ISO, pero no se le cree: con la fecha llega lo que dijo el abogado (`texto`) y aquí se comprueba que la
 * ISO encaja con eso, en hora de Madrid y respecto a hoy. Se rechaza lo pasado, lo que no dice un día concreto
 * («la semana que viene») y lo que no cuadra (día, mes, año, día de la semana u hora distintos de lo dicho).
 * Los motivos van al modelo, que debe preguntar al usuario en vez de inventar.
 */

export type ResultadoFecha = { ok: true } | { ok: false; motivo: string };

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const DIAS_SEMANA = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];
const HORAS: Record<string, number> = { una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12 };
const UNIDADES = ["", "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez", "once", "doce", "trece", "catorce", "quince", "dieciseis", "diecisiete", "dieciocho", "diecinueve", "veinte", "veintiuno", "veintidos", "veintitres", "veinticuatro", "veinticinco", "veintiseis", "veintisiete", "veintiocho", "veintinueve", "treinta"];
const DIAS_EN_LETRA: Record<string, number> = { primero: 1, ...Object.fromEntries(UNIDADES.map((p, i) => [p, i]).filter(([p]) => p)), "treinta y uno": 31 };

const MAX_DIAS_ADELANTE = 730;
const normalizar = (t: string) => t.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/\s+/g, " ").trim();
const no = (motivo: string): ResultadoFecha => ({ ok: false, motivo });

function partes(fecha: string) {
  const [a, m, d] = fecha.split("-").map(Number);
  return { a, m, d, semana: new Date(Date.UTC(a, m - 1, d)).getUTCDay() };
}

/** Fecha de calendario real (el 30 de febrero no existe aunque tenga buena forma). */
function existe(fecha: string): boolean {
  if (!esFechaValida(fecha)) return false;
  const { a, m, d } = partes(fecha);
  const f = new Date(Date.UTC(a, m - 1, d));
  return f.getUTCFullYear() === a && f.getUTCMonth() === m - 1 && f.getUTCDate() === d;
}

/** Primer día desde `hoy` (incluido) que cumple la condición, como mucho dentro de `max` días. */
function proximo(hoy: string, cumple: (f: string) => boolean, max = 400, desde = 0): string | null {
  for (let i = desde; i <= max; i++) {
    const f = sumarDias(hoy, i);
    if (cumple(f)) return f;
  }
  return null;
}

type Hora = { h: number; min: number };

/** «a las diez», «a la una y media», «a las 9:45», «a las 10h», «a las once menos cuarto». */
function extraerHora(t: string): { hora: Hora | null; resto: string } {
  const re = /\ba las? (\d{1,2}|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)(?:(?:[:.]|h ?)(\d{2})| y (media|cuarto)| menos cuarto|h\b)?/;
  const m = re.exec(t);
  if (!m) return { hora: null, resto: t };
  let h = /^\d+$/.test(m[1]) ? Number(m[1]) : HORAS[m[1]];
  let min = m[2] ? Number(m[2]) : m[3] === "media" ? 30 : m[3] === "cuarto" ? 15 : 0;
  if (m[0].endsWith("menos cuarto")) {
    h = (h + 23) % 24;
    min = 45;
  }
  return { hora: { h, min }, resto: t.replace(m[0], " ") };
}

export function validarFechaDictada(o: { fecha: string; hora?: string; texto: string; hoy: string; exigirHora?: boolean; ahora?: Date }): ResultadoFecha {
  const dicho = o.texto.trim();
  if (!existe(o.fecha)) return no(`la fecha ${o.fecha} no existe.`);
  if (o.hora !== undefined && !/^([01]\d|2[0-3]):[0-5]\d$/.test(o.hora)) return no(`la hora ${o.hora} no es válida (HH:MM).`);
  if (o.fecha < o.hoy) return no(`la fecha ${o.fecha} ya ha pasado (hoy es ${o.hoy}). Pregunta al usuario la fecha correcta.`);
  if (o.fecha > sumarDias(o.hoy, MAX_DIAS_ADELANTE)) return no(`la fecha ${o.fecha} está a más de dos años vista: confírmala con el usuario.`);
  if (o.hora && o.fecha === o.hoy && new Date(instanteMadrid(o.fecha, o.hora)) <= (o.ahora ?? new Date())) {
    return no(`hoy a las ${o.hora} ya ha pasado.`);
  }

  const { hora: horaDicha, resto } = extraerHora(normalizar(dicho));
  const ambigua = no(`fecha ambigua: «${dicho}» no dice un día concreto. Pregunta al usuario el día exacto y no propongas nada con esa fecha.`);

  // Hora: si hace falta (un señalamiento), tiene que estar dicha; si se dijo, tiene que ser la misma.
  if (o.exigirHora && !horaDicha) return no(`falta la hora: «${dicho}» no dice a qué hora. Pregúntasela al usuario.`);
  if (horaDicha && o.hora) {
    const [h, min] = o.hora.split(":").map(Number);
    if (h % 12 !== horaDicha.h % 12 || min !== horaDicha.min) {
      return no(`la hora ${o.hora} no es la dicha en «${dicho}».`);
    }
  }

  // Lo que no es un día: números de expediente (2026/0007) y años.
  const sinExpedientes = resto.replace(/\b\d+\/\d+\b/g, " ");
  const anios = [...sinExpedientes.matchAll(/\b(20\d{2})\b/g)].map((m) => Number(m[1]));
  const t = ` ${sinExpedientes.replace(/\b\d{3,}\b/g, " ")} `;
  const f = partes(o.fecha);

  const relativo = /\bpasado manana\b/.test(t) ? sumarDias(o.hoy, 2) : /\bmanana\b/.test(t) ? sumarDias(o.hoy, 1) : /\bhoy\b/.test(t) ? o.hoy : null;
  const meses = MESES.filter((m) => new RegExp(`\\b${m}\\b`).test(t)).map((m) => MESES.indexOf(m) + 1);
  const semana = DIAS_SEMANA.filter((d) => new RegExp(`\\b${d}\\b`).test(t)).map((d) => DIAS_SEMANA.indexOf(d));
  const dias = new Set<number>();
  for (const m of t.matchAll(/\b(\d{1,2})\b/g)) if (Number(m[1]) >= 1 && Number(m[1]) <= 31) dias.add(Number(m[1]));
  for (const [palabra, n] of Object.entries(DIAS_EN_LETRA).sort((x, y) => y[0].length - x[0].length)) {
    if (new RegExp(`\\b(?:el|dia|del) ${palabra}\\b`).test(t)) dias.add(n);
  }

  if (relativo) return relativo === o.fecha ? { ok: true } : no(`«${dicho}» es el ${relativo}, no el ${o.fecha}.`);
  if (dias.size > 1 || meses.length > 1 || semana.length > 1 || anios.length > 1) {
    return no(`«${dicho}» tiene más de una fecha: da solo las palabras de esta fecha.`);
  }
  if (dias.size === 0 && semana.length === 0) return ambigua;

  const noCuadra = no(`la fecha ${o.fecha} no es la dicha en «${dicho}».`);
  const [dia] = [...dias];
  if (dia !== undefined && f.d !== dia) return noCuadra;
  if (meses.length && f.m !== meses[0]) return noCuadra;
  if (anios.length && f.a !== anios[0]) return noCuadra;
  if (semana.length && f.semana !== semana[0]) return noCuadra;

  // Sin año, la próxima vez que llega esa fecha; sin mes, el próximo día con ese número; solo el día de la
  // semana («el viernes»), el de los próximos siete días.
  if (!anios.length) {
    const esperado =
      dia === undefined
        ? proximo(o.hoy, (x) => partes(x).semana === semana[0], 7, 1)
        : proximo(o.hoy, (x) => partes(x).d === dia && (!meses.length || partes(x).m === meses[0]) && (!semana.length || partes(x).semana === semana[0]));
    if (esperado !== o.fecha) return noCuadra;
  }
  return { ok: true };
}

/** «lunes 15 de febrero de 2027, a las 10:00». */
export function fechaHoraLegible(fecha: string, hora?: string): string {
  return hora ? `${fechaLegible(fecha)}, a las ${hora}` : fechaLegible(fecha);
}

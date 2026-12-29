/** Fechas de calendario (AAAA-MM-DD) en la zona del despacho. */

export function hoyMadrid(ahora = new Date()): string {
  return ahora.toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
}

export function sumarDias(fecha: string, dias: number): string {
  const [a, m, d] = fecha.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

/** Lunes de la semana de la fecha. */
export function lunesDe(fecha: string): string {
  const [a, m, d] = fecha.split("-").map(Number);
  const dia = new Date(Date.UTC(a, m - 1, d)).getUTCDay(); // 0 domingo
  return sumarDias(fecha, -((dia + 6) % 7));
}

export function primeroDeMes(fecha: string): string {
  return `${fecha.slice(0, 7)}-01`;
}

export function ultimoDeMes(fecha: string): string {
  const [a, m] = fecha.split("-").map(Number);
  return new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10);
}

/** Día (AAAA-MM-DD) en Madrid de un instante ISO. */
export function diaMadrid(iso: string): string {
  return hoyMadrid(new Date(iso));
}

export function horaMadrid(iso: string): string {
  return new Date(iso).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });
}

export function esFechaValida(v: string | undefined): v is string {
  return !!v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));
}

/** Desfase de Madrid ese día: +02:00 en verano (último domingo de marzo al último de octubre), si no +01:00. */
export function desfaseMadrid(dia: string): "+01:00" | "+02:00" {
  const [a, m, d] = dia.split("-").map(Number);
  const ultimoDomingo = (mes: number) => {
    const f = new Date(Date.UTC(a, mes, 0));
    return f.getUTCDate() - f.getUTCDay();
  };
  const verano = (m > 3 && m < 10) || (m === 3 && d >= ultimoDomingo(3)) || (m === 10 && d < ultimoDomingo(10));
  return verano ? "+02:00" : "+01:00";
}

/** Día y hora de Madrid (AAAA-MM-DD, HH:MM) a instante ISO con su desfase. */
export function instanteMadrid(dia: string, hora: string): string {
  return `${dia}T${hora}:00${desfaseMadrid(dia)}`;
}

/** Mayúscula solo en la primera letra, como se escribe en castellano («Lunes, 28 de diciembre»), no en cada palabra. */
export function mayusculaInicial(texto: string): string {
  return texto.charAt(0).toLocaleUpperCase("es-ES") + texto.slice(1);
}

/** Encabezado de un día de la agenda: «Lunes, 28 de diciembre». */
export function diaLargo(dia: string): string {
  return mayusculaInicial(new Date(`${dia}T12:00:00Z`).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }));
}

/** Fecha corta de las listas: «29 dic», con el año si no es el de `hoy` («4 mar 2027»). */
export function diaCorto(dia: string, hoy = hoyMadrid()): string {
  const conAnio = dia.slice(0, 4) !== hoy.slice(0, 4);
  return new Date(`${dia}T12:00:00Z`)
    .toLocaleDateString("es-ES", { day: "numeric", month: "short", ...(conAnio ? { year: "numeric" } : {}), timeZone: "UTC" })
    .replace(".", "");
}

const DIA_MES = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", timeZone: "UTC" });
const DIA_MES_ANO = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/**
 * Agrupa filas con fecha pasada por día de Madrid («Hoy», «Ayer», «20 de diciembre», con el año si no es el actual),
 * del día más reciente al más antiguo, sin cambiar el orden de las filas dentro de cada día. Para listas que antes
 * repetían la fecha en cada fila (actividad de la IA, bitácora).
 */
export function agruparPorDiaPasado<T>(filas: T[], instante: (fila: T) => string, hoy: string) {
  const dias = new Map<string, T[]>();
  for (const f of filas) {
    const dia = diaMadrid(instante(f));
    dias.set(dia, [...(dias.get(dia) ?? []), f]);
  }
  return [...dias.keys()]
    .sort((a, b) => b.localeCompare(a))
    .map((dia) => {
      const fecha = new Date(`${dia}T12:00:00Z`);
      const etiqueta =
        dia === hoy ? "Hoy" : dia === sumarDias(hoy, -1) ? "Ayer" : (dia.slice(0, 4) === hoy.slice(0, 4) ? DIA_MES : DIA_MES_ANO).format(fecha);
      return { dia, etiqueta, filas: dias.get(dia)! };
    });
}

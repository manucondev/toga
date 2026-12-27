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

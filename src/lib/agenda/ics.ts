/**
 * Exportación de la agenda a iCalendar (RFC 5545) para Google Calendar, Outlook o el calendario del móvil
 * (CA-3.7). Los vencimientos de plazo van como eventos de día completo; señalamientos y citas, con hora (UTC).
 */

export type EntradaIcs =
  | { uid: string; tipo: "dia"; fecha: string; resumen: string; descripcion?: string }
  | { uid: string; tipo: "hora"; inicio: string; fin?: string | null; resumen: string; descripcion?: string; lugar?: string | null };

function escapar(texto: string): string {
  return texto.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Pliega líneas de más de 75 octetos (RFC 5545 §3.1) sin partir caracteres UTF-8. */
function plegar(linea: string): string {
  const partes: string[] = [];
  let actual = "";
  let octetos = 0;
  for (const c of linea) {
    const n = new TextEncoder().encode(c).length;
    if (octetos + n > (partes.length === 0 ? 75 : 74)) {
      partes.push(actual);
      actual = "";
      octetos = 0;
    }
    actual += c;
    octetos += n;
  }
  partes.push(actual);
  return partes.join("\r\n ");
}

function fechaIcs(fecha: string): string {
  return fecha.replace(/-/g, "");
}

function instanteIcs(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

export function generarIcs(entradas: EntradaIcs[], ahora = new Date()): string {
  const sello = instanteIcs(ahora.toISOString());
  const lineas = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Toga//Agenda del despacho//ES", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Toga"];
  for (const e of entradas) {
    lineas.push("BEGIN:VEVENT", `UID:${e.uid}@toga`, `DTSTAMP:${sello}`);
    if (e.tipo === "dia") {
      const siguiente = new Date(`${e.fecha}T00:00:00Z`);
      siguiente.setUTCDate(siguiente.getUTCDate() + 1);
      lineas.push(`DTSTART;VALUE=DATE:${fechaIcs(e.fecha)}`, `DTEND;VALUE=DATE:${fechaIcs(siguiente.toISOString().slice(0, 10))}`);
    } else {
      const fin = e.fin ?? new Date(Date.parse(e.inicio) + 60 * 60 * 1000).toISOString();
      lineas.push(`DTSTART:${instanteIcs(e.inicio)}`, `DTEND:${instanteIcs(fin)}`);
      if (e.lugar) lineas.push(`LOCATION:${escapar(e.lugar)}`);
    }
    lineas.push(`SUMMARY:${escapar(e.resumen)}`);
    if (e.descripcion) lineas.push(`DESCRIPTION:${escapar(e.descripcion)}`);
    lineas.push("END:VEVENT");
  }
  lineas.push("END:VCALENDAR");
  return lineas.map(plegar).join("\r\n") + "\r\n";
}

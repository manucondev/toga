/**
 * Festivos de 2026 y 2027 en Sevilla capital (CA-3.5), leídos en el texto oficial el 27-12-2026.
 * - Nacionales y autonómicos: el decreto de la Junta de Andalucía de cada año, que recoge los nacionales con
 *   sus traslados (coinciden con la Resolución de la Dirección General de Trabajo publicada en el BOE).
 * - Locales: el anexo de la resolución de fiestas locales de Andalucía de cada año (fila «SEVILLA»).
 * Lo usan el seed (tabla `festivos`) y los tests del calculador.
 */

export type AmbitoFestivo = "nacional" | "autonomico" | "local";
export type Festivo = { fecha: string; descripcion: string; ambito: AmbitoFestivo; fuente: string };

const DECRETO_2026 = "Decreto 101/2025, de 14 de mayo (BOJA n.º 93, de 19-5-2025)";
const DECRETO_2027 = "Decreto 84/2026, de 29 de abril (BOJA n.º 84, de 5-5-2026)";
const LOCALES_2026 = "Resolución de 6 de octubre de 2025, de la Dirección General de Trabajo, Seguridad y Salud Laboral (BOJA n.º 197, de 14-10-2025)";
const LOCALES_2027 = "Resolución de 23 de octubre de 2026, de la Dirección General de Trabajo, Seguridad y Salud Laboral (BOJA n.º 210, de 29-10-2026)";

export const URL_FUENTES = {
  [DECRETO_2026]: "https://www.juntadeandalucia.es/boja/2025/93/1",
  [DECRETO_2027]: "https://www.juntadeandalucia.es/boja/2026/84/1",
  [LOCALES_2026]: "https://www.juntadeandalucia.es/boja/2025/197/28",
  [LOCALES_2027]: "https://www.juntadeandalucia.es/boja/2026/210/25",
} as const;

export const FESTIVOS_SEVILLA: Festivo[] = [
  { fecha: "2026-01-01", descripcion: "Año Nuevo", ambito: "nacional", fuente: DECRETO_2026 },
  { fecha: "2026-01-06", descripcion: "Epifanía del Señor", ambito: "nacional", fuente: DECRETO_2026 },
  { fecha: "2026-02-28", descripcion: "Día de Andalucía", ambito: "autonomico", fuente: DECRETO_2026 },
  { fecha: "2026-04-02", descripcion: "Jueves Santo", ambito: "nacional", fuente: DECRETO_2026 },
  { fecha: "2026-04-03", descripcion: "Viernes Santo", ambito: "nacional", fuente: DECRETO_2026 },
  { fecha: "2026-04-22", descripcion: "Fiesta local de Sevilla", ambito: "local", fuente: LOCALES_2026 },
  { fecha: "2026-05-01", descripcion: "Fiesta del Trabajo", ambito: "nacional", fuente: DECRETO_2026 },
  { fecha: "2026-06-04", descripcion: "Fiesta local de Sevilla", ambito: "local", fuente: LOCALES_2026 },
  { fecha: "2026-08-15", descripcion: "Asunción de la Virgen", ambito: "nacional", fuente: DECRETO_2026 },
  { fecha: "2026-10-12", descripcion: "Fiesta Nacional de España", ambito: "nacional", fuente: DECRETO_2026 },
  { fecha: "2026-11-02", descripcion: "Todos los Santos (trasladada del domingo 1)", ambito: "nacional", fuente: DECRETO_2026 },
  { fecha: "2026-12-07", descripcion: "Día de la Constitución (trasladada del domingo 6)", ambito: "nacional", fuente: DECRETO_2026 },
  { fecha: "2026-12-08", descripcion: "Inmaculada Concepción", ambito: "nacional", fuente: DECRETO_2026 },
  { fecha: "2026-12-25", descripcion: "Natividad del Señor", ambito: "nacional", fuente: DECRETO_2026 },

  { fecha: "2027-01-01", descripcion: "Año Nuevo", ambito: "nacional", fuente: DECRETO_2027 },
  { fecha: "2027-01-06", descripcion: "Epifanía del Señor", ambito: "nacional", fuente: DECRETO_2027 },
  { fecha: "2027-03-01", descripcion: "Día de Andalucía (trasladada del domingo 28 de febrero)", ambito: "autonomico", fuente: DECRETO_2027 },
  { fecha: "2027-03-25", descripcion: "Jueves Santo", ambito: "nacional", fuente: DECRETO_2027 },
  { fecha: "2027-03-26", descripcion: "Viernes Santo", ambito: "nacional", fuente: DECRETO_2027 },
  { fecha: "2027-04-14", descripcion: "Fiesta local de Sevilla", ambito: "local", fuente: LOCALES_2027 },
  { fecha: "2027-05-01", descripcion: "Fiesta del Trabajo", ambito: "nacional", fuente: DECRETO_2027 },
  { fecha: "2027-05-27", descripcion: "Fiesta local de Sevilla", ambito: "local", fuente: LOCALES_2027 },
  { fecha: "2027-08-16", descripcion: "Asunción de la Virgen (trasladada del domingo 15)", ambito: "nacional", fuente: DECRETO_2027 },
  { fecha: "2027-10-12", descripcion: "Fiesta Nacional de España", ambito: "nacional", fuente: DECRETO_2027 },
  { fecha: "2027-11-01", descripcion: "Todos los Santos", ambito: "nacional", fuente: DECRETO_2027 },
  { fecha: "2027-12-06", descripcion: "Día de la Constitución", ambito: "nacional", fuente: DECRETO_2027 },
  { fecha: "2027-12-08", descripcion: "Inmaculada Concepción", ambito: "nacional", fuente: DECRETO_2027 },
  { fecha: "2027-12-25", descripcion: "Natividad del Señor", ambito: "nacional", fuente: DECRETO_2027 },
];

/** Años con los festivos cargados: fuera de ellos el cálculo no es fiable y se marca «en revisión». */
export const ANIOS_CON_FESTIVOS = [2026, 2027];

import type { Festivo } from "@/lib/plazos/festivos-sevilla";

/**
 * Calculador de plazos procesales y administrativos (CA-3.1 a CA-3.4, spec §8). Función pura: recibe los
 * festivos de la localidad del despacho y devuelve el vencimiento con su explicación paso a paso.
 *
 * Reglas leídas en el BOE consolidado el 27-12-2026:
 * - LOPJ 182.1 y LEC 130.2: inhábiles los sábados, domingos, festivos nacionales, autonómicos y locales.
 * - LOPJ 183 y LEC 130.2: inhábiles agosto y del 24 de diciembre al 6 de enero, salvo actuaciones urgentes.
 * - LOPJ 185 y LEC 133: se cuenta desde el día siguiente a la notificación; en los plazos por días se excluyen
 *   los inhábiles; por meses o años, de fecha a fecha (si no hay día equivalente, el último del mes); si
 *   vence en inhábil, se prorroga al primer hábil siguiente.
 * - LEC 131.3 y 133.2: en actuaciones urgentes agosto es hábil.
 * - LECrim 201 y LOPJ 184.1: en la instrucción penal todos los días son hábiles.
 * - LJCA 128.2: en agosto no corre ningún plazo, salvo en el procedimiento de protección de derechos fundamentales.
 * - LRJS 43.4: agosto y del 24-12 al 6-1 inhábiles, salvo en las modalidades que enumera (despido, etc.).
 * - Ley 39/2015, art. 30: días hábiles excluyen sábados, domingos y festivos; agosto y Navidad cuentan.
 *
 * Cada jurisdicción es una configuración (REGLAS); el motor es único. Añadir una jurisdicción es añadir una
 * configuración y sus tests.
 */

export type Jurisdiccion = "civil" | "penal" | "social" | "contencioso" | "administrativo";
export type Unidad = "dias" | "meses" | "anios";

/** Variantes que cambian la regla; si se marca alguna, el plazo lleva un aviso para que el abogado la confirme. */
export type Variante =
  | "urgente" // civil: actuaciones urgentes (LEC 131.2): agosto hábil
  | "instruccion" // penal: instrucción (LECrim 201): todos los días hábiles
  | "derechos_fundamentales" // contencioso: protección de derechos fundamentales (LJCA 128.2): agosto hábil
  | "agosto_habil"; // social: modalidades del art. 43.4 LRJS (despido, etc.): agosto y Navidad hábiles

export type EntradaPlazo = {
  jurisdiccion: Jurisdiccion;
  /** AAAA-MM-DD */
  fechaNotificacion: string;
  duracion: number;
  unidad: Unidad;
  variante?: Variante | null;
  festivos: Pick<Festivo, "fecha" | "descripcion">[];
};

export type DiaExcluido = { fecha: string; motivo: string };

export type ResultadoPlazo = {
  vencimiento: string;
  /** Explicación legible, en orden (CA-3.2). */
  pasos: string[];
  /** Días que no se han contado (o por los que se ha prorrogado), con su motivo. */
  excluidos: DiaExcluido[];
  /** Lo que el abogado debe confirmar (CA-3.3). */
  avisos: string[];
  /** «en_revision» si falta algo para fiarse del cálculo (festivos sin cargar, regla dudosa). */
  estado: "verificado" | "en_revision";
};

type Regla = {
  nombre: string;
  fuente: string;
  sabadosYDomingos: boolean;
  festivos: boolean;
  agosto: boolean;
  navidad: boolean;
  /** LJCA 128.2: agosto no corre tampoco en los plazos por meses. */
  agostoNoCorreEnMeses?: boolean;
  /** CA-3.3: aviso si la regla general ha descontado alguno de estos periodos y hay una regla especial que no. */
  especial?: { periodos: Array<"agosto" | "navidad">; aviso: string | ((descontado: Array<"agosto" | "navidad">) => string) };
  aviso?: string;
};

const GENERAL = { sabadosYDomingos: true, festivos: true, agosto: true, navidad: true };

function regla(jurisdiccion: Jurisdiccion, variante: Variante | null | undefined): Regla {
  switch (jurisdiccion) {
    case "civil":
      if (variante === "urgente") {
        return {
          ...GENERAL, agosto: false, nombre: "civil, actuación urgente", fuente: "LEC arts. 131.3 y 133.2",
          aviso: "Actuación urgente: agosto cuenta como hábil (LEC 131.3). Confirma que el plazo es de una actuación urgente.",
        };
      }
      return {
        ...GENERAL, nombre: "civil", fuente: "LEC arts. 130.2 y 133; LOPJ arts. 182, 183 y 185",
        especial: { periodos: ["agosto"], aviso: "Se ha descontado agosto. Si es una actuación urgente (LEC 131.3), agosto es hábil: marca la regla especial." },
      };
    case "penal":
      if (variante === "instruccion") {
        return {
          sabadosYDomingos: false, festivos: false, agosto: false, navidad: false,
          nombre: "penal, instrucción", fuente: "LECrim art. 201; LOPJ art. 184.1",
          aviso: "Instrucción penal: todos los días son hábiles. Confirma que el plazo es de la fase de instrucción.",
        };
      }
      return {
        ...GENERAL, nombre: "penal (fuera de la instrucción)", fuente: "LOPJ arts. 182, 183 y 185",
        aviso: "Plazo penal fuera de la instrucción: se aplica la regla general (sin sábados, domingos, festivos, agosto ni Navidad). Si es de instrucción, todos los días son hábiles.",
      };
    case "social":
      if (variante === "agosto_habil") {
        return {
          ...GENERAL, agosto: false, navidad: false, nombre: "social, modalidad con agosto hábil", fuente: "LRJS art. 43.4",
          aviso: "Modalidad del art. 43.4 LRJS (despido, extinción, modificación sustancial, conciliación, derechos fundamentales…): agosto y del 24 de diciembre al 6 de enero son hábiles. Confirma la modalidad.",
        };
      }
      return {
        ...GENERAL, nombre: "social", fuente: "LRJS art. 43.4; LOPJ arts. 182 y 185",
        especial: {
          periodos: ["agosto", "navidad"],
          // Dice lo que se ha descontado de verdad (M7), no «agosto o Navidad».
          aviso: (d) => {
            const nombres = d.map((p) => (p === "agosto" ? "agosto" : "del 24 de diciembre al 6 de enero"));
            const varios = nombres.length > 1;
            return `Se ${varios ? "han" : "ha"} descontado ${nombres.join(" y ")}. En despido y las demás modalidades del art. 43.4 LRJS ${varios ? "son hábiles" : "es hábil"}: marca la regla especial si es una de ellas.`;
          },
        },
      };
    case "contencioso":
      if (variante === "derechos_fundamentales") {
        return {
          ...GENERAL, agosto: false, nombre: "contencioso, derechos fundamentales", fuente: "LJCA art. 128.2; LOPJ arts. 182, 183 y 185",
          aviso: "Procedimiento de protección de derechos fundamentales: agosto es hábil (LJCA 128.2). Confirma el procedimiento.",
        };
      }
      return {
        ...GENERAL, agostoNoCorreEnMeses: true, nombre: "contencioso-administrativo", fuente: "LJCA art. 128.2; LOPJ arts. 182, 183 y 185",
        especial: { periodos: ["agosto"], aviso: "Agosto no ha corrido. En el procedimiento de protección de derechos fundamentales es hábil (LJCA 128.2): marca la regla especial si es ese procedimiento." },
      };
    case "administrativo":
      return {
        sabadosYDomingos: true, festivos: true, agosto: false, navidad: false,
        nombre: "administrativo", fuente: "Ley 39/2015, art. 30",
      };
  }
}

// --- Fechas como AAAA-MM-DD, en UTC para no depender de la zona horaria. ---

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

function aFecha(iso: string): Date {
  return new Date(`${iso}T12:00:00Z`);
}
function aIso(d: Date): string {
  return d.toISOString().slice(0, 10);
}
function sumarDias(iso: string, n: number): string {
  const d = aFecha(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return aIso(d);
}
/** De fecha a fecha; si el mes de vencimiento no tiene ese día, el último del mes (LEC 133.3, Ley 39/2015 30.4). */
function sumarMeses(iso: string, meses: number): string {
  const [a, m, d] = iso.split("-").map(Number);
  const total = m - 1 + meses;
  const anio = a + Math.floor(total / 12);
  const mes = ((total % 12) + 12) % 12;
  const ultimo = new Date(Date.UTC(anio, mes + 1, 0)).getUTCDate();
  return aIso(new Date(Date.UTC(anio, mes, Math.min(d, ultimo), 12)));
}

/** «lunes 7 de septiembre de 2026» */
export function fechaLegible(iso: string): string {
  const d = aFecha(iso);
  return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]} de ${d.getUTCFullYear()}`;
}

/** Motivo por el que un día es inhábil según la regla, o null si es hábil. */
function motivoInhabil(iso: string, r: Regla, festivos: Map<string, string>): string | null {
  const d = aFecha(iso);
  const mes = d.getUTCMonth();
  const dia = d.getUTCDate();
  if (r.agosto && mes === 7) return "agosto";
  if (r.navidad && ((mes === 11 && dia >= 24) || (mes === 0 && dia <= 6))) return "del 24 de diciembre al 6 de enero";
  if (r.sabadosYDomingos && (d.getUTCDay() === 0 || d.getUTCDay() === 6)) return d.getUTCDay() === 0 ? "domingo" : "sábado";
  if (r.festivos && festivos.has(iso)) return `festivo: ${festivos.get(iso)}`;
  return null;
}

/**
 * El mismo día si es hábil según la regla de la jurisdicción (y su variante); si no, el primero hábil siguiente.
 * Sirve para no señalar un juicio en sábado, en festivo o en Navidad cuando la jurisdicción no lo permite.
 */
export function primerDiaHabil(iso: string, jurisdiccion: Jurisdiccion, variante: Variante | null | undefined, festivos: Pick<Festivo, "fecha" | "descripcion">[]): string {
  const r = regla(jurisdiccion, variante);
  const mapa = new Map(festivos.map((f) => [f.fecha, f.descripcion]));
  let dia = iso;
  while (motivoInhabil(dia, r, mapa)) dia = sumarDias(dia, 1);
  return dia;
}

export function calcularPlazo(e: EntradaPlazo): ResultadoPlazo {
  const r = regla(e.jurisdiccion, e.variante);
  const festivos = new Map(e.festivos.map((f) => [f.fecha, f.descripcion]));
  const anios = new Set(e.festivos.map((f) => Number(f.fecha.slice(0, 4))));
  const pasos: string[] = [];
  const excluidos: DiaExcluido[] = [];
  const avisos: string[] = r.aviso ? [r.aviso] : [];

  pasos.push(`Regla aplicada: ${r.nombre} (${r.fuente}).`);
  pasos.push(`Notificación: ${fechaLegible(e.fechaNotificacion)}. Se empieza a contar el día siguiente.`);

  let vencimiento: string;
  let agostoSaltado = false;
  if (e.unidad === "dias") {
    let dia = e.fechaNotificacion;
    let contados = 0;
    while (contados < e.duracion) {
      dia = sumarDias(dia, 1);
      const motivo = motivoInhabil(dia, r, festivos);
      if (motivo) excluidos.push({ fecha: dia, motivo });
      else contados++;
    }
    vencimiento = dia;
    pasos.push(`Se cuentan ${e.duracion} días hábiles${excluidos.length ? ` y se saltan ${excluidos.length} inhábiles` : ""}.`);
  } else {
    const meses = e.unidad === "meses" ? e.duracion : e.duracion * 12;
    let inicio = e.fechaNotificacion;
    if (r.agostoNoCorreEnMeses && aFecha(inicio).getUTCMonth() === 7) {
      inicio = `${inicio.slice(0, 4)}-08-31`;
      pasos.push("Notificado en agosto, mes en que no corre el plazo (LJCA 128.2): se cuenta como si se hubiera notificado el 31 de agosto.");
    }
    vencimiento = sumarMeses(inicio, meses);
    pasos.push(`Plazo de ${e.duracion} ${e.unidad === "meses" ? (e.duracion === 1 ? "mes" : "meses") : e.duracion === 1 ? "año" : "años"}, de fecha a fecha: ${fechaLegible(vencimiento)}.`);
    if (r.agostoNoCorreEnMeses) {
      // Un mes más por cada agosto que cruce, contado siempre desde el inicio (de fecha a fecha, sin arrastrar
      // el ajuste al último día del mes); al alargarse puede cruzar otro agosto.
      let extra = 0;
      while (agostosCruzados(inicio, sumarMeses(inicio, meses + extra)) > extra) extra = agostosCruzados(inicio, sumarMeses(inicio, meses + extra));
      if (extra > 0) {
        agostoSaltado = true;
        vencimiento = sumarMeses(inicio, meses + extra);
        pasos.push(`Agosto no corre (LJCA 128.2): se ${extra === 1 ? "añade un mes" : `añaden ${extra} meses`}, hasta el ${fechaLegible(vencimiento)}.`);
      }
    }
    let motivo = motivoInhabil(vencimiento, r, festivos);
    while (motivo) {
      excluidos.push({ fecha: vencimiento, motivo });
      vencimiento = sumarDias(vencimiento, 1);
      motivo = motivoInhabil(vencimiento, r, festivos);
    }
    if (excluidos.length) pasos.push(`El último día es inhábil (${excluidos.map((x) => x.motivo).join(", ")}): se prorroga al primer día hábil siguiente.`);
  }

  if (r.especial) {
    const saltados = new Set(excluidos.map((x) => (x.motivo === "agosto" ? "agosto" : x.motivo.startsWith("del 24 de diciembre") ? "navidad" : "")));
    if (agostoSaltado) saltados.add("agosto");
    const descontado = r.especial.periodos.filter((p) => saltados.has(p));
    if (descontado.length) avisos.push(typeof r.especial.aviso === "string" ? r.especial.aviso : r.especial.aviso(descontado));
  }

  for (const x of excluidos.filter((x) => x.motivo.startsWith("festivo"))) {
    pasos.push(`Se excluye el ${fechaLegible(x.fecha)} (${x.motivo}).`);
  }
  pasos.push(`Vence el ${fechaLegible(vencimiento)}.`);

  const sinFestivos = [...new Set([e.fechaNotificacion, vencimiento].map((f) => Number(f.slice(0, 4))))].filter((a) => !anios.has(a));
  if (r.festivos && sinFestivos.length) {
    avisos.push(`No hay festivos cargados para ${sinFestivos.join(" y ")}: el cálculo no los descuenta. Revísalo a mano.`);
  }
  return { vencimiento, pasos, excluidos, avisos, estado: r.festivos && sinFestivos.length ? "en_revision" : "verificado" };
}

/** ¿Hay algún día de agosto entre el día siguiente a `desde` y `hasta`, ambos incluidos? */
/** Cuántos meses de agosto distintos hay entre el día siguiente a «desde» y «hasta». */
function agostosCruzados(desde: string, hasta: string): number {
  const anios = new Set<string>();
  for (let d = sumarDias(desde, 1); d <= hasta; d = sumarDias(d, 1)) if (d.slice(5, 7) === "08") anios.add(d.slice(0, 4));
  return anios.size;
}

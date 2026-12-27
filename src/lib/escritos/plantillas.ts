/**
 * Escritos en Word rellenos con los datos del expediente (CA-6.1): hoja de encargo, escrito de personación y
 * solicitud de suspensión de vista. Son borradores: lo que el expediente no sabe (nº de colegiado, honorarios,
 * causa de la suspensión…) sale como hueco «[…]» resaltado en amarillo para que el abogado lo complete.
 */
import { AlignmentType, Document, Packer, Paragraph, TextRun } from "docx";

export const TIPOS_ESCRITO = {
  "hoja-encargo": "Hoja de encargo",
  personacion: "Escrito de personación",
  "suspension-vista": "Solicitud de suspensión de vista",
} as const;
export type TipoEscrito = keyof typeof TIPOS_ESCRITO;

export function esTipoEscrito(t: string): t is TipoEscrito {
  return Object.hasOwn(TIPOS_ESCRITO, t);
}

export type DatosEscrito = {
  despacho: { nombre: string; ciudad: string };
  letrado: string;
  cliente: { nombre: string; tipo: "fisica" | "juridica"; documento_identidad: string | null; direccion: string | null };
  expediente: {
    numero: string | null;
    titulo: string;
    materia: string;
    jurisdiccion: "civil" | "penal" | "social" | "contencioso" | "administrativo";
    organo_judicial: string | null;
    numero_autos: string | null;
  };
  contrario: string | null;
  /** Próximo señalamiento del expediente en la agenda, si lo hay. */
  senalamiento: { inicio: string; lugar: string | null } | null;
  /** Fecha del escrito, AAAA-MM-DD. */
  fecha: string;
};

/** Un trozo de texto; `hueco` = dato que falta y que el abogado tiene que completar. */
type Trozo = { texto: string; hueco?: true };
type Parrafo = { trozos: Trozo[]; centrado?: true; negrita?: true };
export type Escrito = { parrafos: Parrafo[] };

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

function fechaLarga(iso: string): string {
  const [a, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${d} de ${MESES[m - 1]} de ${a}`;
}

function fechaHoraMadrid(iso: string): string {
  const f = new Date(iso);
  const dia = f.toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
  const hora = f.toLocaleTimeString("es-ES", { timeZone: "Europe/Madrid", hour: "2-digit", minute: "2-digit" });
  return `${fechaLarga(dia)}, a las ${hora} horas`;
}

const t = (texto: string): Trozo => ({ texto });
const hueco = (que: string): Trozo => ({ texto: `[${que}]`, hueco: true });
const o = (valor: string | null | undefined, que: string): Trozo => (valor?.trim() ? t(valor.trim()) : hueco(que));
const p = (...trozos: Trozo[]): Parrafo => ({ trozos });

function documentoCliente(c: DatosEscrito["cliente"]): Trozo[] {
  const clase = c.tipo === "juridica" ? "CIF" : /^[XYZ]/i.test(c.documento_identidad ?? "") ? "NIE" : "DNI";
  return [t(`, con ${clase} `), o(c.documento_identidad, `${clase} del cliente`), t(" y domicilio en "), o(c.direccion, "domicilio del cliente")];
}

function encabezadoJudicial(d: DatosEscrito): Parrafo[] {
  const organo = d.expediente.organo_judicial?.trim();
  return [
    { trozos: [organo ? t(`AL ${organo.toUpperCase()}`) : hueco("ÓRGANO JUDICIAL")], negrita: true },
    p(t("Autos: "), o(d.expediente.numero_autos, "nº de autos")),
  ];
}

function comparecencia(d: DatosEscrito): Trozo[] {
  const procurador: Trozo[] =
    d.expediente.jurisdiccion === "social" ? [] : [t(", representado/a por el/la procurador/a "), hueco("procurador/a")];
  return [
    t(`${d.letrado}, abogado/a del ${d.despacho.nombre}, colegiado/a `),
    hueco("nº de colegiado/a"),
    t(", en nombre y defensa de "),
    t(d.cliente.nombre),
    ...documentoCliente(d.cliente),
    ...procurador,
    t(", ante el Juzgado comparezco y, como mejor proceda en Derecho, DIGO:"),
  ];
}

function firma(d: DatosEscrito, cliente = false): Parrafo[] {
  const lugar = p(t(`En ${d.despacho.ciudad}, a ${fechaLarga(d.fecha)}.`));
  if (!cliente) return [lugar, p(t(`Fdo.: ${d.letrado}`)), p(t("Abogado/a"))];
  return [lugar, p(t(`El cliente: ${d.cliente.nombre}`)), p(t(`El/la abogado/a: ${d.letrado}`))];
}

export function redactarEscrito(tipo: TipoEscrito, d: DatosEscrito): Escrito {
  const e = d.expediente;
  const asunto = `${e.numero ? `${e.numero} · ` : ""}${e.titulo}`;
  switch (tipo) {
    case "hoja-encargo":
      return {
        parrafos: [
          { trozos: [t("HOJA DE ENCARGO PROFESIONAL")], centrado: true, negrita: true },
          p(t(`Expediente: ${asunto}`)),
          { trozos: [t("REUNIDOS")], negrita: true },
          p(t("De una parte, "), t(d.cliente.nombre), ...documentoCliente(d.cliente), t(", en adelante, el cliente.")),
          p(t(`De otra parte, ${d.letrado}, abogado/a colegiado/a `), hueco("nº de colegiado/a"), t(`, en nombre del ${d.despacho.nombre}.`)),
          { trozos: [t("PRIMERO. Objeto del encargo")], negrita: true },
          p(
            t(`El cliente encarga al despacho la dirección letrada del asunto «${e.titulo}», materia ${e.materia.toLowerCase()}`),
            ...(e.organo_judicial ? [t(`, ante el ${e.organo_judicial}`)] : []),
            ...(d.contrario ? [t(`, frente a ${d.contrario}`)] : []),
            t(". El encargo comprende la primera instancia; los recursos y la ejecución requerirán un encargo nuevo."),
          ),
          { trozos: [t("SEGUNDO. Honorarios y provisión de fondos")], negrita: true },
          p(t("Los honorarios se fijan en "), hueco("importe o forma de cálculo de los honorarios"), t(", impuestos no incluidos. El cliente entrega una provisión de fondos de "), hueco("importe de la provisión"), t(" a cuenta de honorarios y gastos.")),
          { trozos: [t("TERCERO. Información y deberes")], negrita: true },
          p(t("El despacho informará al cliente de la marcha del asunto y de cualquier circunstancia que pueda afectar a su resultado, y guardará secreto profesional sobre todo lo que conozca por razón del encargo.")),
          { trozos: [t("CUARTO. Protección de datos")], negrita: true },
          p(t(`Los datos del cliente los trata el ${d.despacho.nombre} solo para prestar este servicio, conforme al Reglamento (UE) 2016/679 y a la Ley Orgánica 3/2018. El cliente puede ejercer sus derechos dirigiéndose al despacho.`)),
          p(t("Y en prueba de conformidad, ambas partes firman este documento por duplicado.")),
          ...firma(d, true),
        ],
      };
    case "personacion":
      return {
        parrafos: [
          ...encabezadoJudicial(d),
          p(...comparecencia(d)),
          p(
            t("Que, en la representación que ostento, me persono en los autos arriba indicados"),
            ...(d.contrario ? [t(`, seguidos con ${d.contrario}`)] : []),
            t(", en calidad de "),
            hueco("posición procesal: demandante, demandado/a, acusación, investigado/a…"),
            t(", y solicito que se entiendan conmigo las sucesivas diligencias y notificaciones."),
          ),
          p(t("Por lo expuesto,")),
          p(t("SUPLICO AL JUZGADO que tenga por presentado este escrito, me tenga por personado/a y parte en la representación que ostento y entienda conmigo las sucesivas actuaciones.")),
          ...firma(d),
        ],
      };
    case "suspension-vista": {
      const s = d.senalamiento;
      const cuando: Trozo[] = s
        ? [t(fechaHoraMadrid(s.inicio)), ...(s.lugar ? [t(`, en ${s.lugar}`)] : [])]
        : [hueco("fecha y hora de la vista")];
      const norma = e.jurisdiccion === "civil" ? "el artículo 188 de la Ley de Enjuiciamiento Civil" : "la normativa procesal aplicable";
      return {
        parrafos: [
          ...encabezadoJudicial(d),
          p(...comparecencia(d)),
          p(t("PRIMERO. Que en los presentes autos está señalada la celebración de la vista para el día "), ...cuando, t(".")),
          p(t("SEGUNDO. Que concurre causa de suspensión, consistente en "), hueco("causa de la suspensión y documento que la acredita"), t(`, prevista en ${norma}.`)),
          p(t("TERCERO. Que se solicita con la antelación debida y sin ánimo dilatorio, y se acompaña la justificación de lo alegado.")),
          p(t("Por lo expuesto,")),
          p(t("SUPLICO AL JUZGADO que tenga por presentado este escrito, acuerde la suspensión de la vista señalada y proceda a un nuevo señalamiento, notificándolo a las partes.")),
          ...firma(d),
        ],
      };
    }
  }
}

/** Texto plano del escrito (para tests y vista previa). */
export function textoEscrito(escrito: Escrito): string {
  return escrito.parrafos.map((par) => par.trozos.map((x) => x.texto).join("")).join("\n");
}

export async function generarDocx(tipo: TipoEscrito, d: DatosEscrito): Promise<Uint8Array> {
  const { parrafos } = redactarEscrito(tipo, d);
  const doc = new Document({
    creator: d.despacho.nombre,
    title: `${TIPOS_ESCRITO[tipo]} · ${d.expediente.numero ?? d.expediente.titulo}`,
    styles: { default: { document: { run: { font: "Times New Roman", size: 24 } } } },
    sections: [
      {
        children: parrafos.map(
          (par) =>
            new Paragraph({
              alignment: par.centrado ? AlignmentType.CENTER : AlignmentType.JUSTIFIED,
              spacing: { after: 200, line: 360 },
              children: par.trozos.map((x) => new TextRun({ text: x.texto, bold: par.negrita, highlight: x.hueco ? "yellow" : undefined })),
            }),
        ),
      },
    ],
  });
  return new Uint8Array(await Packer.toBuffer(doc));
}

export function nombreArchivoEscrito(tipo: TipoEscrito, numero: string | null): string {
  const base = `${tipo}-${numero ?? "expediente"}`.replace(/[^\w.-]+/g, "-");
  return `${base}.docx`;
}

/**
 * Genera los documentos ficticios del seed (PDF con pdf-lib, DOCX con docx) a partir de datos.ts.
 * El contenido es realista a propósito: en la capa 2 lo leerá la IA. Todo es inventado.
 */
import { Document, Packer, Paragraph, TextRun, HeadingLevel, AlignmentType } from "docx";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { DocumentoConContexto } from "./datos.ts";

export const DESPACHO = "Despacho Ruiz & Asociados";
const DIRECCION_DESPACHO = "C/ Rioja 8, 2º, 41001 Sevilla";
const LETRADOS = { socia: "Ana Ruiz", abogado: "Javier Morales" } as const;
const COLEGIADOS = { socia: "nº 9.871 del ICAS", abogado: "nº 12.304 del ICAS" } as const;

export type DocumentoGenerado = { nombreArchivo: string; mime: string; bytes: Uint8Array; texto: string };
type Contenido = { encabezado: string; titulo: string; parrafos: string[] };

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

export function fechaLarga(iso: string): string {
  const [a, m, d] = iso.split("-").map(Number);
  return `${d} de ${MESES[m - 1]} de ${a}`;
}

function euros(n?: number): string {
  return n === undefined ? "la cantidad que se determine" : `${n.toLocaleString("es-ES", { minimumFractionDigits: 2 })} euros`;
}

function sumarDias(iso: string, dias: number): string {
  const f = new Date(`${iso}T12:00:00Z`);
  f.setUTCDate(f.getUTCDate() + dias);
  return f.toISOString().slice(0, 10);
}

function contenido(doc: DocumentoConContexto): Contenido {
  const e = doc.expediente;
  const c = doc.cliente;
  const contrario = e.partes.find((p) => p.rol === "contrario" || p.rol === "otro")?.nombre ?? "la parte contraria";
  const letrado = LETRADOS[e.responsable];
  const colegiado = COLEGIADOS[e.responsable];
  const organo = e.organo_judicial ?? "";
  const autos = e.numero_autos ?? "";
  const fecha = fechaLarga(doc.fecha);
  const idCliente = `${c.nombre}, con ${c.tipo === "juridica" ? "CIF" : c.documento_identidad.startsWith("X") || c.documento_identidad.startsWith("Y") ? "NIE" : "DNI"} ${c.documento_identidad} y domicilio en ${c.direccion}`;
  const firma = `En Sevilla, a ${fecha}.\n\nFdo.: ${letrado}, abogado/a, colegiado/a ${colegiado}.`;

  switch (doc.tipo) {
    case "demanda":
      return {
        encabezado: organo ? `AL ${organo.toUpperCase()}` : "AL JUZGADO QUE POR TURNO CORRESPONDA",
        titulo: doc.titulo.toUpperCase(),
        parrafos: [
          `${letrado}, abogado/a del ${DESPACHO}, en nombre y representación de ${idCliente}, ante el Juzgado comparezco y, como mejor proceda en Derecho, DIGO:`,
          `Que por medio del presente escrito interpongo ${doc.titulo.toLowerCase()} contra ${contrario}, en relación con el asunto "${e.titulo}", sobre la base de los siguientes`,
          `HECHOS. PRIMERO. ${e.hechos}`,
          `SEGUNDO. Mi representado/a ha intentado resolver la cuestión de forma amistosa sin obtener respuesta satisfactoria. La cuantía de la reclamación asciende a ${euros(e.importe)}.`,
          `FUNDAMENTOS DE DERECHO. Son de aplicación los preceptos citados en el cuerpo de este escrito y la jurisprudencia que los interpreta.`,
          `SUPLICO AL JUZGADO que tenga por presentado este escrito con sus documentos, lo admita y, tras los trámites legales, dicte sentencia por la que se estimen íntegramente nuestras pretensiones, con expresa condena en costas a la parte demandada.`,
          firma,
        ],
      };
    case "sentencia":
      return {
        encabezado: organo.toUpperCase(),
        titulo: `SENTENCIA · ${autos}`,
        parrafos: [
          `En Sevilla, a ${fecha}. Vistos por el/la Magistrado/a-Juez los presentes autos de ${autos}, seguidos a instancia de ${c.nombre} contra ${e.partes[0]?.nombre ?? "el Ministerio Fiscal"}.`,
          `ANTECEDENTES DE HECHO. Por la representación de ${c.nombre} se presentó escrito iniciando el procedimiento. ${e.hechos}`,
          `FUNDAMENTOS DE DERECHO. Valorada la prueba practicada, ha quedado acreditado lo alegado por la parte actora en lo sustancial.`,
          e.jurisdiccion === "penal"
            ? `FALLO. Condeno a ${c.nombre}, por su conformidad, como autor de un delito contra la seguridad vial, a la pena de multa de seis meses con una cuota diaria de seis euros y privación del derecho a conducir vehículos a motor durante un año y un día.`
            : `FALLO. Estimo la demanda interpuesta por ${c.nombre} y condeno a ${contrario} a abonar la cantidad de ${euros(e.importe)}, más los intereses legales, con imposición de costas a la parte demandada.`,
          `Contra esta sentencia cabe recurso de apelación ante la Audiencia Provincial de Sevilla, que deberá interponerse ante este Juzgado en el plazo de veinte días hábiles desde el día siguiente a su notificación.`,
          `Así lo acuerdo, mando y firmo.`,
        ],
      };
    case "auto":
      return {
        encabezado: organo.toUpperCase(),
        titulo: `AUTO · ${autos}`,
        parrafos: [
          `En Sevilla, a ${fecha}.`,
          `HECHOS. ÚNICO. En el procedimiento ${autos} se ha solicitado por la representación de ${c.nombre} la adopción de las medidas que se dirán. ${e.hechos}`,
          `RAZONAMIENTOS JURÍDICOS. Concurren los requisitos legales para acordar lo solicitado, sin perjuicio de lo que resulte de la tramitación posterior.`,
          e.jurisdiccion === "penal"
            ? `PARTE DISPOSITIVA. Se acuerda incoar diligencias previas por un presunto delito de lesiones y practicar las diligencias siguientes: tomar declaración en calidad de investigado a ${contrario}, y recibir declaración a la perjudicada ${c.nombre}, que podrá personarse como acusación particular.`
            : `PARTE DISPOSITIVA. Se acuerda como medida provisional atribuir a ${c.nombre} la guarda y custodia de la hija menor y el uso de la vivienda familiar, fijándose una pensión de alimentos de 450 euros mensuales a cargo de ${contrario}.`,
          `Contra esta resolución cabe recurso de reforma en el plazo de tres días hábiles desde su notificación.`,
        ],
      };
    case "decreto":
      return {
        encabezado: organo.toUpperCase(),
        titulo: `DECRETO · ${autos}`,
        parrafos: [
          `Letrado/a de la Administración de Justicia. En Sevilla, a ${fecha}.`,
          `Presentada demanda por ${c.nombre} contra ${contrario} en reclamación de ${euros(e.importe)}, se admite a trámite.`,
          `Se cita a las partes para la celebración de los actos de conciliación y, en su caso, juicio, el día ${fechaLarga(sumarDias(doc.fecha, 120))} a las 10:30 horas, en la Sala de Vistas de este Juzgado.`,
          `Se advierte a las partes de que deberán comparecer con todos los medios de prueba de que intenten valerse, y de que la incomparecencia injustificada del demandante supondrá tenerle por desistido.`,
        ],
      };
    case "notificacion":
      return {
        encabezado: organo.toUpperCase(),
        titulo: doc.titulo.toUpperCase(),
        parrafos: [
          `Destinatario: ${c.nombre}${autos ? ` · Referencia: ${autos}` : ""}. Fecha de la notificación: ${fecha}.`,
          `Asunto: ${e.titulo}. ${e.hechos}`,
          doc.titulo.toLowerCase().includes("citación")
            ? `Se le cita para comparecer el día ${fechaLarga(sumarDias(doc.fecha, 21))} a las 9:45 horas, con los medios de prueba de que intente valerse. Si no comparece sin causa justificada, se seguirá el procedimiento en su ausencia.`
            : doc.titulo.toLowerCase().includes("subsanación")
              ? `Se le requiere para que, en el plazo de diez días hábiles contados desde el día siguiente a la recepción de esta notificación, aporte el informe médico de alta y las facturas de rehabilitación. Si no lo hace, se le tendrá por desistido de su petición.`
              : `Por la presente se le notifica la resolución dictada en el expediente de referencia. Contra ella puede interponer los recursos que procedan en el plazo de un mes contado desde el día siguiente a la recepción de esta notificación.`,
          `Lo que se le comunica a los efectos oportunos.`,
        ],
      };
    case "contrato":
      return {
        encabezado: "DOCUMENTO PRIVADO",
        titulo: doc.titulo.toUpperCase(),
        parrafos: [
          `En Sevilla, a ${fecha}.`,
          `REUNIDOS. De una parte, ${idCliente}. De otra parte, ${contrario}.`,
          `EXPONEN. Que ambas partes se reconocen capacidad suficiente para obligarse y, en relación con el asunto "${e.titulo}", acuerdan las siguientes`,
          `CLÁUSULAS. PRIMERA. Objeto. ${e.hechos}`,
          `SEGUNDA. Precio. El precio pactado es de ${euros(e.importe)}, que se abonará mediante transferencia bancaria en los plazos acordados.`,
          `TERCERA. Duración. El contrato tendrá una duración de tres años desde su firma, prorrogable por acuerdo expreso de las partes.`,
          `CUARTA. Incumplimiento. El retraso en el pago devengará el interés legal del dinero incrementado en dos puntos.`,
          `Y en prueba de conformidad, firman por duplicado en el lugar y la fecha indicados.`,
        ],
      };
    case "factura":
      return {
        encabezado: `${DESPACHO} · ${DIRECCION_DESPACHO} · CIF B99009090`,
        titulo: `FACTURA Nº ${doc.fecha.slice(0, 4)}-${e.clave}`,
        parrafos: [
          `Fecha de emisión: ${fecha}. Cliente: ${idCliente}.`,
          `Concepto: ${doc.titulo.toLowerCase()} correspondiente al asunto "${e.titulo}"${autos ? ` (${autos})` : ""}.`,
          `Base imponible: ${euros(Math.round((e.importe ?? 1000) * 0.03))}. IVA (21 %): ${euros(Math.round((e.importe ?? 1000) * 0.03 * 0.21))}.`,
          `Forma de pago: transferencia a la cuenta del despacho en el plazo de treinta días desde la emisión de la factura.`,
        ],
      };
    case "escritura":
      return {
        encabezado: "NOTARÍA DE DOÑA BEATRIZ SALAS MORENO · SEVILLA",
        titulo: "COPIA SIMPLE DE TESTAMENTO ABIERTO",
        parrafos: [
          `Número ochocientos doce. En Sevilla, a quince de marzo de dos mil diecinueve, ante mí comparece doña Encarnación Vega Ruiz, madre de ${c.nombre}.`,
          `PRIMERA. Instituye herederos universales por partes iguales a sus tres hijos, entre ellos ${c.nombre} y ${contrario}.`,
          `SEGUNDA. Lega a su hija ${c.nombre} el ajuar doméstico de la vivienda de Triana.`,
          `Se advierte que esta copia simple carece de valor como documento público. Fecha de expedición de la copia: ${fecha}.`,
        ],
      };
    case "denuncia":
      return {
        encabezado: "DIRECCIÓN GENERAL DE LA POLICÍA · COMISARÍA PROVINCIAL DE SEVILLA",
        titulo: "ACTA DE DENUNCIA",
        parrafos: [
          `En Sevilla, a ${fecha}, comparece ${idCliente}, que manifiesta:`,
          `${e.hechos} Los hechos ocurrieron la madrugada anterior a esta denuncia.`,
          `Identifica como autor a un hombre al que conoce como ${contrario}, y señala como testigo presencial a ${e.partes.find((p) => p.rol === "testigo")?.nombre ?? "una amiga"}.`,
          `Aporta parte médico de urgencias del Hospital Virgen del Rocío. Se le informa de su derecho a personarse en la causa como acusación particular.`,
        ],
      };
    case "recurso":
      return {
        encabezado: organo ? `AL ${organo.toUpperCase()}` : "A LA ADMINISTRACIÓN COMPETENTE",
        titulo: doc.titulo.toUpperCase(),
        parrafos: [
          `${letrado}, en nombre de ${idCliente}, comparezco y DIGO:`,
          `Que interpongo ${doc.titulo.toLowerCase()} contra la resolución dictada en ${autos || "el expediente de referencia"}, por los siguientes`,
          `MOTIVOS. PRIMERO. ${e.hechos}`,
          `SEGUNDO. La resolución recurrida carece de la motivación exigida y vulnera el principio de proporcionalidad.`,
          `SOLICITO que se tenga por interpuesto este recurso y se anule la resolución recurrida${e.importe ? `, con devolución de ${euros(e.importe)}` : ""}.`,
          firma,
        ],
      };
    case "alegaciones":
      return {
        encabezado: organo ? `A ${organo.toUpperCase()}` : "A LA ADMINISTRACIÓN",
        titulo: doc.titulo.toUpperCase(),
        parrafos: [
          `${letrado}, en nombre de ${idCliente}, en relación con ${autos || "el expediente de referencia"}, formula las siguientes ALEGACIONES:`,
          `PRIMERA. ${e.hechos}`,
          `SEGUNDA. Se aportan como documentos los justificantes que acreditan lo expuesto.`,
          `SOLICITO que se tengan por formuladas estas alegaciones y se resuelva conforme a lo pedido${e.importe ? `, por importe de ${euros(e.importe)}` : ""}.`,
          firma,
        ],
      };
    case "papeleta":
      return {
        encabezado: "AL CENTRO DE MEDIACIÓN, ARBITRAJE Y CONCILIACIÓN (CMAC) DE SEVILLA",
        titulo: doc.titulo.toUpperCase(),
        parrafos: [
          `${idCliente}, asistido/a por ${letrado}, presenta papeleta de conciliación contra ${contrario}.`,
          `HECHOS. ${e.hechos}`,
          `Se reclama la cantidad de ${euros(e.importe)}${e.materia === "Despido" ? " o, subsidiariamente, la readmisión con abono de los salarios de tramitación" : ""}.`,
          `SOLICITO que se cite a las partes al acto de conciliación previo a la vía judicial.`,
          firma,
        ],
      };
    case "informe":
      return {
        encabezado: "GABINETE MÉDICO PERICIAL MOLINA · SEVILLA",
        titulo: "INFORME PERICIAL DE VALORACIÓN DEL DAÑO CORPORAL",
        parrafos: [
          `Perito: ${e.partes.find((p) => p.rol === "perito")?.nombre ?? "perito médico"}. Fecha: ${fecha}. Lesionada: ${c.nombre}.`,
          `Antecedentes: ${e.hechos}`,
          `Lesiones: esguince cervical grado II con cervicalgia persistente. Días de perjuicio personal moderado: 45. Días de perjuicio básico: 60. Secuelas: algia postraumática (2 puntos).`,
          `Conclusión: la valoración conforme al baremo de tráfico asciende a ${euros(e.importe)}.`,
        ],
      };
    case "carta":
      return {
        encabezado: e.materia === "Despido" ? `${contrario.toUpperCase()} · DEPARTAMENTO DE RECURSOS HUMANOS` : `${DESPACHO} · ${DIRECCION_DESPACHO}`,
        titulo: doc.titulo.toUpperCase(),
        parrafos:
          e.materia === "Despido"
            ? [
                `Sevilla, ${fecha}. A la atención de ${c.nombre}.`,
                `Por la presente le comunicamos la decisión de la empresa de proceder a su despido disciplinario con efectos de esta misma fecha, al amparo del artículo 54 del Estatuto de los Trabajadores.`,
                `Los motivos son reiteradas faltas de puntualidad durante los meses de octubre a diciembre de 2025, que la empresa considera una indisciplina grave.`,
                `Tiene a su disposición la liquidación de haberes. Le rogamos firme el duplicado a efectos de recepción.`,
              ]
            : [
                `Sevilla, ${fecha}. A la atención de ${contrario}.`,
                `Nos dirigimos a usted en nombre de ${c.nombre}. ${e.hechos}`,
                `Le requerimos para que, en el plazo de quince días naturales, cese en la actividad descrita y repare los daños causados. Transcurrido ese plazo sin respuesta, iniciaremos las acciones judiciales oportunas.`,
                `Atentamente, ${letrado}.`,
              ],
      };
  }
}

function textoPlano(c: Contenido): string {
  return [c.encabezado, c.titulo, ...c.parrafos].filter(Boolean).join("\n\n");
}

async function generarPdf(c: Contenido): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(c.titulo);
  pdf.setAuthor(DESPACHO);
  const normal = await pdf.embedFont(StandardFonts.TimesRoman);
  const negrita = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const margen = 60;
  const ancho = 595 - margen * 2;
  let pagina = pdf.addPage([595, 842]);
  let y = 842 - margen;

  const escribir = (texto: string, fuente: typeof normal, tam: number) => {
    for (const linea of texto.split("\n")) {
      const palabras = linea.split(" ");
      let actual = "";
      const lineas: string[] = [];
      for (const p of palabras) {
        const candidata = actual ? `${actual} ${p}` : p;
        if (fuente.widthOfTextAtSize(candidata, tam) > ancho && actual) {
          lineas.push(actual);
          actual = p;
        } else actual = candidata;
      }
      lineas.push(actual);
      for (const l of lineas) {
        if (y < margen) {
          pagina = pdf.addPage([595, 842]);
          y = 842 - margen;
        }
        pagina.drawText(l, { x: margen, y, size: tam, font: fuente, color: rgb(0.1, 0.1, 0.1) });
        y -= tam * 1.45;
      }
    }
    y -= tam * 0.8;
  };

  if (c.encabezado) escribir(c.encabezado, negrita, 9);
  escribir(c.titulo, negrita, 13);
  for (const p of c.parrafos) escribir(p, normal, 11);
  return pdf.save();
}

async function generarDocx(c: Contenido): Promise<Uint8Array> {
  const parrafo = (t: string) => new Paragraph({ children: [new TextRun({ text: t, size: 22 })], spacing: { after: 200 } });
  const doc = new Document({
    creator: DESPACHO,
    title: c.titulo,
    sections: [
      {
        children: [
          ...(c.encabezado ? [new Paragraph({ children: [new TextRun({ text: c.encabezado, bold: true, size: 18 })] })] : []),
          new Paragraph({ heading: HeadingLevel.HEADING_1, alignment: AlignmentType.CENTER, children: [new TextRun({ text: c.titulo, bold: true })] }),
          ...c.parrafos.flatMap((p) => p.split("\n").filter(Boolean).map(parrafo)),
        ],
      },
    ],
  });
  return new Uint8Array(await Packer.toBuffer(doc));
}

/** Quita el punto duplicado que queda tras nombres como "S.L." al final de una frase. */
function limpiar(c: Contenido): Contenido {
  const sinDoblePunto = (t: string) => t.replace(/\.\.(?!\.)/g, ".");
  return { encabezado: c.encabezado, titulo: c.titulo, parrafos: c.parrafos.map(sinDoblePunto) };
}

export async function generarDocumento(doc: DocumentoConContexto): Promise<DocumentoGenerado> {
  const c = limpiar(contenido(doc));
  const texto = textoPlano(c);
  if (doc.formato === "pdf") {
    return { nombreArchivo: `${doc.titulo}.pdf`, mime: "application/pdf", bytes: await generarPdf(c), texto };
  }
  return {
    nombreArchivo: `${doc.titulo}.docx`,
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    bytes: await generarDocx(c),
    texto,
  };
}

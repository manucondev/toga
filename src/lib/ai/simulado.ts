import { sumarDias } from "@/lib/agenda/fechas";
import { DICTADO } from "@/lib/ai/asistente/dictado";
import { ErrorProveedor, type Peticion, type PeticionChat, type Proveedor, type Respuesta, type RespuestaChat } from "@/lib/ai/proveedor";

/**
 * Proveedor simulado para tests y e2e. Nunca en producción (lo impide elegirProveedor).
 * Respuestas fijas según el nombre del archivo:
 *   · contiene «falla-una-vez»: la primera lectura de ese archivo da un error 400; la siguiente, bien;
 *   · contiene «invalida»: devuelve siempre una salida que no valida el esquema;
 *   · si no, una extracción coherente con el texto: tipo según el nombre, número de autos y la primera ficha
 *     de cliente que aparezca (para que se ejercite la restauración); si el texto dice «plazo de N días», ese
 *     plazo (CA-3.6).
 */

const fallados = new Set<string>();

const TIPOS = ["demanda", "contestacion", "sentencia", "auto", "decreto", "diligencia", "notificacion", "contrato",
  "factura", "poder", "escritura"] as const;

function tipoPorNombre(nombre: string): string {
  const n = nombre.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  return TIPOS.find((t) => n.includes(t)) ?? "otro";
}

export function extraccionSimulada(p: Peticion): unknown {
  const nombre = p.nombreArchivo ?? "";
  const texto = p.contenido.tipo === "texto" ? p.contenido.texto : "";
  const autos = /\b\d{1,5}\/\d{4}\b/.exec(texto)?.[0] ?? null;
  const cliente = /\[CLIENTE_[0-9A-F]{4}(?:_\d+)?\]/.exec(texto)?.[0] ?? null;
  const plazo = /plazo de (\d+) d[ií]as/i.exec(texto);
  return {
    tipo_documental: tipoPorNombre(nombre),
    resumen: "Documento leído por el proveedor simulado.\nSolo para pruebas.\nNo contiene datos reales.",
    fechas: [{ fecha: "2026-11-25", significado: "Fecha del documento" }],
    partes: [],
    importes: [{ cantidad: 1500, concepto: "Importe de prueba" }],
    organo: autos ? "Juzgado de Primera Instancia n.º 5 de Sevilla" : null,
    numero_autos: autos,
    cliente_detectado: { nombre: cliente, documento: null, email: null, telefono: null, direccion: null },
    plazo: plazo ? { descripcion: "Plazo de prueba", duracion: Number(plazo[1]), unidad: "dias" } : null,
  };
}

/**
 * Asistente simulado (e2e): guion según el último mensaje.
 *   · tras resultados de herramientas: los resume (corto);
 *   · «busca X»: llama a buscar; «tarea: X»: propone la tarea X; «borra…»: se niega;
 *   · si no, un saludo.
 */
export function conversacionSimulada(p: PeticionChat): RespuestaChat {
  const ultimo = p.mensajes.at(-1);
  const fin = (texto: string): RespuestaChat => ({ bloques: [{ tipo: "texto", texto }], parada: "fin", modelo: "simulado", tokensEntrada: 0, tokensSalida: 0 });
  const llamar = (nombre: string, entrada: unknown): RespuestaChat => ({
    bloques: [{ tipo: "llamada", id: `sim_${p.mensajes.length}`, nombre, entrada }],
    parada: "herramientas", modelo: "simulado", tokensEntrada: 0, tokensSalida: 0,
  });
  const llamarVarias = (llamadas: Array<[string, unknown]>): RespuestaChat => ({
    bloques: llamadas.map(([nombre, entrada], i) => ({ tipo: "llamada" as const, id: `sim_${p.mensajes.length}_${i}`, nombre, entrada })),
    parada: "herramientas", modelo: "simulado", tokensEntrada: 0, tokensSalida: 0,
  });
  if (!ultimo || ultimo.rol !== "usuario") return fin("…");
  const resultados = ultimo.bloques.filter((b) => b.tipo === "resultado");
  const propuestas = resultados.filter((b) => b.tipo === "resultado" && !b.esError && b.contenido.includes("propuesta_id")).length;
  if (propuestas) return fin(propuestas === 1 ? "Te lo dejo propuesto para que lo confirmes." : `Te dejo ${propuestas} propuestas para que las confirmes o las descartes.`);
  const resultado = resultados[0];
  if (resultado) return fin(`He consultado Toga: ${resultado.contenido.slice(0, 300)}`);
  const texto = ultimo.bloques.find((b) => b.tipo === "texto")?.texto ?? "";
  if (texto.startsWith(DICTADO)) return dictadoSimulado(p, llamarVarias, fin);
  const busca = /busca\s+(.+)/i.exec(texto);
  if (busca) return llamar("buscar", { texto: busca[1].trim() });
  const tarea = /tarea:\s*(.+)/i.exec(texto);
  if (tarea) return llamar("proponer_tarea", { titulo: tarea[1].trim() });
  if (/borra/i.test(texto)) return fin("No puedo borrar nada desde el asistente: hazlo tú desde la pantalla correspondiente.");
  return fin("Soy el asistente simulado de Toga.");
}

/** Mapeo de columnas simulado (importación, e2e): por palabras de la cabecera. */
const PISTAS_MAPEO: Array<[string, RegExp]> = [
  ["cliente_codigo", /^c[oó]d/i], ["cliente_nombre", /cliente|nombre|raz[oó]n/i], ["cliente_documento", /nif|dni|cif|documento/i],
  ["cliente_email", /mail|correo/i], ["cliente_telefono", /tel|m[oó]vil/i], ["cliente_direccion", /direcci|domicilio/i],
  ["expediente_referencia", /^(ref|n[ºo°.]* ?asunto)/i], ["expediente_titulo", /asunto|descripci|t[ií]tulo/i], ["expediente_materia", /materia/i],
  ["expediente_jurisdiccion", /jurisdicci|orden/i], ["expediente_organo", /juzgado|[oó]rgano/i], ["expediente_autos", /autos|procedimiento/i],
  ["expediente_estado", /estado|situaci/i], ["expediente_fecha_apertura", /alta|apertura|fecha/i],
];
function mapeoSimulado(p: Peticion): Record<string, string | null> {
  const { cabeceras } = JSON.parse(p.contenido.tipo === "texto" ? p.contenido.texto : "{}") as { cabeceras: string[] };
  const mapeo: Record<string, string | null> = Object.fromEntries(PISTAS_MAPEO.map(([campo]) => [campo, null]));
  const usadas = new Set<string>();
  for (const [campo, re] of PISTAS_MAPEO) {
    const c = cabeceras.find((x) => re.test(x) && !usadas.has(x));
    if (c) {
      mapeo[campo] = c;
      usadas.add(c);
    }
  }
  return mapeo;
}

export const proveedorSimulado: Proveedor = {
  nombre: "simulado",
  modelo: "simulado",
  async leer(p: Peticion): Promise<Respuesta> {
    const nombre = p.nombreArchivo ?? "";
    if (nombre.includes("falla-una-vez") && !fallados.has(nombre)) {
      fallados.add(nombre);
      throw new ErrorProveedor("Fallo simulado", false, 400);
    }
    if (nombre.startsWith("mapeo:")) return { salida: mapeoSimulado(p), modelo: "simulado", tokensEntrada: 0, tokensSalida: 0 };
    const salida = nombre.includes("invalida") ? { tipo_documental: "recurso de casación" } : extraccionSimulada(p);
    return { salida, modelo: "simulado", tokensEntrada: 0, tokensSalida: 0 };
  },
  async conversar(p: PeticionChat): Promise<RespuestaChat> {
    return conversacionSimulada(p);
  },
};

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const dicho = (fecha: string) => `el ${Number(fecha.slice(8, 10))} de ${MESES[Number(fecha.slice(5, 7)) - 1]}`;

/**
 * «Salgo del juzgado» simulado (e2e): con un expediente abierto, las cuatro propuestas de un dictado en una sola
 * respuesta, con fechas futuras relativas a hoy (para que el servidor las valide como las del modelo real).
 * Sin expediente, pregunta cuál.
 */
function dictadoSimulado(
  p: PeticionChat,
  llamarVarias: (l: Array<[string, unknown]>) => RespuestaChat,
  fin: (t: string) => RespuestaChat,
): RespuestaChat {
  const expediente = /EXPEDIENTE ABIERTO[\s\S]*?id ([0-9a-f-]{36})/.exec(p.sistema)?.[1];
  const hoy = /\((\d{4}-\d{2}-\d{2}), hora de Madrid\)/.exec(p.sistema)?.[1];
  if (!expediente || !hoy) return fin("¿De qué expediente es este dictado? Dime el número.");
  const vista = sumarDias(hoy, 45);
  const limite = sumarDias(hoy, 20);
  return llamarVarias([
    ["proponer_anotacion", { expediente_id: expediente, tipo: "nota", texto: "Vista suspendida por el juzgado; se fija nueva fecha." }],
    ["proponer_evento", { accion: "crear", expediente_id: expediente, tipo: "senalamiento", titulo: "Vista (nueva fecha tras la suspensión)", fecha: vista, hora: "10:00", fecha_dicha: `${dicho(vista)} a las diez` }],
    ["proponer_tarea", { expediente_id: expediente, titulo: "Pedir el informe pericial", fecha_limite: limite, fecha_dicha: `antes del día ${Number(limite.slice(8, 10))} de ${MESES[Number(limite.slice(5, 7)) - 1]}` }],
    ["proponer_borrador", { clase: "correo", expediente_id: expediente, asunto: "Su juicio se ha aplazado", texto: "Le escribo para contarle que el juez ha aplazado la vista. Le confirmaremos la nueva fecha." }],
  ]);
}

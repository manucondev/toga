import { ErrorProveedor, type Peticion, type Proveedor, type Respuesta } from "@/lib/ai/proveedor";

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

export const proveedorSimulado: Proveedor = {
  nombre: "simulado",
  modelo: "simulado",
  async leer(p: Peticion): Promise<Respuesta> {
    const nombre = p.nombreArchivo ?? "";
    if (nombre.includes("falla-una-vez") && !fallados.has(nombre)) {
      fallados.add(nombre);
      throw new ErrorProveedor("Fallo simulado", false, 400);
    }
    const salida = nombre.includes("invalida") ? { tipo_documental: "recurso de casación" } : extraccionSimulada(p);
    return { salida, modelo: "simulado", tokensEntrada: 0, tokensSalida: 0 };
  },
};

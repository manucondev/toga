import { z } from "zod/v4";
import { TIPOS_DOCUMENTALES, type Extraccion } from "@/lib/ai/extraccion/esquema";
import type { PropuestaGuardada } from "@/lib/ai/extraccion/leer";
import { normalizarDocumentoIdentidad, validarDocumentoIdentidad } from "@/lib/dni";
import { ROLES_PARTE } from "@/lib/vocabulario";

/**
 * Revisión de la propuesta de la IA (CA-2.5, CA-2.8, CA-2.9). Datos que el abogado acepta, corrige o descarta
 * y que, al aceptarlos, se aplican a su ficha: tipo documental (documento), órgano y número de autos
 * (expediente), datos del cliente (cliente) y cada parte (expediente). Las fechas, los importes y el resumen
 * solo se muestran: convertir una fecha en plazo es de la capa 3.
 */
export type ClaveDato = "tipo_documental" | "organo" | "numero_autos" | "cliente_detectado" | `partes.${number}`;

/** Claves que hay que resolver para que el documento pase a `revisado`. Sin expediente, nada va al expediente. */
export function datosPendientes(datos: Extraccion, conExpediente: boolean): ClaveDato[] {
  const claves: ClaveDato[] = ["tipo_documental"];
  if (conExpediente && datos.organo) claves.push("organo");
  if (conExpediente && datos.numero_autos) claves.push("numero_autos");
  if (Object.values(datos.cliente_detectado).some((v) => v !== null)) claves.push("cliente_detectado");
  if (conExpediente) datos.partes.forEach((_, i) => claves.push(`partes.${i}`));
  return claves;
}

/** Lo que hay ahora en las fichas, para comparar con lo propuesto. */
export type ValoresActuales = {
  tipo_documental: string | null;
  organo: string | null;
  numero_autos: string | null;
  cliente: Record<"nombre" | "documento" | "email" | "telefono" | "direccion", string | null>;
};

const comparable = (v: string | null) => (v ?? "").normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();
/** Mismo valor, sin contar mayúsculas ni espacios de más. */
export const iguales = (a: string | null, b: string | null) => comparable(a) === comparable(b);

/**
 * Datos pendientes cuya propuesta ya es lo que hay en la ficha (M1): no hace falta aceptarlos. El cliente
 * coincide si coinciden todos los campos que propone la IA. Las partes siempre se añaden, así que no cuentan.
 */
export function datosQueCoinciden(datos: Extraccion, conExpediente: boolean, actuales: ValoresActuales): ClaveDato[] {
  return datosPendientes(datos, conExpediente).filter((clave) => {
    if (clave === "tipo_documental") return datos.tipo_documental === actuales.tipo_documental;
    if (clave === "organo") return iguales(datos.organo, actuales.organo);
    if (clave === "numero_autos") return iguales(datos.numero_autos, actuales.numero_autos);
    if (clave === "cliente_detectado") {
      return (Object.entries(datos.cliente_detectado) as [keyof ValoresActuales["cliente"], string | null][])
        .filter(([, v]) => v !== null)
        .every(([k, v]) =>
          k === "documento"
            ? normalizarDocumentoIdentidad(v ?? "") === normalizarDocumentoIdentidad(actuales.cliente.documento ?? "")
            : iguales(v, actuales.cliente[k]),
        );
    }
    return false;
  });
}

/** Rol de una parte del expediente, sugerido a partir del rol libre que da la IA. El abogado lo puede corregir. */
export function rolSugerido(rolIa: string): keyof typeof ROLES_PARTE {
  const r = rolIa.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  if (/procurador/.test(r)) return "procurador_contrario";
  if (/perit/.test(r)) return "perito";
  if (/testig/.test(r)) return "testigo";
  if (/demandad|contrari|denunciad|querellad|ejecutad|recurrid|deudor|arrendador|empresa/.test(r)) return "contrario";
  return "otro";
}

const texto = (max: number) => z.string().trim().min(1).max(max);
const textoOpcional = (max: number) => z.string().trim().max(max).nullable().transform((v) => (v ? v : null));
const documentoValido = z
  .string()
  .nullable()
  .refine((v) => v === null || v.trim() === "" || validarDocumentoIdentidad(v).valido, "El DNI, NIE o CIF no es válido.")
  .transform((v) => (v && v.trim() ? normalizarDocumentoIdentidad(v) : null));

const ROLES = Object.keys(ROLES_PARTE) as [keyof typeof ROLES_PARTE, ...(keyof typeof ROLES_PARTE)[]];

/** Esquema del valor que se aplica, por dato (CA-9.3): el propuesto o el corregido por el abogado. */
const VALORES = {
  tipo_documental: z.enum(TIPOS_DOCUMENTALES),
  organo: texto(200),
  numero_autos: texto(100),
  cliente_detectado: z.object({
    nombre: textoOpcional(200),
    documento: documentoValido,
    email: z.email().nullable().or(z.literal("").transform(() => null)),
    telefono: textoOpcional(30),
    direccion: textoOpcional(300),
  }),
  parte: z.object({ nombre: texto(200), rol: z.enum(ROLES), documento: documentoValido }),
};

export type ValorParte = z.output<typeof VALORES.parte>;
export type ValorCliente = z.output<typeof VALORES.cliente_detectado>;

const esquemaEntrada = z.object({
  documentoId: z.uuid(),
  clave: z.string().max(40),
  decision: z.enum(["aceptar", "descartar"]),
  valor: z.unknown().optional(),
  confirmar: z.boolean().optional(),
});

export type Resolucion = {
  ok: true;
  documentoId: string;
  clave: ClaveDato;
  decision: "aceptar" | "descartar";
  valor: unknown;
  confirmar?: boolean;
};

/**
 * Valida lo que envía la acción: el dato tiene que existir en la propuesta, aplicarse a una ficha y no estar
 * resuelto; el valor (el propuesto o el corregido) pasa por su esquema.
 */
export function validarResolucion(
  entrada: unknown,
  propuesta: PropuestaGuardada,
  conExpediente: boolean,
): Resolucion | { ok: false; motivo: string } {
  const e = esquemaEntrada.safeParse(entrada);
  if (!e.success) return { ok: false, motivo: "Petición no válida." };
  const { documentoId, decision, confirmar } = e.data;
  const clave = datosPendientes(propuesta.datos, conExpediente).find((c) => c === e.data.clave);
  if (!clave) return { ok: false, motivo: "Ese dato no está en la propuesta o no se puede aplicar." };
  if (propuesta.revision[clave]) return { ok: false, motivo: "Ese dato ya está resuelto." };
  const base = { ok: true as const, documentoId, clave, decision, ...(confirmar ? { confirmar } : {}) };
  if (decision === "descartar") return { ...base, valor: null };

  const d = propuesta.datos;
  let propuesto: unknown;
  let esquema: z.ZodType;
  if (clave.startsWith("partes.")) {
    const p = d.partes[Number(clave.slice("partes.".length))];
    propuesto = { nombre: p.nombre, rol: rolSugerido(p.rol), documento: p.documento };
    esquema = VALORES.parte;
  } else {
    const k = clave as Exclude<ClaveDato, `partes.${number}`>;
    propuesto = d[k];
    esquema = VALORES[k];
  }
  const v = esquema.safeParse(e.data.valor === undefined ? propuesto : e.data.valor);
  if (!v.success) return { ok: false, motivo: v.error.issues[0]?.message ?? "Valor no válido." };
  return { ...base, valor: v.data };
}

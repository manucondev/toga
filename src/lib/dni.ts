/**
 * DNI, NIE y CIF: normalización y validación (CA-0.7).
 * La función SQL `normalizar_documento_identidad` replica `normalizarDocumentoIdentidad`.
 */

/** Mayúsculas y solo letras y dígitos: "12.345.678-z" -> "12345678Z". */
export function normalizarDocumentoIdentidad(valor: string): string {
  return valor.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export type TipoDocumentoIdentidad = "DNI" | "NIE" | "CIF";
export type ResultadoValidacion = { valido: boolean; tipo: TipoDocumentoIdentidad | null };

const LETRAS_DNI = "TRWAGMYFPDXBNJZSQVHLCKE";

function letraDni(numero: string): string {
  return LETRAS_DNI[Number(numero) % 23];
}

export function validarDocumentoIdentidad(valor: string): ResultadoValidacion {
  const v = normalizarDocumentoIdentidad(valor);
  const dni = /^(\d{8})([A-Z])$/.exec(v);
  if (dni) return { valido: letraDni(dni[1]) === dni[2], tipo: "DNI" };
  const nie = /^([XYZ])(\d{7})([A-Z])$/.exec(v);
  if (nie) {
    const numero = String("XYZ".indexOf(nie[1])) + nie[2];
    return { valido: letraDni(numero) === nie[3], tipo: "NIE" };
  }
  const cif = /^([ABCDEFGHJNPQRSUVW])(\d{7})([0-9A-J])$/.exec(v);
  if (cif) return { valido: controlCifValido(cif[1], cif[2], cif[3]), tipo: "CIF" };
  return { valido: false, tipo: null };
}

const LETRAS_CONTROL_CIF = "JABCDEFGHI";

function controlCifValido(tipo: string, cifras: string, control: string): boolean {
  let suma = 0;
  for (let i = 0; i < 7; i++) {
    const n = Number(cifras[i]);
    if (i % 2 === 0) {
      const doble = n * 2;
      suma += Math.floor(doble / 10) + (doble % 10);
    } else {
      suma += n;
    }
  }
  const digito = (10 - (suma % 10)) % 10;
  const esperadoDigito = String(digito);
  const esperadoLetra = LETRAS_CONTROL_CIF[digito];
  if ("ABEH".includes(tipo)) return control === esperadoDigito;
  if ("NPQRSW".includes(tipo)) return control === esperadoLetra;
  return control === esperadoDigito || control === esperadoLetra;
}

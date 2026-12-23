/** Casos de normalización compartidos por los tests de TS y de SQL (`sql_y_ts_normalizan_igual`). Datos ficticios. */
export const CASOS_NORMALIZACION: ReadonlyArray<readonly [entrada: string, esperado: string]> = [
  ["12.345.678-z", "12345678Z"],
  [" x 1234567 l ", "X1234567L"],
  ["b-1234567/4", "B12345674"],
  ["Y.1234567.x", "Y1234567X"],
  ["\t12345678Z\n", "12345678Z"],
  ["", ""],
];

/**
 * Casos de validación compartidos por TS y SQL (`sql_y_ts_validan_igual`). Controles calculados a mano en
 * src/lib/dni.test.ts. Datos ficticios.
 */
export const CASOS_VALIDACION: ReadonlyArray<readonly [valor: string, valido: boolean]> = [
  ["12345678Z", true],
  ["12345678A", false],
  ["X1234567L", true],
  ["X1234567T", false],
  ["Y1234567X", true],
  ["B12345674", true],
  ["B12345675", false],
  ["Q1234567D", true],
  ["A1234567D", false],
  ["Q12345674", false],
  ["1234", false],
  ["", false],
];

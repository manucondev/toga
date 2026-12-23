/** Casos de normalización compartidos por los tests de TS y de SQL (`sql_y_ts_normalizan_igual`). Datos ficticios. */
export const CASOS_NORMALIZACION: ReadonlyArray<readonly [entrada: string, esperado: string]> = [
  ["12.345.678-z", "12345678Z"],
  [" x 1234567 l ", "X1234567L"],
  ["b-1234567/4", "B12345674"],
  ["Y.1234567.x", "Y1234567X"],
  ["\t12345678Z\n", "12345678Z"],
  ["", ""],
];

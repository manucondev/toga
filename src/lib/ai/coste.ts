/**
 * Coste estimado de una llamada, en dólares, a partir de los tokens (registro_ia.coste_estimado).
 * Precios por millón de tokens. Fuente: documentación oficial de modelos y precios de Claude, consultada el
 * 23-12-2026 (spec §7.1). Haiku 5.5: tarifa hasta 100.000 tokens de entrada, que una lectura no supera.
 */
const PRECIOS: Record<string, { entrada: number; salida: number }> = {
  "claude-haiku-5-5": { entrada: 0.1, salida: 0.5 },
  "claude-sonnet-5-6": { entrada: 2, salida: 10 },
};

/** La API puede devolver el identificador con fecha (claude-haiku-5-5-AAAAMMDD): se busca por prefijo. */
export function costeEstimado(modelo: string, tokensEntrada: number, tokensSalida: number): number {
  const clave = Object.keys(PRECIOS).find((m) => modelo === m || modelo.startsWith(`${m}-`));
  if (!clave) return 0; // proveedor simulado
  const p = PRECIOS[clave];
  return (tokensEntrada * p.entrada + tokensSalida * p.salida) / 1_000_000;
}

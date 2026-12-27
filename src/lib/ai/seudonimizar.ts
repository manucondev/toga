/**
 * Seudonimización del texto que se envía a un modelo (spec §7.3, CA-7.5).
 *
 * Los datos del expediente y los patrones sueltos se sustituyen por fichas como `[CLIENTE_1A2B]`. El código de
 * cada ficha es aleatorio (no un hash del dato), así no se puede deducir el dato a partir de la ficha.
 * El mapa es JSON plano: se puede guardar y reutilizar para que las fichas sean estables en una conversación.
 */

export type TipoEntidad = "CLIENTE" | "CONTRARIO" | "PARTE" | "DNI" | "EMAIL" | "TELEFONO" | "DIRECCION";
export type Entidad = { tipo: TipoEntidad; valor: string };

export type Mapa = {
  /** ficha → texto exacto que sustituyó */
  fichas: Record<string, string>;
  /** tipo + dato normalizado → código de 4 cifras hexadecimales */
  codigos: Record<string, string>;
};

export function mapaVacio(): Mapa {
  return { fichas: {}, codigos: {} };
}

const VARIANTES: Record<string, string> = {
  a: "aáàäâ", e: "eéèëê", i: "iíìïî", o: "oóòöô", u: "uúùüû", n: "nñ", c: "cç",
};

function sinTildes(v: string): string {
  return v.normalize("NFD").replace(/\p{M}/gu, "");
}

function escapar(c: string): string {
  return c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Patrón de un nombre o dirección: sin distinguir mayúsculas ni tildes, con cualquier espacio entre palabras. */
function patronTexto(valor: string): string {
  let p = "";
  for (const c of valor.trim()) {
    if (/\s/.test(c)) {
      if (!p.endsWith("\\s+")) p += "\\s+";
      continue;
    }
    const base = sinTildes(c).toLowerCase();
    p += VARIANTES[base] ? `[${VARIANTES[base]}]` : escapar(c);
  }
  return p;
}

/** Ni letra ni cifra pegada por delante o por detrás: «Ana» no casa dentro de «Mariana». */
function conLimites(patron: string): RegExp {
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${patron})(?![\\p{L}\\p{N}])`, "giu");
}

function claveNormalizada(valor: string): string {
  return sinTildes(valor).toLowerCase().replace(/\s+/g, " ").trim();
}

function codigoNuevo(mapa: Mapa): string {
  const usados = new Set(Object.values(mapa.codigos));
  for (;;) {
    const bytes = crypto.getRandomValues(new Uint8Array(2));
    const codigo = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
    if (!usados.has(codigo)) return codigo;
  }
}

/**
 * Ficha para un texto encontrado. El mismo dato lleva el mismo código; si aparece escrito de otra forma
 * («ELENA POPESCU»), la ficha añade un ordinal (`[CLIENTE_1A2B_2]`) para que la vuelta sea exacta.
 */
function fichaPara(mapa: Mapa, tipo: string, clave: string, encontrado: string): string {
  const k = `${tipo}:${clave}`;
  const codigo = (mapa.codigos[k] ??= codigoNuevo(mapa));
  const base = `${tipo}_${codigo}`;
  let n = 1;
  for (;;) {
    const ficha = n === 1 ? `[${base}]` : `[${base}_${n}]`;
    const actual = mapa.fichas[ficha];
    if (actual === undefined) {
      mapa.fichas[ficha] = encontrado;
      return ficha;
    }
    if (actual === encontrado) return ficha;
    n++;
  }
}

const SEP = "[\\s.-]?";

/** Patrones sueltos (spec §7.3, punto 2). Se aplican después de las entidades conocidas, en este orden. */
const PATRONES: ReadonlyArray<{ tipo: string; re: RegExp; clave: (m: string) => string }> = [
  { tipo: "EMAIL", re: /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/giu, clave: (m) => m.toLowerCase() },
  {
    tipo: "IBAN",
    re: conLimites(`[A-Z]{2}\\d{2}(?:\\s?[A-Z0-9]{4}){3,7}(?:\\s?[A-Z0-9]{1,3})?`),
    clave: (m) => m.replace(/\s/g, "").toUpperCase(),
  },
  {
    tipo: "DNI",
    // DNI (8 cifras y letra), NIE (X/Y/Z, 7 cifras y letra) y CIF (letra, 7 cifras y control), con puntos o guiones.
    re: conLimites(
      `\\d{2}${SEP}\\d{3}${SEP}\\d{3}${SEP}[A-Z]|[XYZ]${SEP}\\d{7}${SEP}[A-Z]|[ABCDEFGHJNPQRSUVW]${SEP}\\d{7}${SEP}[0-9A-J]`,
    ),
    clave: (m) => m.replace(/[^0-9A-Za-z]/g, "").toUpperCase(),
  },
  {
    tipo: "TELEFONO",
    // Fijos y móviles españoles de 9 cifras, con o sin +34, agrupados 3-3-3 o 3-2-2-2.
    re: conLimites(`(?:\\+34[\\s.-]?)?[6789]\\d{2}(?:[\\s.-]?\\d{3}[\\s.-]?\\d{3}|[\\s.-]?\\d{2}[\\s.-]?\\d{2}[\\s.-]?\\d{2})`),
    clave: (m) => m.replace(/\D/g, "").replace(/^34(?=\d{9}$)/, ""),
  },
];

export function seudonimizar(texto: string, entidades: Entidad[], mapa: Mapa = mapaVacio()): { texto: string; mapa: Mapa } {
  let t = texto;
  const ordenadas = [...entidades].filter((e) => e.valor.trim().length >= 3).sort((a, b) => b.valor.length - a.valor.length);
  for (const e of ordenadas) {
    const clave = claveNormalizada(e.valor);
    t = t.replace(conLimites(patronTexto(e.valor)), (m) => fichaPara(mapa, e.tipo, clave, m));
  }
  for (const p of PATRONES) {
    t = t.replace(p.re, (m) => fichaPara(mapa, p.tipo, p.clave(m), m));
  }
  return { texto: t, mapa };
}

const FICHA = /\[[A-Z]+_[0-9A-F]{4}(?:_\d+)?\]/g;

/**
 * Deshace la sustitución en un texto o, en profundidad, en objetos y listas. Una ficha que no está en el mapa
 * (inventada por el modelo o de otro expediente) se deja tal cual: nunca se restaura a un dato real ajeno.
 */
export function restaurar<T>(valor: T, mapa: Mapa): T {
  if (typeof valor === "string") {
    return valor.replace(FICHA, (f) => (Object.hasOwn(mapa.fichas, f) ? mapa.fichas[f] : f)) as T;
  }
  if (Array.isArray(valor)) return valor.map((v) => restaurar(v, mapa)) as T;
  if (typeof valor === "object" && valor !== null) {
    return Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, restaurar(v, mapa)])) as T;
  }
  return valor;
}

/** Fichas que siguen en un valor (a cualquier profundidad) tras restaurar: inventadas o ajenas (spec §7.3). */
export function fichasSinRestaurar(valor: unknown): string[] {
  if (typeof valor === "string") return valor.match(FICHA) ?? [];
  if (Array.isArray(valor)) return valor.flatMap(fichasSinRestaurar);
  if (typeof valor === "object" && valor !== null) return Object.values(valor).flatMap(fichasSinRestaurar);
  return [];
}

/**
 * Seudonimiza un resultado en JSON valor a valor (no el texto serializado: JSON escapa comillas y saltos de línea y
 * el dato escapado ya no coincidiría con el conocido). Si no es JSON, como texto.
 */
export function seudonimizarJson(texto: string, entidades: Entidad[], mapa: Mapa): string {
  const valor = (v: unknown): unknown =>
    typeof v === "string"
      ? seudonimizar(v, entidades, mapa).texto
      : Array.isArray(v)
        ? v.map(valor)
        : v && typeof v === "object"
          ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, valor(x)]))
          : v;
  try {
    return JSON.stringify(valor(JSON.parse(texto)));
  } catch {
    return seudonimizar(texto, entidades, mapa).texto;
  }
}

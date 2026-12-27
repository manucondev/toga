/**
 * Eval de extracción (CA-2.7). Llama al modelo real: `npm run eval:extraccion`, con ANTHROPIC_API_KEY de
 * DESARROLLO (nunca la de la demo, CA-7.1). En GitHub Actions: workflow «Eval de extracción» (manual).
 *
 * Misma tubería que producción: el documento se genera con el seed, se extrae su texto como en la subida, se
 * seudonimiza con los datos del expediente y pasa por extraer() (reintentos, restauración y validación).
 * Escribe la precisión por campo (y en el resumen del job si existe GITHUB_STEP_SUMMARY) y falla si no se
 * alcanza el umbral: tipo documental ≥ 90 % y fechas ≥ 85 %.
 */
import { appendFileSync } from "node:fs";
import { expect, it } from "vitest";
import { extraer } from "@/lib/ai/extraccion/leer";
import type { Extraccion } from "@/lib/ai/extraccion/esquema";
import { costeEstimado } from "@/lib/ai/coste";
import { elegirProveedor, type Contenido } from "@/lib/ai/proveedor";
import { seudonimizar, type Entidad, type Mapa } from "@/lib/ai/seudonimizar";
import { extraerTexto } from "@/lib/documentos/extraer-texto";
import type { DocumentoConContexto } from "../../supabase/seed/datos";
import { generarDocumento } from "../../supabase/seed/documentos";
import { casos } from "./casos";
import { CAMPOS, codigoSalida, puntuarCaso, resumir, UMBRALES, type PuntuacionCaso } from "./puntuar";

function entidades(doc: DocumentoConContexto): Entidad[] {
  const c = doc.cliente;
  return [
    { tipo: "CLIENTE", valor: c.nombre },
    { tipo: "DNI", valor: c.documento_identidad },
    { tipo: "EMAIL", valor: c.email },
    { tipo: "TELEFONO", valor: c.telefono },
    { tipo: "DIRECCION", valor: c.direccion },
    ...doc.expediente.partes.flatMap((p): Entidad[] => [
      { tipo: p.rol === "contrario" ? "CONTRARIO" : "PARTE", valor: p.nombre },
      ...(p.documento_identidad ? [{ tipo: "DNI" as const, valor: p.documento_identidad }] : []),
    ]),
  ];
}

const pct = (v: number | null) => (v === null ? "—" : `${Math.round(v * 100)} %`);

it("eval_extraccion", async () => {
  const proveedor = elegirProveedor();
  const filas: string[] = [];
  const puntuaciones: PuntuacionCaso[] = [];
  let tokensEntrada = 0;
  let tokensSalida = 0;

  for (const { doc, esperado } of casos()) {
    const generado = await generarDocumento(doc);
    const texto = (await extraerTexto(generado.bytes, generado.mime).catch(() => null))?.trim();
    let contenido: Contenido;
    let mapa: Mapa | null = null;
    if (texto) {
      const s = seudonimizar(texto, entidades(doc));
      contenido = { tipo: "texto", texto: s.texto };
      mapa = s.mapa;
    } else {
      contenido = { tipo: "pdf", base64: Buffer.from(generado.bytes).toString("base64") };
    }

    let obtenido: Extraccion | null = null;
    let nota = "";
    try {
      const r = await extraer({
        proveedor, contenido, mapa, nombreArchivo: generado.nombreArchivo,
        registrar: async (resultado, resp, detalle) => {
          tokensEntrada += resp?.tokensEntrada ?? 0;
          tokensSalida += resp?.tokensSalida ?? 0;
          if (resultado !== "ok") nota = `${resultado}: ${detalle ?? ""}`.slice(0, 120);
        },
      });
      obtenido = r?.datos ?? null;
    } catch (e) {
      nota = `error: ${e instanceof Error ? e.message : String(e)}`.slice(0, 120);
    }
    const p = puntuarCaso(esperado, obtenido, texto || undefined);
    puntuaciones.push(p);
    filas.push(`| ${doc.clave} | ${doc.tipo} → ${esperado.tipo_documental} | ${obtenido?.tipo_documental ?? "—"} | ${CAMPOS.slice(1).map((c) => pct(p[c])).join(" | ")} | ${nota.replace(/\|/g, "/")} |`);
  }

  const r = resumir(puntuaciones);
  const informe = [
    `## Eval de extracción · ${proveedor.modelo} · ${new Date().toISOString().slice(0, 10)}`,
    "",
    "| Campo | Precisión | Umbral |",
    "|---|---|---|",
    ...CAMPOS.map((c) => `| ${c} | ${pct(r[c])} | ${UMBRALES[c] ? `≥ ${pct(UMBRALES[c]!)}` : ""} |`),
    "",
    `${puntuaciones.length} documentos · ${tokensEntrada} tokens de entrada y ${tokensSalida} de salida · coste estimado ${costeEstimado(proveedor.modelo, tokensEntrada, tokensSalida).toFixed(4)} $`,
    "",
    "| Caso | Tipo (seed → esperado) | Obtenido | Fechas | Partes | Órgano | Autos | Importes | Plazo | Nota |",
    "|---|---|---|---|---|---|---|---|---|---|",
    ...filas,
  ].join("\n");
  console.log(informe);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${informe}\n`);

  expect(codigoSalida(r), "Por debajo del umbral de CA-2.7").toBe(0);
}, 15 * 60_000);

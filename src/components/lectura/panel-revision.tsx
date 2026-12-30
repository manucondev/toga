"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { cerrarCoincidentes, resolverDato } from "@/app/(app)/documentos/lectura-acciones";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { Extraccion } from "@/lib/ai/extraccion/esquema";
import { iguales, rolSugerido, type ClaveDato, type ValoresActuales } from "@/lib/ai/extraccion/revision";
import { describirCoincidencia, type Coincidencia } from "@/lib/conflictos/mensajes";
import { fechaCorta, ROLES_PARTE, TIPOS_DOCUMENTALES } from "@/lib/vocabulario";

export type { ValoresActuales };

type Props = {
  documentoId: string;
  datos: Extraccion;
  revision: Record<string, "aceptado" | "descartado">;
  pendientes: ClaveDato[];
  actuales: ValoresActuales;
  /** Pendientes cuya propuesta ya está en la ficha: se enseñan como «Ya coincide», sin botones (M1). */
  coinciden: ClaveDato[];
  puedeEditar: boolean;
};

const CAMPOS_CLIENTE = [
  ["nombre", "Nombre"],
  ["documento", "DNI, NIE o CIF"],
  ["email", "Email"],
  ["telefono", "Teléfono"],
  ["direccion", "Dirección"],
] as const;

const euros = (n: number) => n.toLocaleString("es-ES", { style: "currency", currency: "EUR" });

function titulo(clave: ClaveDato, datos: Extraccion): string {
  if (clave === "tipo_documental") return "Tipo documental";
  if (clave === "organo") return "Órgano judicial (al expediente)";
  if (clave === "numero_autos") return "Número de autos (al expediente)";
  if (clave === "cliente_detectado") return "Datos del cliente (a su ficha)";
  return `Parte: ${datos.partes[Number(clave.split(".")[1])].nombre}`;
}

/**
 * Propuesta de la IA para revisar (CA-2.5, CA-2.8). Cada dato se acepta, se corrige o se descarta; hasta
 * entonces nada llega a las fichas. El resumen, las fechas y los importes solo se muestran.
 */
export function PanelRevision({ documentoId, datos, revision, pendientes, actuales, coinciden, puedeEditar }: Props) {
  // Si lo único que queda sin resolver ya coincide con la ficha, basta un clic para darlo por revisado.
  const sinResolver = pendientes.filter((c) => !revision[c]);
  const soloCoinciden = sinResolver.length > 0 && sinResolver.every((c) => coinciden.includes(c));
  return (
    <Card className="t-aparece">
      <CardHeader>
        <CardTitle className="text-base">Propuesta de la IA</CardTitle>
        <p className="text-sm text-muted-foreground">
          {puedeEditar
            ? "Nada se guarda hasta que lo aceptes. La IA puede equivocarse."
            : "Lo revisa un abogado o un socio. La IA puede equivocarse."}
        </p>
      </CardHeader>
      <CardContent className="flex flex-col gap-5 text-sm">
        <section aria-label="Resumen">
          <h3 className="font-medium">Resumen</h3>
          <p className="whitespace-pre-line">{datos.resumen}</p>
        </section>

        {(datos.fechas.length > 0 || datos.importes.length > 0) && (
          <section aria-label="Fechas e importes" className="flex flex-col gap-1">
            <h3 className="font-medium">Fechas e importes</h3>
            <ul className="list-disc pl-5">
              {datos.fechas.map((f, i) => (
                <li key={`f${i}`}>{fechaCorta(f.fecha)}: {f.significado}</li>
              ))}
              {datos.importes.map((m, i) => (
                <li key={`i${i}`}>{euros(m.cantidad)}: {m.concepto}</li>
              ))}
            </ul>
          </section>
        )}

        <section aria-label="Datos para las fichas" className="flex flex-col gap-3">
          <h3 className="font-medium">Datos para las fichas</h3>
          {pendientes.map((clave) => (
            <Dato
              key={clave}
              clave={clave}
              documentoId={documentoId}
              datos={datos}
              actuales={actuales}
              resuelto={revision[clave]}
              coincide={coinciden.includes(clave)}
              puedeEditar={puedeEditar}
            />
          ))}
          {puedeEditar && soloCoinciden && <MarcarRevisado documentoId={documentoId} />}
        </section>
      </CardContent>
    </Card>
  );
}

function Dato({
  clave,
  documentoId,
  datos,
  actuales,
  resuelto,
  coincide,
  puedeEditar,
}: {
  clave: ClaveDato;
  documentoId: string;
  datos: Extraccion;
  actuales: ValoresActuales;
  resuelto: "aceptado" | "descartado" | undefined;
  coincide: boolean;
  puedeEditar: boolean;
}) {
  // Lo aceptado se queda como «Aceptado» (después de aceptarlo, claro que coincide).
  const yaEstaba = coincide && resuelto !== "aceptado";
  const router = useRouter();
  const [enviando, iniciar] = useTransition();
  const [corrigiendo, setCorrigiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflictos, setConflictos] = useState<Coincidencia[] | null>(null);
  const esParte = clave.startsWith("partes.");
  const parte = esParte ? datos.partes[Number(clave.split(".")[1])] : null;
  const [valor, setValor] = useState<Record<string, string>>(() => valorInicial(clave, datos));

  const enviar = (decision: "aceptar" | "descartar", confirmar = false) =>
    iniciar(async () => {
      const r = await resolverDato({
        documentoId,
        clave,
        decision,
        ...(decision === "aceptar" && corrigiendo ? { valor: valorParaEnviar(clave, valor) } : {}),
        ...(confirmar ? { confirmar: true } : {}),
      });
      if (r.ok) {
        setError(null);
        setConflictos(null);
        router.refresh();
      } else if (r.conflictos) {
        setConflictos(r.conflictos);
      } else {
        setError(r.motivo);
      }
    });

  return (
    <div className="t-resuelta flex flex-col gap-2 rounded-2xl bg-bloque-hondo p-4" data-resuelta={resuelto || undefined} data-testid={`dato-${clave}`}>
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="font-medium">{titulo(clave, datos)}</span>
        {yaEstaba ? (
          <span className="ml-auto text-muted-foreground">Ya coincide</span>
        ) : (
          resuelto && <span role="status" className="t-aviso ml-auto text-muted-foreground">{resuelto === "aceptado" ? "Aceptado" : "Descartado"}</span>
        )}
      </div>
      {yaEstaba ? <Coincide clave={clave} datos={datos} /> : <Comparacion clave={clave} datos={datos} actuales={actuales} />}
      {esParte && parte && <p>Rol propuesto: {ROLES_PARTE[rolSugerido(parte.rol)]} (en el documento: {parte.rol})</p>}

      {corrigiendo && !resuelto && <Correccion clave={clave} valor={valor} setValor={setValor} />}

      {conflictos && (
        <Alert className="border-amber-500/60 bg-amber-50 text-amber-950 dark:bg-amber-950/30 dark:text-amber-100">
          <AlertTitle>Posible conflicto de intereses</AlertTitle>
          <AlertDescription className="flex flex-col gap-2">
            <ul className="list-disc pl-5">
              {conflictos.map((c) => (
                <li key={`${c.origen}-${c.id}`}>{describirCoincidencia(c)}: {c.nombre}</li>
              ))}
            </ul>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => enviar("aceptar", true)} disabled={enviando}>Continuar igualmente</Button>
              <Button size="sm" variant="outline" onClick={() => setConflictos(null)}>Cancelar</Button>
            </div>
          </AlertDescription>
        </Alert>
      )}

      {puedeEditar && !resuelto && !yaEstaba && !conflictos && (
        <div className="t-sale flex flex-wrap gap-2" data-saliendo={enviando || undefined}>
          <Button size="sm" onClick={() => enviar("aceptar")} disabled={enviando}>
            {corrigiendo ? "Guardar corrección" : "Aceptar"}
          </Button>
          {!corrigiendo && (
            <Button size="sm" variant="outline" onClick={() => setCorrigiendo(true)} disabled={enviando}>Corregir</Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => enviar("descartar")} disabled={enviando}>Descartar</Button>
        </div>
      )}
      {error && <p role="status" className="t-aviso text-destructive">{error}</p>}
    </div>
  );
}
function MarcarRevisado({ documentoId }: { documentoId: string }) {
  const router = useRouter();
  const [enviando, iniciar] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        size="sm"
        disabled={enviando}
        onClick={() =>
          iniciar(async () => {
            const r = await cerrarCoincidentes(documentoId);
            if (r.ok) router.refresh();
            else setError(r.motivo);
          })
        }
      >
        Marcar revisado
      </Button>
      {error && <p role="status" className="t-aviso text-destructive">{error}</p>}
    </div>
  );
}

/** El valor que ya está en la ficha, en una línea. */
function Coincide({ clave, datos }: { clave: ClaveDato; datos: Extraccion }) {
  if (clave === "tipo_documental") return <p>{TIPOS_DOCUMENTALES[datos.tipo_documental as keyof typeof TIPOS_DOCUMENTALES] ?? datos.tipo_documental}</p>;
  if (clave === "organo") return <p>{datos.organo}</p>;
  if (clave === "numero_autos") return <p>{datos.numero_autos}</p>;
  return <p>{CAMPOS_CLIENTE.map(([k]) => datos.cliente_detectado[k]).filter(Boolean).join(" · ")}</p>;
}

function Comparacion({ clave, datos, actuales }: { clave: ClaveDato; datos: Extraccion; actuales: ValoresActuales }) {
  const fila = (etiqueta: string, actual: string | null, propuesto: string | null) => (
    <p key={etiqueta}>
      {etiqueta && <span className="text-muted-foreground">{etiqueta}: </span>}
      <span className="text-muted-foreground">ahora </span>
      {actual ?? "—"} <span className="text-muted-foreground">· propuesto </span>
      <strong>{propuesto ?? "—"}</strong>
    </p>
  );
  if (clave === "tipo_documental") {
    const t = (v: string | null) => (v ? (TIPOS_DOCUMENTALES[v as keyof typeof TIPOS_DOCUMENTALES] ?? v) : null);
    return fila("", t(actuales.tipo_documental), t(datos.tipo_documental));
  }
  if (clave === "organo") return fila("", actuales.organo, datos.organo);
  if (clave === "numero_autos") return fila("", actuales.numero_autos, datos.numero_autos);
  if (clave === "cliente_detectado") {
    return (
      <div>
        {CAMPOS_CLIENTE.filter(([k]) => datos.cliente_detectado[k] !== null && !iguales(datos.cliente_detectado[k], actuales.cliente[k])).map(([k, etiqueta]) =>
          fila(etiqueta, actuales.cliente[k], datos.cliente_detectado[k]),
        )}
      </div>
    );
  }
  const p = datos.partes[Number(clave.split(".")[1])];
  return <p>Se añadirá al expediente: <strong>{p.nombre}</strong>{p.documento ? ` (${p.documento})` : ""}</p>;
}

function valorInicial(clave: ClaveDato, d: Extraccion): Record<string, string> {
  if (clave === "cliente_detectado") {
    return Object.fromEntries(CAMPOS_CLIENTE.map(([k]) => [k, d.cliente_detectado[k] ?? ""]));
  }
  if (clave.startsWith("partes.")) {
    const p = d.partes[Number(clave.split(".")[1])];
    return { nombre: p.nombre, rol: rolSugerido(p.rol), documento: p.documento ?? "" };
  }
  const k = clave as "tipo_documental" | "organo" | "numero_autos";
  return { valor: d[k] ?? "" };
}

function valorParaEnviar(clave: ClaveDato, v: Record<string, string>): unknown {
  const nulo = (s: string) => (s.trim() ? s : null);
  if (clave === "cliente_detectado") return Object.fromEntries(CAMPOS_CLIENTE.map(([k]) => [k, nulo(v[k] ?? "")]));
  if (clave.startsWith("partes.")) return { nombre: v.nombre, rol: v.rol, documento: nulo(v.documento ?? "") };
  return v.valor;
}

function Correccion({ clave, valor, setValor }: { clave: ClaveDato; valor: Record<string, string>; setValor: (v: Record<string, string>) => void }) {
  const campo = (k: string, etiqueta: string) => (
    <label key={k} className="flex flex-col gap-1">
      <span className="text-muted-foreground">{etiqueta}</span>
      <Input value={valor[k] ?? ""} onChange={(e) => setValor({ ...valor, [k]: e.target.value })} />
    </label>
  );
  const selector = (k: string, etiqueta: string, opciones: Record<string, string>) => (
    <label key={k} className="flex flex-col gap-1">
      <span className="text-muted-foreground">{etiqueta}</span>
      <select className="h-9 rounded-lg border border-input bg-background px-2" value={valor[k]} onChange={(e) => setValor({ ...valor, [k]: e.target.value })}>
        {Object.entries(opciones).map(([v, t]) => (
          <option key={v} value={v}>{t}</option>
        ))}
      </select>
    </label>
  );
  if (clave === "tipo_documental") return selector("valor", "Tipo documental", TIPOS_DOCUMENTALES);
  if (clave === "cliente_detectado") return <div className="grid gap-2 sm:grid-cols-2">{CAMPOS_CLIENTE.map(([k, e]) => campo(k, e))}</div>;
  if (clave.startsWith("partes.")) {
    return (
      <div className="grid gap-2 sm:grid-cols-3">
        {campo("nombre", "Nombre")}
        {selector("rol", "Rol", ROLES_PARTE)}
        {campo("documento", "DNI, NIE o CIF")}
      </div>
    );
  }
  return campo("valor", clave === "organo" ? "Órgano judicial" : "Número de autos");
}

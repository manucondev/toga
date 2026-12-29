import Link from "next/link";
import { BotonRevocar, FormularioToken } from "@/components/mcp/tokens";
import { Detalles } from "@/components/detalles";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DIAS_VIGENCIA_TOKEN, estadoToken } from "@/lib/mcp/token";
import { crearClienteServidor } from "@/lib/supabase/servidor";

const dia = (iso: string) => new Date(iso).toLocaleDateString("es-ES", { timeZone: "Europe/Madrid", day: "numeric", month: "long", year: "numeric" });
const fecha = (iso: string | null) => (iso ? new Date(iso).toLocaleString("es-ES", { timeZone: "Europe/Madrid", dateStyle: "short", timeStyle: "short" }) : "nunca");

/** «Conecta tu IA» (CA-5.8, CA-5.9): tokens personales y pasos para añadir Toga como conector en Claude. */
export default async function ConectaTuIa() {
  const supabase = await crearClienteServidor();
  // «*»: así la página funciona antes y después de la migración 21 (caduca_at, M-4).
  const { data: tokens } = await supabase.from("tokens_mcp").select("*").order("created_at", { ascending: false });
  const dominio = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "toga-seven.vercel.app";
  const url = `https://${dominio}/api/mcp`;

  return (
    <section className="flex max-w-3xl flex-col gap-4">
      <div>
        <h1 className="text-[30px] leading-[1.15]">Conecta tu IA</h1>
        <p className="text-sm text-muted-foreground">Tu IA ve lo mismo que tú en Toga y solo propone.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">1. Genera un token personal</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <FormularioToken />
          <p className="text-xs text-muted-foreground">Caduca a los {DIAS_VIGENCIA_TOKEN} días.</p>
          {(tokens ?? []).length > 0 && (
            <ul className="flex flex-col gap-2 text-sm" data-testid="tokens">
              {(tokens ?? []).map((t) => {
                const e = estadoToken(t);
                return (
                <li key={t.id} className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{t.nombre}</span>
                  <code className="text-xs text-muted-foreground">{t.prefijo}…</code>
                  <span className="text-muted-foreground">
                    creado {fecha(t.created_at)}, último uso {fecha(t.ultimo_uso)}
                    {e.estado === "activo" && t.caduca_at && <>, caduca el {dia(t.caduca_at)}{e.dias !== null && e.dias <= 14 && ` (en ${e.dias} día${e.dias === 1 ? "" : "s"})`}</>}
                  </span>
                  {e.estado === "revocado" && <Badge variant="outline">Revocado</Badge>}
                  {e.estado === "caducado" && <Badge variant="outline">Caducado</Badge>}
                  {e.estado === "activo" && <BotonRevocar id={t.id} />}
                  <Link href={`/asistente?c=${t.conversacion_id}`} className="text-naranja hover:underline">Propuestas</Link>
                </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">2. Añádelo en Claude como conector personalizado</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="flex list-decimal flex-col gap-2 pl-5 text-sm">
            <li>En claude.ai, abre <strong>Configuración → Conectores</strong> y pulsa <strong>Añadir conector personalizado</strong>.</li>
            <li>Nombre: <strong>Toga</strong>. URL del servidor: <code className="rounded bg-muted px-1">{url}</code></li>
            <li>En <strong>Método de inicio de sesión</strong>, elige <strong>API key</strong>, pega el token y en <strong>Enviar como</strong> deja <strong>Authorization: Bearer</strong>.</li>
            <li>Pulsa <strong>Añadir</strong> y, en una conversación nueva, activa el conector Toga en el menú de herramientas.</li>
            <li>Prueba: «¿Qué plazos vencen esta semana en Toga?»</li>
          </ol>
        </CardContent>
      </Card>

      <Detalles linea="Tu IA recibe los datos personales cambiados por códigos y solo puede proponer." data-testid="conecta-detalles">
        <ul className="flex list-disc flex-col gap-1 pl-4">
          <li>Nombres, DNI, correos, teléfonos y direcciones llegan como fichas, por ejemplo [CLIENTE_1A2B]; los datos reales solo se ven en Toga.</li>
          <li>Puede proponer anotaciones, plazos, tareas, borradores o cambios de la memoria; se confirman en «Propuestas» de cada token. No puede borrar, enviar correos ni cerrar expedientes.</li>
          <li>Cada llamada queda en el registro de IA. Un token revocado deja de funcionar al momento.</li>
        </ul>
      </Detalles>
    </section>
  );
}

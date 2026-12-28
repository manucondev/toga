import type { Metadata } from "next";
import Image from "next/image";
import { LogoToga } from "@/components/logo-toga";
import capturaHoy from "./captura-hoy.png";
import capturaMovil from "./captura-movil.png";
import { FormularioLogin } from "./formulario-login";

export const metadata: Metadata = {
  title: "Toga, el CRM para despachos de abogados",
  description: "Expedientes, clientes, agenda y documentos en un solo sitio. La IA lee los escritos y tú decides qué se guarda.",
};

/**
 * Portada y acceso a la vez. Arriba, la promesa y el formulario; debajo, la pantalla «Hoy» de verdad (captura de
 * CI con los datos de demostración) y cuatro cosas que hace Toga, cada una con su muestra. Todo lo que se cuenta
 * existe en la app: plazos en días hábiles con agosto y Navidad (src/lib/plazos), propuestas de la IA que hay que
 * aceptar, y seudonimización antes de llamar al modelo (src/lib/ai/seudonimizar.ts).
 */
export default function PaginaLogin() {
  return (
    <div className="min-h-dvh bg-marco text-foreground">
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 md:px-8">
        <span className="flex items-center gap-2.5 text-[17px] font-semibold tracking-[-0.02em]">
          <LogoToga className="size-7 text-tinta" />
          Toga
        </span>
        <a
          href="#acceso"
          className="flex h-9 items-center rounded-full border border-input bg-background px-4 text-sm font-medium transition-colors duration-200 hover:bg-bloque lg:hidden"
        >
          Entrar
        </a>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pt-8 pb-16 md:px-8 lg:grid-cols-[1.25fr_0.75fr] lg:gap-14 lg:pt-16 lg:pb-24">
          <div className="flex flex-col gap-6">
            <h1 className="t-aparece text-[40px] leading-[1.04] font-semibold tracking-[-0.035em] text-balance sm:text-[54px] lg:text-[60px]">
              Los plazos de tu despacho, <span className="text-naranja">a la vista.</span>
            </h1>
            <p className="t-aparece max-w-[33rem] text-[18px] leading-relaxed text-segunda sm:text-[20px]" style={{ "--i": 1 } as React.CSSProperties}>
              Expedientes, clientes, agenda y documentos en un solo sitio. La IA lee los escritos y tú decides qué se guarda.
            </p>
          </div>

          <div
            id="acceso"
            className="t-aparece scroll-mt-6 rounded-[28px] bg-background p-7 shadow-[0_30px_60px_-30px_rgb(60_45_30/0.35)] sm:p-9"
            style={{ "--i": 2 } as React.CSSProperties}
          >
            <h2 className="text-[22px] font-semibold tracking-[-0.02em]">Entra en tu despacho</h2>
            <p className="mt-1 mb-6 text-sm text-muted-foreground">Con el email y la contraseña que te ha dado el despacho.</p>
            <FormularioLogin />
          </div>
        </section>

        <div className="t-revela mx-auto max-w-6xl px-5 md:px-8">
          <div className="overflow-hidden rounded-[22px] bg-background shadow-[0_40px_80px_-40px_rgb(60_45_30/0.45)] ring-1 ring-black/5">
            <Image
              src={capturaHoy}
              alt="La pantalla Hoy de Toga: el próximo plazo en una tarjeta negra, los señalamientos y las tareas de la semana, y la lista de los próximos catorce días."
              sizes="(min-width: 1152px) 1088px, 100vw"
              placeholder="blur"
              className="aspect-[16/9] w-full object-cover object-top"
            />
          </div>
        </div>

        <section className="mx-auto max-w-6xl px-5 pt-24 pb-24 md:px-8 lg:pt-32">
          <h2 className="max-w-2xl text-[32px] leading-[1.1] font-semibold tracking-[-0.03em] sm:text-[42px]">Hecho para el día a día de un despacho.</h2>

          <div className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-6">
            <article className="t-revela flex flex-col justify-between gap-10 rounded-[28px] bg-tinta p-8 text-white lg:col-span-4 sm:p-10">
              <div className="flex max-w-md flex-col gap-3">
                <h3 className="text-[24px] font-semibold tracking-[-0.02em]">Ningún plazo se te pasa</h3>
                <p className="text-[16px] leading-relaxed text-white/70">
                  Toga calcula el vencimiento en días hábiles, sin agosto ni Navidad, y te enseña cómo lo ha calculado.
                </p>
              </div>
              {/* Caso real del cálculo (src/lib/plazos/calcular.test.ts, «social_ordinario_agosto_inhabil»). */}
              <div aria-hidden className="flex flex-wrap items-end justify-between gap-6 rounded-2xl bg-white/[0.06] p-5 sm:p-6">
                <div className="flex max-w-sm flex-col gap-1.5">
                  <span className="text-[15px] font-medium">Anuncio del recurso de suplicación</span>
                  <span className="text-[13.5px] leading-snug text-white/60">
                    Notificada el miércoles 29 de julio. Cinco días hábiles: agosto no cuenta.
                  </span>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className="text-[13px] text-white/60">Vence el jueves</span>
                  <span className="cifra-grande text-[64px] text-[#ffb35c] sm:text-[76px]">3 sep</span>
                </div>
              </div>
            </article>

            <article className="t-revela flex flex-col overflow-hidden rounded-[28px] bg-background lg:col-span-2">
              <div className="flex flex-col gap-2 p-8 pb-6">
                <h3 className="text-[22px] font-semibold tracking-[-0.02em]">También en el móvil</h3>
                <p className="text-[15px] leading-relaxed text-muted-foreground">Mira la agenda o un expediente a la puerta del juzgado.</p>
              </div>
              <div className="relative mx-8 mt-auto h-56 overflow-hidden rounded-t-[26px] ring-1 ring-black/5 lg:h-64">
                <Image src={capturaMovil} alt="La pantalla Hoy en un móvil." sizes="320px" className="w-full object-cover object-top" />
              </div>
            </article>

            <article className="t-revela flex flex-col gap-8 rounded-[28px] bg-background p-8 sm:p-10 lg:col-span-3">
              <div className="flex flex-col gap-3">
                <h3 className="text-[22px] font-semibold tracking-[-0.02em]">La IA lee, tú decides</h3>
                <p className="text-[15px] leading-relaxed text-muted-foreground">
                  Sube un escrito y Toga propone las partes, el juzgado y el plazo. Nada se guarda hasta que lo aceptas.
                </p>
              </div>
              <ul aria-hidden className="flex flex-col gap-2 text-[14px]">
                {[
                  ["Juzgado", "Primera Instancia n.º 5 de Sevilla"],
                  ["Parte contraria", "Seguros Atlántico, S.A."],
                  ["Plazo", "20 días hábiles para contestar"],
                ].map(([campo, valor]) => (
                  <li key={campo} className="flex items-center justify-between gap-4 rounded-xl bg-bloque px-4 py-3">
                    <span className="min-w-0">
                      <span className="block text-[12px] text-tercera">{campo}</span>
                      <span className="block truncate font-medium">{valor}</span>
                    </span>
                    <span className="shrink-0 rounded-full bg-tinta px-3 py-1 text-[12px] font-medium text-white">Aceptar</span>
                  </li>
                ))}
              </ul>
            </article>

            <article className="t-revela flex flex-col gap-8 rounded-[28px] bg-naranja-suave p-8 sm:p-10 lg:col-span-3">
              <div className="flex flex-col gap-3">
                <h3 className="text-[22px] font-semibold tracking-[-0.02em]">Los nombres no salen del despacho</h3>
                <p className="text-[15px] leading-relaxed text-segunda">
                  Antes de llamar al modelo, Toga cambia los nombres, DNI y teléfonos que conoce por fichas, y los devuelve al responder.
                </p>
              </div>
              <div aria-hidden className="flex flex-col gap-2 font-mono text-[13.5px]">
                {[
                  ["Isabel Fernández Romero", "[CLIENTE_4F2A]"],
                  ["12345678Z", "[DNI_9C01]"],
                  ["612 345 678", "[TELEFONO_7B3E]"],
                ].map(([real, ficha]) => (
                  <div key={ficha} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-background/70 px-4 py-3">
                    <span className="text-segunda line-through decoration-naranja/60">{real}</span>
                    <span className="text-naranja">→</span>
                    <span className="font-medium text-tinta">{ficha}</span>
                  </div>
                ))}
              </div>
            </article>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 border-t border-black/5 px-5 py-8 text-[13px] text-muted-foreground md:px-8">
        <span className="flex items-center gap-2">
          <LogoToga className="size-5 text-tinta" />
          Toga, el CRM para despachos de abogados.
        </span>
        <span>Esta demostración usa datos ficticios.</span>
      </footer>
    </div>
  );
}

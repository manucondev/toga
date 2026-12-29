import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { Source_Serif_4 } from "next/font/google";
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
 * Portada y acceso a la vez, en el mismo oscuro con cristal que la app (.cristal en la raíz). Arriba, en tres columnas, la promesa, la pantalla «Hoy» de verdad (captura de CI con
 * los datos de demostración) y el acceso; debajo, cuatro cosas que hace Toga, cada una con su muestra. Todo lo que se cuenta
 * existe en la app: plazos en días hábiles con agosto y Navidad (src/lib/plazos), propuestas de la IA que hay que
 * aceptar, y seudonimización antes de llamar al modelo (src/lib/ai/seudonimizar.ts).
 */
const serif = Source_Serif_4({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-serif", display: "swap" });

/** Títulos de la portada: la serifa da el tono clásico de un despacho; el resto sigue en la letra de la app. */
const titulo = "font-[family-name:var(--font-serif)] font-normal tracking-[-0.02em]";

export default function PaginaLogin() {
  return (
    <div className={`${serif.variable} cristal min-h-dvh text-foreground`}>
      <header className="sticky top-3 z-30 mx-auto max-w-7xl px-3 md:px-5">
        <div className="vidrio relative flex h-14 items-center gap-8 rounded-full px-5 md:h-16 md:px-6">
        <span className="flex items-center gap-2">
          <LogoToga className="size-6 text-tinta" />
          <span className={`${titulo} relative pb-1 text-[26px] leading-none`}>
            Toga
            <span aria-hidden className="absolute bottom-0 left-0 h-[2px] w-5 rounded-full bg-naranja" />
          </span>
        </span>
        <nav aria-label="Secciones" className="hidden items-center gap-7 text-[14px] text-segunda md:flex">
          <a href="#funcionalidades" className="transition-colors duration-200 hover:text-foreground">Funcionalidades</a>
          <a href="#seguridad" className="transition-colors duration-200 hover:text-foreground">Seguridad</a>
        </nav>
        <a href="#acceso" className="ml-auto text-[14px] font-medium text-naranja hover:underline">Iniciar sesión</a>
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-7xl gap-10 px-5 pt-10 pb-16 md:px-8 lg:grid-cols-[1fr_22rem] lg:pt-12 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_21rem] xl:gap-10">
          <div className="flex flex-col gap-6 xl:pt-6">
            <h1 className={`${titulo} t-aparece text-[50px] leading-[1.02] sm:text-[66px] xl:text-[56px]`}>Tu despacho, bajo control.</h1>
            <p className="t-aparece max-w-[26rem] text-[19px] leading-snug text-segunda" style={{ "--i": 1 } as React.CSSProperties}>
              Clientes, expedientes, plazos y documentos. La IA propone; tú decides.
            </p>
            <div className="t-aparece flex flex-col items-start gap-5" style={{ "--i": 2 } as React.CSSProperties}>
              <a
                href="#funcionalidades"
                className="acento flex h-12 items-center gap-2 rounded-full px-6 text-[15px] font-medium transition-[filter,transform] duration-200 hover:brightness-110 active:scale-[0.98]"
              >
                Ver cómo funciona <ArrowRight className="size-4" aria-hidden />
              </a>
              <span className="flex items-center gap-3 text-[13px] text-muted-foreground">
                <span aria-hidden className="h-px w-8 bg-current opacity-50" />
                CRM para despachos de abogados
              </span>
            </div>
          </div>

          <div className="t-aparece tarjeta relative order-last overflow-hidden rounded-2xl bg-bloque xl:aspect-[10/9] lg:col-span-2 xl:order-none xl:col-span-1 xl:self-start" style={{ "--i": 2 } as React.CSSProperties}>
            <Image
              src={capturaHoy}
              alt="La pantalla Hoy de Toga: el próximo plazo en una tarjeta naranja con la parte ya consumida, la semana con sus señalamientos, las cifras del despacho y la lista de los próximos catorce días."
              sizes="(min-width: 1280px) 1000px, 100vw"
              placeholder="blur"
              priority
              className="w-full xl:absolute xl:top-0 xl:left-[-38%] xl:w-[175%] xl:max-w-none"
            />
          </div>

          <div
            id="acceso"
            className="t-aparece tarjeta scroll-mt-6 self-start rounded-2xl bg-bloque p-7 backdrop-blur-2xl sm:p-8"
            style={{ "--i": 3 } as React.CSSProperties}
          >
            <h2 className={`${titulo} text-[28px] leading-tight`}>Entra en tu despacho</h2>
            <p className="mt-1.5 mb-6 text-sm text-muted-foreground">Con el email y la contraseña de tu despacho.</p>
            <FormularioLogin />
          </div>
        </section>

        <section id="funcionalidades" className="mx-auto max-w-7xl scroll-mt-6 px-5 pt-12 pb-24 md:px-8 lg:pt-16">
          <h2 className={`${titulo} max-w-2xl text-[38px] leading-[1.08] sm:text-[50px]`}>Hecho para el día a día de un despacho.</h2>

          <div className="mt-12 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-6">
            <article className="t-revela tarjeta flex flex-col justify-between gap-10 rounded-[28px] bg-bloque p-8 text-white lg:col-span-4 sm:p-10">
              <div className="flex max-w-md flex-col gap-3">
                <h3 className={`${titulo} text-[30px] leading-tight`}>Ningún plazo se te pasa</h3>
                <p className="text-[16px] leading-relaxed text-white/70">
                  Días hábiles, sin agosto ni Navidad, con el cálculo a la vista.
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

            <article className="t-revela tarjeta flex flex-col overflow-hidden rounded-[28px] bg-bloque lg:col-span-2">
              <div className="flex flex-col gap-2 p-8 pb-6">
                <h3 className={`${titulo} text-[26px] leading-tight`}>También en el móvil</h3>
                <p className="text-[15px] leading-relaxed text-muted-foreground">Mira la agenda o un expediente a la puerta del juzgado.</p>
              </div>
              <div className="relative mx-8 mt-auto h-56 overflow-hidden rounded-t-[26px] ring-1 ring-white/10 lg:h-64">
                <Image src={capturaMovil} alt="La pantalla Hoy en un móvil." sizes="320px" className="w-full object-cover object-top" />
              </div>
            </article>

            <article className="t-revela tarjeta flex flex-col gap-8 rounded-[28px] bg-bloque p-8 sm:p-10 lg:col-span-3">
              <div className="flex flex-col gap-3">
                <h3 className={`${titulo} text-[26px] leading-tight`}>La IA lee, tú decides</h3>
                <p className="text-[15px] leading-relaxed text-muted-foreground">
                  Propone partes, juzgado y plazo. Nada se guarda sin ti.
                </p>
              </div>
              <ul aria-hidden className="flex flex-col gap-2 text-[14px]">
                {[
                  ["Juzgado", "Primera Instancia n.º 5 de Sevilla"],
                  ["Parte contraria", "Seguros Atlántico, S.A."],
                  ["Plazo", "20 días hábiles para contestar"],
                ].map(([campo, valor]) => (
                  <li key={campo} className="flex items-center justify-between gap-4 rounded-xl bg-white/[0.05] px-4 py-3">
                    <span className="min-w-0">
                      <span className="block text-[12px] text-tercera">{campo}</span>
                      <span className="block truncate font-medium">{valor}</span>
                    </span>
                    <span className="shrink-0 rounded-full bg-tinta px-3 py-1 text-[12px] font-medium text-white">Aceptar</span>
                  </li>
                ))}
              </ul>
            </article>

            <article id="seguridad" className="t-revela tarjeta flex scroll-mt-6 flex-col gap-8 rounded-[28px] bg-naranja-suave p-8 sm:p-10 lg:col-span-3">
              <div className="flex flex-col gap-3">
                <h3 className={`${titulo} text-[26px] leading-tight`}>Los nombres no salen del despacho</h3>
                <p className="text-[15px] leading-relaxed text-segunda">
                  Nombres, DNI y teléfonos viajan al modelo cambiados por códigos.
                </p>
              </div>
              <div aria-hidden className="flex flex-col gap-2 font-mono text-[13.5px]">
                {[
                  ["Isabel Fernández Romero", "[CLIENTE_4F2A]"],
                  ["12345678Z", "[DNI_9C01]"],
                  ["612 345 678", "[TELEFONO_7B3E]"],
                ].map(([real, ficha]) => (
                  <div key={ficha} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-black/25 px-4 py-3">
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

      <footer className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 border-t border-separador px-5 py-8 text-[13px] text-muted-foreground md:px-8">
        <span className="flex items-center gap-2">
          <LogoToga className="size-5 text-tinta" />
          Toga, el CRM para despachos de abogados.
        </span>
        <span>Esta demostración usa datos ficticios.</span>
      </footer>
    </div>
  );
}

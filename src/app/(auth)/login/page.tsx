import type { Metadata } from "next";
import { cookies } from "next/headers";
import Image from "next/image";
import { LogoToga } from "@/components/logo-toga";
import capturaHoy from "./captura-hoy.png";
import capturaMovil from "./captura-movil.png";
import { FormularioLogin } from "./formulario-login";

export const metadata: Metadata = {
  title: "Toga, el CRM para despachos de abogados",
  description:
    "Expedientes, clientes y agenda de un despacho. Calcula los plazos en días hábiles y lee los escritos que subes; no guarda nada hasta que lo aceptas.",
};

/**
 * Portada y acceso a la vez, en el oscuro de la app (.cristal).
 * Arriba, qué es Toga, la pantalla «Hoy» de verdad (captura de CI con los datos de demostración) y el acceso; debajo,
 * lo que hace. Todo lo que se cuenta existe en la app: plazos en días hábiles sin agosto, Navidad ni festivos
 * (src/lib/plazos), propuestas de la IA que hay que aceptar y seudonimización antes de llamar al modelo
 * (src/lib/ai/seudonimizar.ts). Revisada contra los tics de las páginas hechas con IA (29-12-2026): sin serifa
 * decorativa, sin eslóganes, sin muestras de interfaz falsas y sin cristal donde no hay nada detrás.
 */
export default async function PaginaLogin() {
  // El mismo modo que eligió el usuario en la app; oscuro si no eligió ninguno.
  const oscuro = (await cookies()).get("toga-tema")?.value !== "claro";
  return (
    <div className={`cristal min-h-dvh text-foreground${oscuro ? " oscuro" : ""}`}>
      <header className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-5 md:px-8">
        <LogoToga className="size-6 text-tinta" />
        <span className="text-[19px] font-semibold tracking-[-0.02em]">Toga</span>
      </header>

      <main>
        <section className="mx-auto grid max-w-7xl gap-10 px-5 pt-8 pb-20 md:px-8 lg:grid-cols-[1fr_22rem] lg:pt-14 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)_21rem] xl:gap-10">
          <div className="flex flex-col gap-5 xl:pt-4">
            <h1 className="t-aparece text-[40px] leading-[1.05] font-semibold tracking-[-0.035em] sm:text-[52px] xl:text-[44px]">
              El CRM para despachos de abogados
            </h1>
            <p className="t-aparece max-w-[26rem] text-[17px] leading-relaxed text-segunda" style={{ "--i": 1 } as React.CSSProperties}>
              Expedientes, clientes y agenda en un sitio. Calcula los plazos en días hábiles y lee los escritos que subes.
            </p>
          </div>

          <div
            className="t-aparece relative order-last overflow-hidden rounded-2xl bg-background ring-1 ring-separador lg:col-span-2 xl:order-none xl:col-span-1 xl:aspect-[10/9] xl:self-start"
            style={{ "--i": 2 } as React.CSSProperties}
          >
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
            className="t-aparece tarjeta self-start rounded-2xl bg-bloque p-7 sm:p-8"
            style={{ "--i": 3 } as React.CSSProperties}
          >
            <h2 className="text-[22px] leading-tight font-semibold tracking-[-0.02em]">Entra en tu despacho</h2>
            <p className="mt-1.5 mb-6 text-sm text-muted-foreground">Con el email y la contraseña de tu despacho.</p>
            <FormularioLogin />
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 pb-24 md:px-8">
          <h2 className="text-[28px] leading-tight font-semibold tracking-[-0.03em] sm:text-[34px]">Lo que hace Toga</h2>

          <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-6">
            <article className="t-revela flex flex-col justify-between gap-8 rounded-[20px] bg-bloque p-7 ring-1 ring-separador sm:p-9 lg:col-span-4">
              <div className="flex max-w-md flex-col gap-2">
                <h3 className="text-[20px] font-semibold tracking-[-0.02em]">Plazos en días hábiles</h3>
                <p className="text-[15px] leading-relaxed text-segunda">
                  Descuenta agosto, Navidad y los festivos, y enseña la cuenta para que la compruebes.
                </p>
              </div>
              {/* Caso real del cálculo (src/lib/plazos/calcular.test.ts, «social_ordinario_agosto_inhabil»). */}
              <div aria-hidden className="flex flex-wrap items-end justify-between gap-6 border-t border-separador pt-6">
                <div className="flex max-w-sm flex-col gap-1">
                  <span className="text-[15px] font-medium">Anuncio del recurso de suplicación</span>
                  <span className="text-[13.5px] leading-snug text-segunda">
                    Notificada el miércoles 29 de julio. Cinco días hábiles; agosto no cuenta.
                  </span>
                </div>
                <div className="flex flex-col items-end gap-0.5">
                  <span className="text-[13px] text-segunda">Vence el jueves</span>
                  <span className="cifra-grande text-[48px] text-naranja sm:text-[56px]">3 sep</span>
                </div>
              </div>
            </article>

            <article className="t-revela flex flex-col overflow-hidden rounded-[20px] bg-bloque ring-1 ring-separador lg:col-span-2">
              <div className="flex flex-col gap-2 p-7 pb-6">
                <h3 className="text-[20px] font-semibold tracking-[-0.02em]">En el móvil</h3>
                <p className="text-[15px] leading-relaxed text-segunda">La agenda o un expediente, a la puerta del juzgado.</p>
              </div>
              <div className="relative mx-7 mt-auto h-56 overflow-hidden rounded-t-[18px] ring-1 ring-separador lg:h-64">
                <Image src={capturaMovil} alt="La pantalla Hoy en un móvil." sizes="320px" className="w-full object-cover object-top" />
              </div>
            </article>
          </div>

          <div className="mt-14 grid gap-10 md:grid-cols-2 md:gap-14">
            <div className="t-revela flex flex-col gap-2 border-t border-separador pt-6">
              <h3 className="text-[20px] font-semibold tracking-[-0.02em]">Lee los escritos que subes</h3>
              <p className="max-w-[34rem] text-[15px] leading-relaxed text-segunda">
                De cada documento propone las partes, el juzgado y el plazo. No guarda nada hasta que lo aceptas.
              </p>
            </div>
            <div id="seguridad" className="t-revela flex flex-col gap-2 border-t border-separador pt-6">
              <h3 className="text-[20px] font-semibold tracking-[-0.02em]">Seudonimiza antes de llamar a la IA</h3>
              <p className="max-w-[34rem] text-[15px] leading-relaxed text-segunda">
                Los nombres, DNI y teléfonos se cambian por códigos antes de enviar el texto al modelo.
              </p>
            </div>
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

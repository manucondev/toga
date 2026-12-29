import type { Metadata } from "next";
import { cookies } from "next/headers";
import Image, { type StaticImageData } from "next/image";
import { LogoToga } from "@/components/logo-toga";
import { Acceso } from "./acceso";
import capturaMovil from "./captura-movil.png";
import fichaClaro from "./piezas/claro-ficha.png";
import plazoClaro from "./piezas/claro-plazo.png";
import semanaClaro from "./piezas/claro-semana.png";
import fichaOscuro from "./piezas/oscuro-ficha.png";
import plazoOscuro from "./piezas/oscuro-plazo.png";
import semanaOscuro from "./piezas/oscuro-semana.png";

export const metadata: Metadata = {
  title: "Toga, el CRM para despachos de abogados",
  description:
    "Expedientes, clientes y agenda de un despacho. Calcula los plazos en días hábiles y lee los escritos que subes; no guarda nada hasta que lo aceptas.",
};

/**
 * Portada y acceso a la vez, en el modo de la app (.cristal). La primera pantalla: el titular centrado, cuatro hechos
 * a los lados, el botón de cristal que abre el acceso y, sobre una luz naranja que sube desde abajo, tres piezas
 * reales de la app (capturas de CI con los datos de demostración) que corta el borde. Todo lo que se cuenta existe en
 * la app: plazos en días hábiles sin agosto, Navidad ni festivos (src/lib/plazos), propuestas de la IA que hay que
 * aceptar y seudonimización antes de llamar al modelo (src/lib/ai/seudonimizar.ts). Sin serifa decorativa, sin
 * eslóganes y sin muestras de interfaz dibujadas.
 */
export default async function PaginaLogin({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  // El mismo modo que eligió el usuario en la app; oscuro si no eligió ninguno.
  const oscuro = (await cookies()).get("toga-tema")?.value !== "claro";
  const abierto = "acceso" in (await searchParams);
  const piezas = oscuro
    ? { semana: semanaOscuro, plazo: plazoOscuro, ficha: fichaOscuro }
    : { semana: semanaClaro, plazo: plazoClaro, ficha: fichaClaro };
  return (
    <div className={`cristal min-h-dvh text-foreground${oscuro ? " oscuro" : ""}`}>
      <header className="vidrio-fino fixed top-4 left-1/2 z-40 flex h-14 w-[min(1100px,calc(100%-2rem))] -translate-x-1/2 items-center gap-2 rounded-full pr-2 pl-5">
        <LogoToga className="size-6 text-tinta" />
        <span className="text-[19px] font-semibold tracking-[-0.02em]">Toga</span>
        <div className="ml-auto">
          <Acceso variante="barra" abierto={abierto} />
        </div>
      </header>

      <main>
        <section className="portada-luz relative isolate flex min-h-[min(100dvh,900px)] flex-col overflow-hidden">
          <div className="mx-auto grid w-full max-w-[1360px] items-center gap-10 px-5 pt-[104px] md:px-8 lg:pt-32 xl:grid-cols-[minmax(13rem,1fr)_minmax(0,720px)_minmax(13rem,1fr)]">
            <Hechos
              lado="izquierda"
              hechos={[
                ["Plazos en días hábiles", "Sin agosto, Navidad ni festivos, con la cuenta a la vista."],
                ["Lee los escritos que subes", "Propone partes, juzgado y plazo. Nada se guarda sin aceptarlo."],
              ]}
            />
            <div className="flex flex-col items-center gap-5 text-center">
              <h1 className="t-aparece max-w-[20ch] text-[46px] leading-[1.02] font-medium tracking-[-0.05em] text-balance sm:text-[60px] xl:text-[64px] 2xl:text-[72px]">
                El CRM para despachos de abogados
              </h1>
              <p
                className="t-aparece max-w-[34rem] text-[16.5px] leading-normal text-segunda sm:text-[18px]"
                style={{ "--i": 1 } as React.CSSProperties}
              >
                Expedientes, clientes y agenda en un sitio. Calcula los plazos en días hábiles y lee los escritos que subes.
              </p>
              <div className="t-aparece mt-2" style={{ "--i": 2 } as React.CSSProperties}>
                <Acceso variante="principal" />
              </div>
            </div>
            <Hechos
              lado="derecha"
              hechos={[
                ["Seudonimiza antes de la IA", "Nombres, DNI y teléfonos van como códigos al modelo."],
                ["En el móvil", "La agenda o un expediente, a la puerta del juzgado."],
              ]}
            />
          </div>

          <div aria-hidden className="relative mx-auto mt-auto h-[230px] w-full max-w-[1360px] xl:h-[300px]">
            <Pieza src={piezas.semana} className="hidden xl:block left-[calc(50%-610px)] w-[350px] -bottom-20" />
            <Pieza
              src={piezas.plazo}
              className="left-1/2 z-[1] w-[min(560px,calc(100%-2.5rem))] -translate-x-1/2 -bottom-[60px] xl:w-[520px] xl:-bottom-[30px]"
              principal
            />
            <Pieza src={piezas.ficha} className="hidden xl:block left-[calc(50%+280px)] w-[340px] -bottom-[70px]" />
          </div>
        </section>

        <section className="mx-auto max-w-[1360px] px-5 pt-24 pb-24 md:px-8">
          <h2 className="text-[28px] leading-tight font-semibold tracking-[-0.03em] sm:text-[34px]">Lo que hace Toga</h2>

          <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-6 lg:gap-14">
            <article className="t-revela flex flex-col justify-between gap-8 border-t border-separador pt-6 lg:col-span-4">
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

            <article className="t-revela flex flex-col overflow-hidden border-t border-separador pt-6 lg:col-span-2">
              <div className="flex flex-col gap-2 pb-6">
                <h3 className="text-[20px] font-semibold tracking-[-0.02em]">En el móvil</h3>
                <p className="text-[15px] leading-relaxed text-segunda">La agenda o un expediente, a la puerta del juzgado.</p>
              </div>
              <div className="relative mt-auto h-56 overflow-hidden rounded-t-[18px] ring-1 ring-separador lg:h-64">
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

      <footer className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-3 border-t border-separador px-5 py-8 text-[13px] text-muted-foreground md:px-8">
        <span className="flex items-center gap-2">
          <LogoToga className="size-5 text-tinta" />
          Toga, el CRM para despachos de abogados.
        </span>
        <span>Esta demostración usa datos ficticios.</span>
      </footer>
    </div>
  );
}

/** Dos hechos a un lado del titular; en pantallas estrechas no salen (están en «Lo que hace Toga»). */
function Hechos({ lado, hechos }: { lado: "izquierda" | "derecha"; hechos: [string, string][] }) {
  return (
    <ul className={`hidden flex-col gap-7 xl:flex ${lado === "derecha" ? "items-end text-right" : ""}`}>
      {hechos.map(([titulo, texto]) => (
        <li key={titulo} className="max-w-[15rem]">
          <span className="block text-[15px] font-semibold tracking-[-0.01em]">{titulo}</span>
          <span className="mt-0.5 block text-[13.5px] leading-snug text-segunda">{texto}</span>
        </li>
      ))}
    </ul>
  );
}

function Pieza({ src, className, principal = false }: { src: StaticImageData; className: string; principal?: boolean }) {
  return (
    <div className={`pieza-portada absolute overflow-hidden rounded-[22px] ${principal ? "pieza-principal" : ""} ${className}`}>
      <Image src={src} alt="" sizes="(min-width: 1280px) 520px, 100vw" priority={principal} className="block w-full" />
    </div>
  );
}

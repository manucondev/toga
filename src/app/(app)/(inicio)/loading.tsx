import { Cargando, Esqueleto } from "@/components/esqueleto";
import { hoyMadrid } from "@/lib/agenda/fechas";
import { fechaHoy } from "@/lib/hoy/agrupar";

/** «Hoy» mientras llegan los datos: el título, la tarjeta naranja y la semana, las cuatro cifras y la lista. */
export default function CargandoHoy() {
  return (
    <Cargando className="gap-5">
      <div>
        <h1 className="text-[30px] leading-tight font-bold tracking-[-0.03em] sm:text-[34px]">Hoy</h1>
        <p className="mt-0.5 text-[13.5px] text-muted-foreground first-letter:uppercase">{fechaHoy(hoyMadrid())}</p>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <div className="acento flex h-[300px] flex-col rounded-[26px] p-6">
          <span className="t-esqueleto h-6 w-48 rounded-full bg-white/15" />
          <span className="t-esqueleto mt-5 h-8 w-3/4 rounded-lg bg-white/20" />
          <span className="t-esqueleto mt-3 h-3.5 w-1/2 rounded-md bg-white/15" />
          <span className="t-esqueleto mt-auto h-9 w-40 rounded-full bg-white/20" />
        </div>
        <div className="tarjeta flex flex-col rounded-[26px] bg-bloque p-5">
          <Esqueleto className="h-10 w-40" />
          <Esqueleto className="mt-4 h-[58px] w-full rounded-2xl" />
          {[0, 1, 2].map((i) => <Esqueleto key={i} className="mt-2 h-12 w-full rounded-2xl" />)}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={i === 0 ? "acento flex h-[150px] flex-col rounded-[22px] p-4" : "tarjeta flex h-[150px] flex-col rounded-[22px] bg-bloque p-4"}>
            <span className={i === 0 ? "size-[34px] rounded-full bg-white/15" : "size-[34px] rounded-full bg-white/90"} />
            <span className={i === 0 ? "t-esqueleto mt-4 h-8 w-10 rounded-md bg-white/20" : "t-esqueleto mt-4 h-8 w-10 rounded-md bg-[var(--esqueleto)]"} />
            <span className={i === 0 ? "t-esqueleto mt-3 h-3 w-28 rounded-md bg-white/15" : "t-esqueleto mt-3 h-3 w-28 rounded-md bg-[var(--esqueleto)]"} />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <div className="tarjeta rounded-[26px] bg-bloque px-5 pt-4 pb-2">
          <h2 className="mb-1 text-[16px] font-semibold">Próximas dos semanas</h2>
          {[2, 1, 2].map((filas, i) => (
            <div key={i} className="grid grid-cols-[minmax(0,1fr)] gap-x-3.5 border-t py-3 first:border-t-0 sm:grid-cols-[78px_minmax(0,1fr)]">
              <div className="flex flex-col gap-1.5 pb-1 sm:pt-2.5">
                <Esqueleto className="h-3.5 w-16" />
                <Esqueleto className="h-3 w-10" />
              </div>
              <div className="flex flex-col">
                {Array.from({ length: filas }, (_, j) => (
                  <div key={j} className="grid grid-cols-[minmax(0,1fr)_auto_28px] items-center gap-3 py-2.5">
                    <div className="flex flex-col gap-1.5">
                      <Esqueleto className={(i + j) % 2 ? "h-3.5 w-3/5" : "h-3.5 w-4/5"} />
                      <Esqueleto className="h-3 w-2/5" />
                    </div>
                    <Esqueleto className="h-3 w-16" />
                    <Esqueleto className="size-[26px] rounded-full" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="tarjeta h-fit rounded-[26px] bg-bloque px-5 py-4">
          <h2 className="mb-3 text-[16px] font-semibold">Leídos por la IA</h2>
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex justify-between gap-3 py-2">
              <Esqueleto className={i === 1 ? "h-3 w-1/2" : "h-3 w-3/4"} />
              <Esqueleto className="h-3 w-16" />
            </div>
          ))}
          <Esqueleto className="mt-3 h-8 w-32 rounded-full" />
        </div>
      </div>
    </Cargando>
  );
}

import { Cargando, Esqueleto } from "@/components/esqueleto";
import { hoyMadrid } from "@/lib/agenda/fechas";
import { fechaHoy } from "@/lib/hoy/agrupar";

/** «Hoy» mientras llegan los datos: el título con la fecha, las cuatro tarjetas y la lista por días. */
export default function CargandoHoy() {
  return (
    <Cargando>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 leading-tight tracking-[-0.024em]">
        <h1 className="text-[34px] sm:text-[40px]">Hoy</h1>
        <span className="font-serif text-[20px] text-tercera italic sm:text-[30px]">{fechaHoy(hoyMadrid())}</span>
      </div>
      <div className="grid grid-cols-3 gap-2 sm:gap-2.5 lg:grid-cols-[minmax(0,1.55fr)_repeat(3,minmax(0,1fr))]">
        <div className="col-span-3 flex h-[122px] flex-col rounded-[20px] bg-granate px-4 py-3.5 sm:px-5 sm:py-4 lg:col-span-1">
          <span className="t-esqueleto h-3 w-28 rounded-md bg-white/15" />
          <span className="t-esqueleto mt-3 h-3.5 w-4/5 rounded-md bg-white/20" />
          <span className="t-esqueleto mt-2 h-3.5 w-1/2 rounded-md bg-white/20" />
          <span className="t-esqueleto mt-auto h-3 w-20 rounded-md bg-white/15" />
        </div>
        {["Plazos esta semana", "Señalamientos", "Tareas tuyas"].map((t) => (
          <div key={t} className="tarjeta flex min-w-0 flex-col rounded-[20px] bg-bloque px-3 py-3 sm:px-4 sm:py-3.5">
            <span className="truncate text-[12.5px] font-medium text-muted-foreground">{t}</span>
            <Esqueleto className="mt-3 h-10 w-9" />
            <Esqueleto className="mt-2.5 h-3 w-24" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <div className="tarjeta rounded-[20px] bg-bloque px-4 pt-4 pb-2 sm:px-5">
          <h2 className="mb-1 text-[17px]">Próximas dos semanas</h2>
          {[2, 1, 1, 2].map((filas, i) => (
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
        <div className="tarjeta rounded-[20px] bg-bloque px-5 py-4">
          <h2 className="mb-3 text-[17px]">Leídos por la IA</h2>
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

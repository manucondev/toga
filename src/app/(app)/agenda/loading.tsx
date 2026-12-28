import { Cargando, Esqueleto } from "@/components/esqueleto";

const DIAS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];

/** Agenda mientras llega: los botones de vista y una tarjeta por día de la semana. */
export default function CargandoAgenda() {
  return (
    <Cargando className="gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-[30px] leading-[1.15]">Agenda</h1>
        <div className="ml-auto flex gap-2">
          <Esqueleto className="h-8 w-20 rounded-full" />
          <Esqueleto className="h-8 w-14 rounded-full" />
          <Esqueleto className="h-8 w-52 rounded-full" />
        </div>
      </div>
      <Esqueleto className="h-4 w-56" />
      <div className="flex flex-col gap-2">
        {DIAS.map((d, i) => (
          <div key={d} className="flex flex-col gap-2 rounded-2xl bg-bloque px-5 py-3.5 text-sm">
            <span className="font-medium capitalize text-muted-foreground">{d}</span>
            <Esqueleto className={i % 3 === 0 ? "h-3.5 w-2/3" : i % 3 === 1 ? "h-3.5 w-1/3" : "h-3.5 w-1/2"} />
          </div>
        ))}
      </div>
    </Cargando>
  );
}

import { Cargando, Esqueleto } from "@/components/esqueleto";

/** Asistente mientras llega: las conversaciones a la izquierda y el hilo con la caja de pregunta. */
export default function CargandoAsistente() {
  return (
    <Cargando className="grid gap-4 md:grid-cols-[14rem_1fr]">
      <div className="flex flex-col gap-2.5 text-sm">
        <span className="font-medium text-naranja">Nueva conversación</span>
        {[0, 1, 2, 3].map((i) => <Esqueleto key={i} className={i % 2 ? "h-3.5 w-3/4" : "h-3.5 w-5/6"} />)}
      </div>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-[30px] leading-[1.15]">Asistente</h1>
          <Esqueleto className="h-3.5 w-96 max-w-full" />
        </div>
        <div className="flex min-h-72 flex-col gap-3 rounded-2xl bg-bloque p-5">
          <Esqueleto className="h-9 w-1/2 self-end rounded-2xl" />
          <Esqueleto className="h-3.5 w-11/12" />
          <Esqueleto className="h-3.5 w-4/5" />
          <Esqueleto className="h-3.5 w-2/3" />
        </div>
        <Esqueleto className="h-20 w-full rounded-lg" />
      </div>
    </Cargando>
  );
}

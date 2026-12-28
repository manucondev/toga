import { Cargando, Esqueleto } from "@/components/esqueleto";

/** Asistente mientras llega: las conversaciones a la izquierda, el hilo y la caja de pregunta abajo. */
export default function CargandoAsistente() {
  return (
    <Cargando className="grid h-[calc(100dvh-6rem)] min-h-[28rem] grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-[13rem_minmax(0,1fr)]">
      <div className="hidden flex-col gap-1 text-[13.5px] md:flex">
        <span className="mb-2 flex h-9 items-center justify-center rounded-full bg-tinta text-sm font-medium text-white">Nueva conversación</span>
        <span className="px-2.5 pt-2 pb-1 text-[12.5px] text-tercera">Conversaciones</span>
        {[0, 1, 2, 3, 4].map((i) => <Esqueleto key={i} className={i % 2 ? "mx-2.5 my-1.5 h-3.5 w-3/4" : "mx-2.5 my-1.5 h-3.5 w-5/6"} />)}
      </div>
      <div className="flex min-h-0 flex-col">
        <h1 className="mx-auto w-full max-w-3xl pb-3 text-[22px]">Asistente</h1>
        <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-end gap-5 py-2">
          <Esqueleto className="h-10 w-1/2 self-end rounded-[20px]" />
          <div className="flex flex-col gap-2">
            <Esqueleto className="h-3.5 w-11/12" />
            <Esqueleto className="h-3.5 w-4/5" />
            <Esqueleto className="h-3.5 w-2/3" />
          </div>
        </div>
        <div className="mx-auto w-full max-w-3xl pt-3">
          <div className="flex h-[52px] items-center rounded-[26px] bg-bloque pr-2 pl-5">
            <span className="flex-1 text-[15px] text-tercera">Escribe tu pregunta…</span>
            <span className="size-9 rounded-full bg-tercera/40" />
          </div>
        </div>
      </div>
    </Cargando>
  );
}

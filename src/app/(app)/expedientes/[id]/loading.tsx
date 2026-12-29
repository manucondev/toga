import { Cargando, Esqueleto } from "@/components/esqueleto";

/** Ficha del expediente mientras llega: título y acciones, las cuatro cifras (la naranja, la cuenta atrás), los datos y las pestañas. */
export default function CargandoExpediente() {
  return (
    <Cargando className="gap-5">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-2">
          <Esqueleto className="h-9 w-[24rem] max-w-full" />
          <Esqueleto className="h-3.5 w-72 max-w-full" />
        </div>
        <div className="ml-auto flex gap-2">
          <Esqueleto className="h-9 w-36 rounded-full" />
          <Esqueleto className="h-9 w-44 rounded-full" />
        </div>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-4">
        {/* Como la página sin señalamiento próximo: la cuenta atrás a dos columnas y un panel con dos cifras. */}
        <div className="acento flex h-[112px] flex-col rounded-[22px] p-5 lg:col-span-2">
          <span className="t-esqueleto h-9 w-24 rounded-md bg-white/20" />
          <span className="t-esqueleto mt-3 h-3 w-3/4 rounded-md bg-white/15" />
        </div>
        <div className="tarjeta grid grid-cols-2 overflow-hidden rounded-[22px] bg-bloque lg:col-span-2">
          {[0, 1].map((i) => (
            <div key={i} className={i === 1 ? "flex h-[112px] flex-col border-l border-separador p-4" : "flex h-[112px] flex-col p-4"}>
              <span className="t-esqueleto h-9 w-12 rounded-md bg-[var(--esqueleto)]" />
              <span className="t-esqueleto mt-3 h-3 w-24 rounded-md bg-[var(--esqueleto)]" />
            </div>
          ))}
        </div>
      </div>
      <div className="tarjeta grid grid-cols-[minmax(0,1fr)] gap-x-7 gap-y-4 rounded-[22px] bg-bloque px-5 py-[18px] sm:grid-cols-[repeat(2,minmax(0,1fr))] lg:grid-cols-[repeat(3,minmax(0,1fr))]">
        {["Cliente", "Responsable", "Órgano judicial", "Nº de autos", "Jurisdicción", "Abierto el"].map((d, i) => (
          <div key={d} className="flex flex-col gap-1.5">
            <span className="text-[12.5px] text-muted-foreground">{d}</span>
            <Esqueleto className={i % 3 === 2 ? "h-4 w-4/5" : "h-4 w-1/2"} />
          </div>
        ))}
      </div>
      <div className="flex w-fit gap-0.5 rounded-full border border-velo/10 bg-velo/[0.04] p-1 text-sm font-medium text-foreground/75">
        {["Resumen", "Documentos", "Plazos y tareas", "Bitácora"].map((p, i) => (
          <span key={p} className={i === 0 ? "rounded-full bg-tinta px-3.5 py-1.5 text-white" : "px-3.5 py-1.5"}>{p}</span>
        ))}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="tarjeta flex flex-col rounded-[22px] bg-bloque px-5 pt-5 pb-3">
          <h2 className="mb-2 text-[16px] font-semibold">Últimas actuaciones</h2>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex flex-col gap-1.5 border-b py-2.5">
              <Esqueleto className="h-3 w-28" />
              <Esqueleto className={i % 2 ? "h-3.5 w-2/3" : "h-3.5 w-11/12"} />
            </div>
          ))}
        </div>
        <div className="tarjeta flex flex-col rounded-[22px] bg-bloque px-5 pt-5 pb-3">
          <h2 className="mb-2 text-[16px] font-semibold">Plazos pendientes</h2>
          {[0, 1].map((i) => (
            <div key={i} className="flex flex-col gap-2 border-b py-3">
              <Esqueleto className="h-3.5 w-4/5" />
              <Esqueleto className="h-[5px] w-full rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </Cargando>
  );
}

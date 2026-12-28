import { Cargando, Esqueleto } from "@/components/esqueleto";

/** Ficha del expediente mientras llega: cabecera, bloque de datos, cuenta atrás en granate y las cuatro pestañas. */
export default function CargandoExpediente() {
  return (
    <Cargando>
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <Esqueleto className="h-3.5 w-52" />
          <div className="ml-auto flex gap-2">
            <Esqueleto className="h-9 w-36 rounded-full" />
            <Esqueleto className="h-9 w-40 rounded-full" />
          </div>
        </div>
        <Esqueleto className="mt-1 h-10 w-[28rem] max-w-full" />
        <Esqueleto className="h-4 w-80 max-w-full" />
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-x-7 gap-y-4 tarjeta rounded-[20px] bg-bloque px-5 py-[18px] sm:grid-cols-[repeat(2,minmax(0,1fr))]">
          {["Cliente", "Responsable", "Órgano judicial", "Nº de autos", "Jurisdicción", "Abierto el"].map((d, i) => (
            <div key={d} className="flex flex-col gap-1.5">
              <span className="text-[12.5px] text-muted-foreground">{d}</span>
              <Esqueleto className={i % 3 === 2 ? "h-4 w-4/5" : "h-4 w-1/2"} />
            </div>
          ))}
        </div>
        <div className="flex min-h-[170px] flex-col rounded-[20px] bg-granate px-5 py-4">
          <span className="text-[12.5px] font-medium text-[#ecd3d8]">Próximo plazo</span>
          <span className="t-esqueleto mt-3 h-14 w-24 rounded-lg bg-white/15" />
          <span className="t-esqueleto mt-3 h-3.5 w-3/4 rounded-md bg-white/20" />
          <span className="t-esqueleto mt-2 h-3 w-1/2 rounded-md bg-white/15" />
        </div>
      </div>
      <div className="flex gap-4 border-b text-sm text-muted-foreground">
        {["Resumen", "Documentos", "Plazos y tareas", "Bitácora"].map((p, i) => (
          <span key={p} className={i === 0 ? "pb-2.5 font-medium text-foreground shadow-[inset_0_-2px_0_var(--naranja)]" : "pb-2.5"}>{p}</span>
        ))}
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="tarjeta flex flex-col rounded-[20px] bg-bloque px-5 pt-4 pb-3">
          <h2 className="mb-2 text-[17px]">Últimas actuaciones</h2>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex flex-col gap-1.5 border-b py-2.5">
              <Esqueleto className="h-3 w-28" />
              <Esqueleto className={i % 2 ? "h-3.5 w-2/3" : "h-3.5 w-11/12"} />
            </div>
          ))}
        </div>
        <div className="tarjeta flex flex-col rounded-[20px] bg-bloque px-5 pt-4 pb-3">
          <h2 className="mb-2 text-[17px]">Plazos pendientes</h2>
          {[0, 1].map((i) => (
            <div key={i} className="flex flex-col gap-2 border-b py-3">
              <Esqueleto className="h-3.5 w-4/5" />
              <Esqueleto className="h-3 w-1/3" />
            </div>
          ))}
        </div>
      </div>
    </Cargando>
  );
}

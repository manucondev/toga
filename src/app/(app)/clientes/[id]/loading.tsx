import { Cargando, Esqueleto } from "@/components/esqueleto";

/** Ficha del cliente mientras llega: nombre, las tres tarjetas (la del plazo en negro) y sus expedientes. */
export default function CargandoCliente() {
  return (
    <Cargando className="gap-8">
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <Esqueleto className="h-3.5 w-24" />
          <Esqueleto className="h-8 w-80 max-w-full" />
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-2.5 sm:grid-cols-[repeat(3,minmax(0,1fr))]">
          <div className="flex flex-col rounded-2xl bg-bloque px-4 py-3.5">
            <span className="text-[12.5px] font-medium text-muted-foreground">Expedientes abiertos</span>
            <Esqueleto className="mt-3 h-8 w-8" />
            <Esqueleto className="mt-2.5 h-3 w-24" />
          </div>
          <div className="flex flex-col rounded-2xl bg-tinta px-4 py-3.5">
            <span className="text-[12.5px] font-medium text-[#a9adb3]">Próximo plazo</span>
            <span className="t-esqueleto mt-3 h-4 w-32 rounded-md bg-white/20" />
            <span className="t-esqueleto mt-2 h-3.5 w-4/5 rounded-md bg-white/15" />
            <span className="t-esqueleto mt-2 h-3 w-1/2 rounded-md bg-white/15" />
          </div>
          <div className="flex flex-col rounded-2xl bg-bloque px-4 py-3.5">
            <span className="text-[12.5px] font-medium text-muted-foreground">Última actividad</span>
            <Esqueleto className="mt-3 h-4 w-28" />
            <Esqueleto className="mt-2 h-3.5 w-4/5" />
            <Esqueleto className="mt-2 h-3 w-16" />
          </div>
        </div>
      </div>
      <div className="flex flex-col">
        <Esqueleto className="mb-3 h-4 w-32" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center gap-3 border-b py-3">
            <Esqueleto className={i === 1 ? "h-3.5 w-1/2" : "h-3.5 w-2/3"} />
            <Esqueleto className="ml-auto h-5 w-20" />
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-3">
        <h2 className="text-[17px]">Datos</h2>
        <div className="grid gap-x-7 gap-y-4 rounded-2xl bg-bloque px-5 py-[18px] sm:grid-cols-2">
          {["DNI/NIE/CIF", "Teléfono", "Email", "Dirección"].map((d) => (
            <div key={d} className="flex flex-col gap-1.5">
              <span className="text-[12.5px] text-muted-foreground">{d}</span>
              <Esqueleto className="h-4 w-1/2" />
            </div>
          ))}
        </div>
      </div>
    </Cargando>
  );
}

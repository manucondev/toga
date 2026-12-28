import { Cargando, Esqueleto, FilaEsqueleto } from "@/components/esqueleto";

/** Lista de expedientes mientras llegan: los filtros con sus etiquetas, la cabecera de la tabla y sus filas. */
export default function CargandoExpedientes() {
  return (
    <Cargando className="gap-4">
      <h1 className="text-[30px] leading-[1.15]">Expedientes</h1>
      <div className="flex flex-wrap items-end gap-3 text-sm">
        {["Estado", "Materia", "Jurisdicción", "Responsable"].map((f) => (
          <div key={f} className="flex flex-col gap-1">
            <span>{f}</span>
            <Esqueleto className="h-9 w-36 rounded-lg" />
          </div>
        ))}
        <Esqueleto className="h-9 w-20 rounded-full" />
      </div>
      <div>
        <div className="flex gap-4 border-b py-2.5 text-[12.5px] text-muted-foreground">
          <span className="flex-[2.2]">Número y asunto</span>
          <span className="flex-[1.4]">Cliente</span>
          <span className="hidden flex-1 md:block">Jurisdicción</span>
          <span className="hidden flex-[1.2] lg:block">Responsable</span>
          <span className="w-24">Estado</span>
        </div>
        {Array.from({ length: 9 }, (_, i) => (
          <FilaEsqueleto key={i} i={i} anchos={["flex-[2.2]", "flex-[1.4]", "hidden flex-1 md:block", "hidden flex-[1.2] lg:block", "w-24"]} />
        ))}
      </div>
    </Cargando>
  );
}

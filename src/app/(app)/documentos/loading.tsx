import { Cargando, Esqueleto } from "@/components/esqueleto";

/** Documento mientras llega: nombre y procedencia, la revisión de la IA y la vista previa. */
export default function CargandoDocumento() {
  return (
    <Cargando className="gap-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex flex-col gap-2">
          <Esqueleto className="h-8 w-[26rem] max-w-full" />
          <Esqueleto className="h-3.5 w-72" />
        </div>
        <Esqueleto className="ml-auto h-9 w-28 rounded-full" />
      </div>
      <div className="flex flex-col gap-3 rounded-2xl bg-bloque p-5">
        <Esqueleto className="h-4 w-48" />
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-3 rounded-2xl bg-background p-4">
            <Esqueleto className="h-3 w-24" />
            <Esqueleto className={i % 2 ? "h-3.5 w-1/3" : "h-3.5 w-1/2"} />
            <Esqueleto className="ml-auto h-8 w-24 rounded-full" />
          </div>
        ))}
      </div>
      <Esqueleto className="h-[50vh] w-full rounded-xl" />
    </Cargando>
  );
}

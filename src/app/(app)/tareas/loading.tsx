import { Cargando, Esqueleto } from "@/components/esqueleto";

/** Mis tareas mientras llegan: el formulario de alta y la lista. */
export default function CargandoTareas() {
  return (
    <Cargando className="gap-4">
      <h1 className="text-[30px] leading-[1.15]">Mis tareas</h1>
      <div className="grid gap-3 rounded-2xl bg-bloque p-4 sm:grid-cols-[1fr_12rem_8rem_10rem]">
          {["Tarea", "Responsable", "Prioridad", "Fecha límite"].map((c) => (
            <div key={c} className="flex flex-col gap-1.5 text-sm">
              <span>{c}</span>
              <Esqueleto className="h-9 w-full rounded-lg" />
            </div>
        ))}
      </div>
      <div className="flex flex-col rounded-2xl bg-bloque px-5 py-3">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="flex items-center gap-3 border-b py-2.5">
            <Esqueleto className={i % 2 ? "h-3.5 w-1/3" : "h-3.5 w-1/2"} />
            <Esqueleto className="h-3 w-16" />
            <Esqueleto className="ml-auto h-3 w-20" />
          </div>
        ))}
      </div>
    </Cargando>
  );
}

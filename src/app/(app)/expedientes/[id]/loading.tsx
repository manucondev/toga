import { Esqueleto } from "@/components/esqueleto";

/** Cabecera del expediente y pestañas mientras llegan los datos. */
export default function CargandoExpediente() {
  return (
    <div role="status" aria-label="Cargando" className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <Esqueleto className="h-8 w-96 max-w-full" />
        <Esqueleto className="h-4 w-48" />
      </div>
      <Esqueleto className="h-9 w-full max-w-xl" />
      <Esqueleto className="h-64 w-full" />
    </div>
  );
}

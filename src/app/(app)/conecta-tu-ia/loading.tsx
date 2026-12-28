import { Cargando, Esqueleto } from "@/components/esqueleto";

/** Conecta tu IA mientras llega: la explicación y la tarjeta de tokens. */
export default function CargandoConecta() {
  return (
    <Cargando className="max-w-3xl gap-4">
      <div className="flex flex-col gap-2">
        <h1 className="text-[30px] leading-[1.15]">Conecta tu IA</h1>
        <Esqueleto className="h-3.5 w-full" />
        <Esqueleto className="h-3.5 w-2/3" />
      </div>
      <div className="flex flex-col gap-4 rounded-2xl bg-bloque p-5">
        <span className="text-[17px] font-semibold">1. Genera un token personal</span>
        {[0, 1].map((i) => <Esqueleto key={i} className="h-3.5 w-3/5" />)}
        <div className="flex gap-2">
          <Esqueleto className="h-9 flex-1 rounded-lg" />
          <Esqueleto className="h-9 w-32 rounded-full" />
        </div>
      </div>
      <div className="flex flex-col gap-3 rounded-2xl bg-bloque p-5">
        <Esqueleto className="h-4 w-56" />
        <Esqueleto className="h-24 w-full rounded-lg" />
      </div>
    </Cargando>
  );
}

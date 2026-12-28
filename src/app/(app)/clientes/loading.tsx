import { Cargando, Esqueleto, FilaEsqueleto } from "@/components/esqueleto";

/** Lista de clientes mientras llega: el buscador y la tabla con su cabecera. */
export default function CargandoClientes() {
  return (
    <Cargando className="gap-4">
      <h1 className="text-[30px] leading-[1.15]">Clientes</h1>
      <div className="flex max-w-md gap-2">
        <Esqueleto className="h-9 flex-1 rounded-lg" />
        <Esqueleto className="h-9 w-20 rounded-full" />
      </div>
      <div>
        <div className="flex gap-4 border-b py-2.5 text-[12.5px] text-muted-foreground">
          <span className="flex-[2]">Nombre</span>
          <span className="flex-1">DNI/NIE/CIF</span>
          <span className="hidden flex-1 sm:block">Tipo</span>
          <span className="hidden flex-1 md:block">Teléfono</span>
        </div>
        {Array.from({ length: 10 }, (_, i) => (
          <FilaEsqueleto key={i} i={i} anchos={["flex-[2]", "flex-1", "hidden flex-1 sm:block", "hidden flex-1 md:block"]} />
        ))}
      </div>
    </Cargando>
  );
}

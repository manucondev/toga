import Link from "next/link";
import { Button } from "@/components/ui/button";

/**
 * 404 dentro de la app, con el menú (V-10): un expediente, cliente o documento que no existe o que no puedes ver,
 * y las pantallas que tu rol no tiene (la becaria en Importar o en Actividad de la IA). No distingue los dos casos
 * para no revelar que algo existe.
 */
export default function NoEncontrado() {
  return (
    <section className="flex flex-col items-start gap-3 py-16" data-testid="no-encontrado">
      <p className="cifra-grande text-[56px] text-tercera">404</p>
      <h1 className="text-[30px] leading-[1.15]">No encontramos esta página</h1>
      <p className="max-w-prose text-muted-foreground">
        Puede que el expediente, el cliente o el documento ya no exista, que el enlace esté mal o que tu rol no tenga
        acceso a esta pantalla.
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button asChild><Link href="/">Volver a Hoy</Link></Button>
        <Button asChild variant="outline"><Link href="/expedientes">Ver expedientes</Link></Button>
      </div>
    </section>
  );
}

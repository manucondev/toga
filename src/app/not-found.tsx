import Link from "next/link";
import { LogoToga } from "@/components/logo-toga";
import { Button } from "@/components/ui/button";

/** 404 de una dirección que no existe, fuera de la app (sin sesión ni menú) (V-10). */
export default function NoEncontradoRaiz() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 bg-marco px-6 py-16 text-center" data-testid="no-encontrado">
      <LogoToga className="size-10" />
      <h1 className="text-[30px] leading-[1.15]">No encontramos esta página</h1>
      <p className="max-w-md text-muted-foreground">La dirección no existe o ha cambiado.</p>
      <Button asChild className="mt-2"><Link href="/">Ir a Toga</Link></Button>
    </main>
  );
}

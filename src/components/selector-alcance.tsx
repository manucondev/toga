import Link from "next/link";
import { cn } from "cn";
import type { Alcance } from "@/lib/hoy/alcance";

/** Interruptor «Míos / Despacho» (B13): dos enlaces, para que el alcance vaya en la URL. */
export function SelectorAlcance({ alcance, href }: { alcance: Alcance; href: (a: Alcance) => string }) {
  const opcion = (a: Alcance, texto: string) => (
    <Link
      href={href(a)}
      aria-current={alcance === a ? "true" : undefined}
      className={cn(
        "flex h-7 items-center rounded-full px-3 text-[13px] font-medium transition-colors duration-200",
        alcance === a ? "bg-tinta text-white shadow-[0_1px_2px_rgb(0_0_0/0.2)]" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {texto}
    </Link>
  );
  return (
    <nav aria-label="Qué ver" className="flex rounded-full border border-white/10 bg-white/[0.06] p-1 shadow-[inset_0_1px_0_rgb(255_255_255/0.08)]" data-testid="selector-alcance">
      {opcion("mios", "Míos")}
      {opcion("despacho", "Despacho")}
    </nav>
  );
}

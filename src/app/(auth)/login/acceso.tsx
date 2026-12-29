"use client";

import { ArrowRight } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { FormularioLogin } from "./formulario-login";

/**
 * El acceso de la portada: un botón que abre el formulario en una hoja de cristal sobre la luz. Los dos botones
 * de la portada (el de la barra y el grande) abren la misma hoja. Con `abierto` (/login?acceso) sale ya abierta.
 */
export function Acceso({ variante, abierto = false }: { variante: "barra" | "principal"; abierto?: boolean }) {
  return (
    <Dialog defaultOpen={abierto}>
      <DialogTrigger asChild>
        {variante === "barra" ? (
          <button
            type="button"
            className="h-10 rounded-full boton-tinta px-5 text-[14px] font-semibold transition-transform active:scale-[0.97]"
          >
            Entrar
          </button>
        ) : (
          <button
            type="button"
            className="vidrio-fino group inline-flex h-[52px] items-center gap-3.5 rounded-full pr-[7px] pl-6 text-[15.5px] font-semibold transition-transform active:scale-[0.97]"
          >
            Entrar en tu despacho
            <span className="grid size-[38px] place-items-center rounded-full boton-tinta transition-transform group-hover:translate-x-0.5">
              <ArrowRight className="size-4" aria-hidden />
            </span>
          </button>
        )}
      </DialogTrigger>
      <DialogContent
        className="vidrio-fino gap-0 rounded-[26px] p-7 text-foreground ring-0 sm:max-w-[400px] sm:p-8"
        // En pantallas táctiles no se salta al campo del correo: sacaría el teclado de golpe y movería la página
        // por debajo. Se enfoca la hoja; con ratón, el correo, para escribir sin hacer clic.
        onOpenAutoFocus={(e) => {
          if (window.matchMedia("(pointer: coarse)").matches) {
            e.preventDefault();
            (e.currentTarget as HTMLElement).focus();
          }
        }}
      >
        <DialogTitle className="text-[22px] leading-tight font-semibold tracking-[-0.02em]">Entra en tu despacho</DialogTitle>
        <DialogDescription className="mt-1.5 mb-6 text-sm text-muted-foreground">Con el email y la contraseña de tu despacho.</DialogDescription>
        <FormularioLogin />
      </DialogContent>
    </Dialog>
  );
}

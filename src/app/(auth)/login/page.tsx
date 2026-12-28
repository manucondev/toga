import type { Metadata } from "next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LogoToga } from "@/components/logo-toga";
import { FormularioLogin } from "./formulario-login";

export const metadata: Metadata = { title: "Acceso · Toga" };

export default function PaginaLogin() {
  return (
    <main className="flex flex-1 items-center justify-center bg-muted/40 p-6">
      <Card className="t-aparece w-full max-w-sm">
        <CardHeader>
          <span aria-hidden className="t-aparece mb-3 grid size-12 place-items-center rounded-[14px] bg-pizarra">
            <LogoToga className="size-[30px]" />
          </span>
          <CardTitle className="t-aparece text-[22px] font-semibold" style={{ "--i": 1 } as React.CSSProperties}>Toga</CardTitle>
          <CardDescription className="t-aparece" style={{ "--i": 2 } as React.CSSProperties}>Accede con tu email y contraseña del despacho.</CardDescription>
        </CardHeader>
        <CardContent className="t-aparece" style={{ "--i": 3 } as React.CSSProperties}>
          <FormularioLogin />
        </CardContent>
      </Card>
    </main>
  );
}

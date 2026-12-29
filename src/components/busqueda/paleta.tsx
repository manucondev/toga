"use client";

import { FileText, FolderOpen, Search, User } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { buscarGlobal, type ResultadoBusqueda } from "./acciones";

const RUTA = { cliente: "/clientes", expediente: "/expedientes", documento: "/documentos" } as const;
const ICONO = { cliente: User, expediente: FolderOpen, documento: FileText } as const;
const ETIQUETA = { cliente: "Cliente", expediente: "Expediente", documento: "Documento" } as const;

/** Búsqueda única con Ctrl+K (o Cmd+K) y con un botón visible (CA-1.9). */
export function PaletaBusqueda() {
  const [abierta, setAbierta] = useState(false);
  const [q, setQ] = useState("");
  const [resultados, setResultados] = useState<ResultadoBusqueda[]>([]);
  const [buscada, setBuscada] = useState("");
  const [activo, setActivo] = useState(0);
  const [buscando, iniciar] = useTransition();
  const router = useRouter();
  const idLista = useId();
  const ultima = useRef("");

  useEffect(() => {
    function atajo(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setAbierta((a) => !a);
      }
    }
    window.addEventListener("keydown", atajo);
    return () => window.removeEventListener("keydown", atajo);
  }, []);

  useEffect(() => {
    const texto = q.trim();
    if (texto.length < 2) return;
    const espera = setTimeout(() => {
      ultima.current = texto;
      iniciar(async () => {
        const r = await buscarGlobal(texto);
        if (ultima.current !== texto) return; // llegó tarde una búsqueda anterior
        setResultados(r);
        setBuscada(texto);
        setActivo(0);
      });
    }, 200);
    return () => clearTimeout(espera);
  }, [q]);

  function cambiarAbierta(valor: boolean) {
    setAbierta(valor);
    if (!valor) {
      setQ("");
      setResultados([]);
      setBuscada("");
    }
  }

  function ir(r: ResultadoBusqueda) {
    cambiarAbierta(false);
    router.push(`${RUTA[r.tipo]}/${r.id}`);
  }

  function teclado(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActivo((a) => Math.min(a + 1, resultados.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActivo((a) => Math.max(a - 1, 0));
    } else if (e.key === "Enter" && resultados[activo]) {
      e.preventDefault();
      ir(resultados[activo]);
    }
  }

  const corta = q.trim().length < 2;
  const visibles = corta ? [] : resultados;

  return (
    <>
      <Button
        variant="outline"
        onClick={() => setAbierta(true)}
        className="ml-auto h-9 w-auto max-w-md justify-start gap-2.5 border-white/10 bg-white/[0.06] px-3.5 font-normal text-tercera shadow-[inset_0_1px_0_rgb(255_255_255/0.08)] hover:bg-white/[0.1] md:ml-0 md:flex-1"
      >
        <Search className="size-4" aria-hidden />
        <span>Buscar<span className="hidden md:inline"> cliente, DNI, expediente o documento</span></span>
        <kbd className="ml-auto hidden font-sans text-xs sm:inline">Ctrl K</kbd>
      </Button>
      <Dialog open={abierta} onOpenChange={cambiarAbierta}>
        <DialogContent className="top-[20%] translate-y-0 gap-0 p-0 sm:max-w-xl" showCloseButton={false}>
          <DialogTitle className="sr-only">Buscar</DialogTitle>
          <DialogDescription className="sr-only">Clientes, expedientes y documentos por nombre, DNI, número o contenido.</DialogDescription>
          <div className="flex items-center gap-2 border-b px-3">
            <Search className="size-4 text-muted-foreground" aria-hidden />
            <input
              role="combobox"
              aria-expanded={visibles.length > 0}
              aria-controls={idLista}
              aria-activedescendant={visibles[activo] ? `${idLista}-${activo}` : undefined}
              aria-label="Buscar"
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={teclado}
              placeholder="Nombre, DNI, nº de expediente o una frase de un documento…"
              className="h-12 w-full bg-transparent text-sm outline-none"
            />
          </div>
          <ul id={idLista} role="listbox" aria-label="Resultados" className="max-h-80 overflow-y-auto p-1">
            {visibles.map((r, i) => {
              const Icono = ICONO[r.tipo];
              return (
                <li
                  key={`${r.tipo}-${r.id}`}
                  id={`${idLista}-${i}`}
                  role="option"
                  aria-selected={i === activo}
                  onMouseEnter={() => setActivo(i)}
                  onClick={() => ir(r)}
                  className="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm aria-selected:bg-accent"
                >
                  <Icono className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate font-medium">{r.titulo}</span>
                    {r.subtitulo && <span className="truncate text-xs text-muted-foreground">{r.subtitulo}</span>}
                  </span>
                  <span className="ml-auto text-xs text-muted-foreground">{ETIQUETA[r.tipo]}</span>
                </li>
              );
            })}
          </ul>
          {!corta && !buscando && buscada === q.trim() && resultados.length === 0 && (
            <p className="px-4 pb-4 text-sm text-muted-foreground">Sin resultados para «{q.trim()}».</p>
          )}
          {corta && <p className="px-4 pb-4 text-xs text-muted-foreground">Escribe al menos dos letras. Sin tildes también vale.</p>}
        </DialogContent>
      </Dialog>
    </>
  );
}

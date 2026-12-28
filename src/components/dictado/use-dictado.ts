"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Dictado con la Web Speech API («Salgo del juzgado», CA-6.36). Comprobado el 28-12-2026 (MDN, caniuse y
 * mdn/browser-compat-data): Safari y Safari de iOS desde 14.1 con prefijo webkit (exige Siri activado), Chrome y
 * Edge (webkit desde 33, sin prefijo desde 139), Firefox de escritorio sin prefijo desde 160; Firefox de Android,
 * no. Se detecta en tiempo de ejecución: sin soporte, el micro no se pinta y queda el cuadro de texto.
 * Dónde se transcribe lo decide el navegador; si Chrome dice que puede hacerlo en el dispositivo
 * (`processLocally`, Chrome 139+), se le pide y se avisa de ello.
 */

type Alternativa = { transcript: string };
type Resultado = { isFinal: boolean; length: number; [i: number]: Alternativa };
type EventoResultado = { resultIndex: number; results: { length: number; [i: number]: Resultado } };
type Reconocedor = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  processLocally?: boolean;
  onresult: ((e: EventoResultado) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};
type Constructor = {
  new (): Reconocedor;
  available?: (o: { langs: string[]; processLocally: boolean }) => Promise<string>;
};

export const IDIOMA = "es-ES";

function constructorDelNavegador(): Constructor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: Constructor; webkitSpeechRecognition?: Constructor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const ERRORES: Record<string, string> = {
  "not-allowed": "El navegador no deja usar el micrófono. Dale permiso (en el iPhone, también con Siri activado) o escribe el texto.",
  "service-not-allowed": "El navegador no deja usar el reconocimiento de voz (en el iPhone hace falta Siri activado). Puedes escribir o pegar el texto.",
  "no-speech": "No se ha oído nada. Vuelve a pulsar el micro y habla cerca del teléfono.",
  "audio-capture": "No se encuentra el micrófono.",
  network: "El servicio de voz del navegador no responde. Escribe o pega el texto.",
  "language-not-supported": "Este navegador no reconoce español de España. Escribe o pega el texto.",
};

export type Dictado = {
  /** null mientras se comprueba (primer render, también en el servidor). */
  soportado: boolean | null;
  /** El navegador ha dicho que transcribe en el dispositivo. */
  local: boolean;
  grabando: boolean;
  /** Lo que se está oyendo y aún puede cambiar. */
  provisional: string;
  error: string | null;
  empezar(): void;
  parar(): void;
};

/** `alFinal` recibe cada trozo ya definitivo, para añadirlo al cuadro de texto (que sigue siendo editable). */
export function useDictado(alFinal: (texto: string) => void): Dictado {
  const [soportado, setSoportado] = useState<boolean | null>(null);
  const [local, setLocal] = useState(false);
  const [grabando, setGrabando] = useState(false);
  const [provisional, setProvisional] = useState("");
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<Reconocedor | null>(null);
  const alFinalRef = useRef(alFinal);
  useEffect(() => {
    alFinalRef.current = alFinal;
  }, [alFinal]);

  useEffect(() => {
    const C = constructorDelNavegador();
    let vivo = true;
    // Se decide tras montar: el servidor no sabe qué navegador hay al otro lado.
    queueMicrotask(() => vivo && setSoportado(!!C));
    C?.available?.({ langs: [IDIOMA], processLocally: true })
      .then((r) => vivo && setLocal(r === "available"))
      .catch(() => undefined);
    return () => {
      vivo = false;
      rec.current?.abort();
    };
  }, []);

  const empezar = useCallback(() => {
    const C = constructorDelNavegador();
    if (!C || rec.current) return;
    const r = new C();
    r.lang = IDIOMA;
    r.interimResults = true;
    r.continuous = true;
    if (local) r.processLocally = true;
    r.onresult = (e) => {
      let oido = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        const texto = res[0]?.transcript ?? "";
        if (res.isFinal) alFinalRef.current(texto.trim());
        else oido += texto;
      }
      setProvisional(oido.trim());
    };
    r.onerror = (e) => {
      if (e.error !== "aborted") setError(ERRORES[e.error] ?? "El dictado se ha cortado. Vuelve a pulsar el micro o escribe el texto.");
    };
    r.onend = () => {
      rec.current = null;
      setGrabando(false);
      setProvisional("");
    };
    setError(null);
    rec.current = r;
    try {
      r.start();
      setGrabando(true);
    } catch {
      rec.current = null;
      setError("No se ha podido empezar a dictar. Escribe o pega el texto.");
    }
  }, [local]);

  const parar = useCallback(() => rec.current?.stop(), []);

  return { soportado, local, grabando, provisional, error, empezar, parar };
}

/** Texto de espera con brillo (CA-6.4, .t-shimmer en globals.css). Con movimiento reducido es texto normal. */
export function TextoEsperando({ texto, className }: { texto: string; className?: string }) {
  return (
    <span className={`t-shimmer ${className ?? ""}`} data-text={texto}>
      {texto}
    </span>
  );
}

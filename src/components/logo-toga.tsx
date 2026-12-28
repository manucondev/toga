/**
 * El signo de Toga: las dos mitades de una toga abiertas (también un libro abierto), sin fondo y de un solo
 * color, el del texto (`currentColor`). Mismo dibujo en el icono de la pestaña (src/app/icon.svg).
 */
export function LogoToga({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M4.2 6.4c-.1-1.6 1.5-2.6 2.9-1.8l3.4 2c.6.4 1 1 1 1.8v11c0 1.3-1.3 2.1-2.5 1.6l-2.6-1.2a2.6 2.6 0 0 1-1.5-2.2Z" />
      <path d="M19.8 6.4c.1-1.6-1.5-2.6-2.9-1.8l-3.4 2c-.6.4-1 1-1 1.8v11c0 1.3 1.3 2.1 2.5 1.6l2.6-1.2a2.6 2.6 0 0 0 1.5-2.2Z" />
    </svg>
  );
}

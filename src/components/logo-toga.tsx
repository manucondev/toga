/**
 * El signo de Toga: una toga abstracta, en el oro de Derecho Virtual, con la chorrera blanca en el cuello y la
 * abertura central. Se dibuja sobre la pizarra (el sello del carril y el icono de la pestaña, src/app/icon.svg).
 */
export function LogoToga({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className}>
      <path fill="var(--oro)" d="M12 3.2c-2.5 0-4.5.7-5.8 2C5.5 10.6 4.4 15.8 2.7 20.8h18.6c-1.7-5-2.8-10.2-3.5-15.6-1.3-1.3-3.3-2-5.8-2Z" />
      <path fill="#f6f1e8" d="M9.4 4.4 12 10.2l2.6-5.8c-.8-.3-1.7-.4-2.6-.4s-1.8.1-2.6.4Z" />
      <path d="M12 10.2v10.6" stroke="var(--pizarra)" strokeWidth="1.2" />
    </svg>
  );
}

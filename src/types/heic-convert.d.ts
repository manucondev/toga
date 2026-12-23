// heic-convert no publica tipos. Firma comprobada en node_modules/heic-convert/README.md e index.js (v2.1.0).
declare module "heic-convert" {
  type Opciones = { buffer: ArrayBufferLike | Uint8Array; format: "JPEG" | "PNG"; quality?: number };
  // Devuelve un Buffer de Node (jpeg-js), que es un Uint8Array.
  function convert(opciones: Opciones): Promise<Uint8Array>;
  export default convert;
}

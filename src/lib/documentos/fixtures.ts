/** Archivos mínimos y ficticios para los tests de documentos (se generan en memoria). */
import { Document, Packer, Paragraph } from "docx";
import { PDFDocument, StandardFonts } from "pdf-lib";

export async function pdfConTexto(texto: string): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const pagina = pdf.addPage([400, 200]);
  pagina.drawText(texto, { x: 20, y: 150, size: 12, font: await pdf.embedFont(StandardFonts.Helvetica) });
  return pdf.save();
}

/** PDF "escaneado": solo una imagen, sin capa de texto. */
export async function pdfEscaneado(): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const imagen = await pdf.embedPng(PNG_1X1);
  pdf.addPage([400, 200]).drawImage(imagen, { x: 0, y: 0, width: 400, height: 200 });
  return pdf.save();
}

export async function docxConTexto(texto: string): Promise<Uint8Array> {
  const doc = new Document({ sections: [{ children: [new Paragraph(texto)] }] });
  return new Uint8Array(await Packer.toBuffer(doc));
}

const b64 = (s: string) => Uint8Array.from(Buffer.from(s, "base64"));

export const PNG_1X1 = b64("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAwS2OUAAAAABJRU5ErkJggg==");

// JPEG mínimo válido (1x1 gris).
export const JPEG_1X1 = b64(
  "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=",
);

// Cabecera ftyp de un HEIC (lo que el detector reconoce); el resto es basura: sirve de HEIC corrupto.
export const HEIC_CORRUPTO = new Uint8Array([
  0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63, 0x00, 0x00, 0x00, 0x00,
  0x6d, 0x69, 0x66, 0x31, 0x68, 0x65, 0x69, 0x63, 0xde, 0xad, 0xbe, 0xef, 0x00, 0x01, 0x02, 0x03,
]);

// Cabecera de un ejecutable de Windows (MZ … PE).
export const EJECUTABLE = (() => {
  const b = new Uint8Array(256);
  b.set([0x4d, 0x5a], 0);
  b.set([0x80, 0x00, 0x00, 0x00], 0x3c);
  b.set([0x50, 0x45, 0x00, 0x00], 0x80);
  return b;
})();

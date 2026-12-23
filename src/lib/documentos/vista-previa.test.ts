import { existsSync, readFileSync } from "node:fs";
import { fileTypeFromBuffer } from "file-type";
import { describe, expect, it } from "vitest";
import { HEIC_CORRUPTO, JPEG_1X1, pdfConTexto } from "@/lib/documentos/fixtures";
import { generarVistaPrevia } from "@/lib/documentos/vista-previa";

// Foto HEIC real y ficticia que aporta Manuel (supabase/seed/fotos/LEEME.md). Sin ella, este test se salta.
const FOTO_HEIC = "supabase/seed/fotos/foto-parte-amistoso.heic";

describe("generarVistaPrevia (CA-1.16)", () => {
  it.skipIf(!existsSync(FOTO_HEIC))("heic_genera_copia_jpeg", async () => {
    const r = await generarVistaPrevia(new Uint8Array(readFileSync(FOTO_HEIC)), "image/heic");
    expect(r.estado).toBe("generada");
    if (r.estado !== "generada") return;
    expect((await fileTypeFromBuffer(r.jpeg))?.mime).toBe("image/jpeg");
  });

  it("heic_corrupto_se_guarda_sin_vista_previa: devuelve un aviso en vez de fallar", async () => {
    expect(await generarVistaPrevia(HEIC_CORRUPTO, "image/heic")).toEqual({
      estado: "fallida",
      aviso: "No se ha podido preparar la vista previa de esta foto. Se ha guardado igualmente y puedes descargarla.",
    });
  });

  it("PDF, JPG y PNG no necesitan copia: el navegador los muestra tal cual", async () => {
    expect(await generarVistaPrevia(JPEG_1X1, "image/jpeg")).toEqual({ estado: "no_necesaria" });
    expect(await generarVistaPrevia(await pdfConTexto("x"), "application/pdf")).toEqual({ estado: "no_necesaria" });
  });
});

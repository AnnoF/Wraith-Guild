import { readUploadedImage } from "@/lib/uploads";

// `next start` ne sert que les fichiers présents dans public/ à son démarrage :
// une image envoyée depuis restait donc introuvable jusqu'au redémarrage
// suivant. Cette route la lit sur le disque au moment de la demande.
export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const image = await readUploadedImage((await params).path);
  if (!image) return new Response("Introuvable", { status: 404 });

  return new Response(new Uint8Array(image.bytes), {
    headers: {
      "Content-Type": image.type,
      // Le nom de fichier est un UUID : son contenu ne change jamais.
      "Cache-Control": "public, max-age=31536000, immutable"
    }
  });
}

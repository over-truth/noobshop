import { readFile } from "@/lib/media";

// Serves merchant media in local-disk mode: GET /media/<key...>
// (In S3 mode the stored URL points at the bucket/CDN instead.)
export async function GET(_request: Request, ctx: { params: Promise<{ key?: string[] }> }) {
  const { key } = await ctx.params;
  const storageKey = (key ?? []).join("/");
  if (!storageKey || storageKey.includes("..")) return new Response("Not found", { status: 404 });
  const bytes = await readFile(storageKey);
  if (!bytes) return new Response("Not found", { status: 404 });
  const ext = storageKey.split(".").pop()?.toLowerCase();
  const types: Record<string, string> = {
    jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp",
    gif: "image/gif", svg: "image/svg+xml", avif: "image/avif",
  };
  return new Response(bytes as unknown as BodyInit, {
    headers: {
      "content-type": types[ext ?? ""] ?? "application/octet-stream",
      "cache-control": "public, max-age=31536000, immutable",
    },
  });
}

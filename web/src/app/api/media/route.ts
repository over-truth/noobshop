import { getActiveStore, can } from "@/lib/auth";
import { withStore } from "@/lib/tenant";
import * as schema from "@/lib/db/schema";
import { saveFile, validateUpload } from "@/lib/media";

// Merchant media upload: POST /api/media (multipart form-data, field "file").
// Media belongs to the store and is served from /media/<key> (or S3 public URL).
export async function POST(request: Request) {
  const active = await getActiveStore();
  if (!active || !can(active.role, "products")) {
    return json({ error: "unauthorized" }, 401);
  }
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ error: "expected multipart form data" }, 400);
  }
  const file = form.get("file");
  if (!(file instanceof File)) return json({ error: "missing file field" }, 400);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const problem = validateUpload({ name: file.name, type: file.type, size: bytes.length });
  if (problem) return json({ error: problem }, 422);

  const stored = await saveFile(active.store.id, { name: file.name, type: file.type, bytes });
  const [asset] = await withStore(active.store.id, (tx) =>
    tx
      .insert(schema.mediaAssets)
      .values({
        storeId: active.store.id,
        filename: file.name.slice(0, 255),
        mimeType: file.type,
        sizeBytes: stored.sizeBytes,
        storageKey: stored.storageKey,
        url: stored.url,
      })
      .returning(),
  );
  return json({ id: asset.id, url: asset.url, filename: asset.filename, sizeBytes: asset.sizeBytes }, 201);
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
}

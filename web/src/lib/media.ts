import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync, readFileSync, existsSync, unlinkSync } from "node:fs";
import path from "node:path";

// ---------------------------------------------------------------------------
// Media storage. Two drivers:
// - local disk (default, works in dev and self-hosted single-node setups)
// - S3-compatible object storage (S3, R2, MinIO, OSS) when S3_* env is set
// Merchants own their media: every file is recorded in media_assets and can
// be exported or copied to their own bucket.
// ---------------------------------------------------------------------------

export type StoredFile = { storageKey: string; url: string; sizeBytes: number };

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/svg+xml",
  "image/avif",
]);

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export function validateUpload(file: { name: string; type: string; size: number }): string | null {
  if (!ALLOWED_TYPES.has(file.type)) return `不支持的文件类型：${file.type || "未知"}（支持 JPG/PNG/WebP/GIF/SVG/AVIF）`;
  if (file.size > MAX_UPLOAD_BYTES) return "文件超过 10MB 限制";
  return null;
}

function extension(name: string, mime: string): string {
  const fromName = path.extname(name).toLowerCase();
  if (fromName) return fromName;
  const map: Record<string, string> = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif", "image/svg+xml": ".svg", "image/avif": ".avif" };
  return map[mime] ?? ".bin";
}

function localStorageRoot(): string {
  return process.env.MEDIA_ROOT ?? path.join(process.cwd(), ".data", "media");
}

function s3Configured(): boolean {
  return Boolean(process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY);
}

export async function saveFile(storeId: string, file: { name: string; type: string; bytes: Uint8Array }): Promise<StoredFile> {
  const ext = extension(file.name, file.type);
  const hash = createHash("sha256").update(file.bytes).digest("hex").slice(0, 12);
  const key = `${storeId}/${new Date().toISOString().slice(0, 7)}/${randomUUID()}-${hash}${ext}`;

  if (s3Configured()) {
    const { putS3Object } = await import("./s3");
    const url = await putS3Object(key, file.bytes, file.type);
    return { storageKey: key, url, sizeBytes: file.bytes.length };
  }

  const root = localStorageRoot();
  const full = path.join(root, key);
  mkdirSync(path.dirname(full), { recursive: true });
  writeFileSync(full, file.bytes);
  return { storageKey: key, url: `/media/${key}`, sizeBytes: file.bytes.length };
}

export async function readFile(storageKey: string): Promise<Uint8Array | null> {
  if (s3Configured()) {
    const { getS3Object } = await import("./s3");
    return getS3Object(storageKey);
  }
  const full = path.join(localStorageRoot(), storageKey);
  if (!existsSync(full)) return null;
  return readFileSync(full);
}

export async function deleteFile(storageKey: string): Promise<void> {
  if (s3Configured()) {
    const { deleteS3Object } = await import("./s3");
    return deleteS3Object(storageKey);
  }
  const full = path.join(localStorageRoot(), storageKey);
  if (existsSync(full)) unlinkSync(full);
}

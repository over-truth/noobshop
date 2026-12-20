import { createHash, createHmac } from "node:crypto";

// Minimal S3-compatible client (AWS Signature V4) for PUT/GET/DELETE of
// merchant media. Works with AWS S3, Cloudflare R2, MinIO, Alibaba OSS (S3 mode).
// Env: S3_BUCKET, S3_REGION, S3_ENDPOINT (optional for R2/MinIO),
//      S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_PUBLIC_URL (optional CDN base).

function config() {
  const bucket = process.env.S3_BUCKET!;
  const region = process.env.S3_REGION ?? "us-east-1";
  const endpoint = process.env.S3_ENDPOINT?.replace(/\/$/, "") ?? `https://s3.${region}.amazonaws.com`;
  return { bucket, region, endpoint, accessKey: process.env.S3_ACCESS_KEY_ID!, secretKey: process.env.S3_SECRET_ACCESS_KEY! };
}

function hmac(key: Buffer | string, data: string): Buffer {
  return createHmac("sha256", key).update(data).digest();
}

function signedRequest(method: string, key: string, body: Uint8Array = new Uint8Array(), contentType?: string) {
  const { bucket, region, endpoint, accessKey, secretKey } = config();
  const url = new URL(`${endpoint}/${bucket}/${key}`);
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = createHash("sha256").update(body).digest("hex");
  const headers: Record<string, string> = {
    host: url.host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };
  if (contentType) headers["content-type"] = contentType;
  const signedHeaders = Object.keys(headers).sort().join(";");
  const canonicalHeaders = Object.keys(headers).sort().map((h) => `${h}:${headers[h]}`).join("\n") + "\n";
  const canonicalRequest = [method, url.pathname, "", canonicalHeaders, signedHeaders, payloadHash].join("\n");
  const scope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = ["AWS4-HMAC-SHA256", amzDate, scope, createHash("sha256").update(canonicalRequest).digest("hex")].join("\n");
  const signingKey = hmac(hmac(hmac(hmac(`AWS4${secretKey}`, dateStamp), region), "s3"), "aws4_request");
  const signature = createHmac("sha256", signingKey).update(stringToSign).digest("hex");
  const authorization = `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  return { url, headers: { ...headers, authorization }, payloadHash };
}

export async function putS3Object(key: string, body: Uint8Array, contentType: string): Promise<string> {
  const { url, headers } = signedRequest("PUT", key, body, contentType);
  const res = await fetch(url, { method: "PUT", headers: { ...headers, "content-length": String(body.length) }, body: body as BodyInit });
  if (!res.ok) throw new Error(`S3 upload failed: HTTP ${res.status}`);
  const base = process.env.S3_PUBLIC_URL?.replace(/\/$/, "") ?? `${url.origin}/${config().bucket}`;
  return `${base}/${key}`;
}

export async function getS3Object(key: string): Promise<Uint8Array | null> {
  const { url, headers } = signedRequest("GET", key);
  const res = await fetch(url, { method: "GET", headers });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`S3 read failed: HTTP ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
}

export async function deleteS3Object(key: string): Promise<void> {
  const { url, headers } = signedRequest("DELETE", key);
  const res = await fetch(url, { method: "DELETE", headers });
  if (!res.ok && res.status !== 404) throw new Error(`S3 delete failed: HTTP ${res.status}`);
}

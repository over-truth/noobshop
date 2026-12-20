import { hmac } from "./crypto";

// ---------------------------------------------------------------------------
// Webhook delivery with HMAC signatures and retries.
// Header: x-noobshop-signature: sha256=<hmac of "<timestamp>.<body>">
// ---------------------------------------------------------------------------

export type WebhookEndpoint = { id: string; url: string; secret: string; topics: unknown };

export function signWebhook(secret: string, timestamp: number, body: string): string {
  return hmac(secret, `${timestamp}.${body}`);
}

export type DeliveryResult = { endpointId: string; status: "delivered" | "failed"; attempts: number; error?: string };

export async function deliverWebhook(
  endpoint: WebhookEndpoint,
  topic: string,
  payload: unknown,
  opts: { attempts?: number; fetcher?: typeof fetch } = {},
): Promise<DeliveryResult> {
  const maxAttempts = opts.attempts ?? 3;
  const fetcher = opts.fetcher ?? fetch;
  const body = JSON.stringify({ topic, data: payload });
  let lastError = "";
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const timestamp = Math.floor(Date.now() / 1000);
    const signature = signWebhook(endpoint.secret, timestamp, body);
    try {
      const res = await fetcher(endpoint.url, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-noobshop-topic": topic,
          "x-noobshop-timestamp": String(timestamp),
          "x-noobshop-signature": `sha256=${signature}`,
        },
        body,
      });
      if (res.ok) return { endpointId: endpoint.id, status: "delivered", attempts: attempt };
      lastError = `HTTP ${res.status}`;
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
    if (attempt < maxAttempts) await new Promise((r) => setTimeout(r, 250 * attempt));
  }
  return { endpointId: endpoint.id, status: "failed", attempts: maxAttempts, error: lastError };
}

export function topicsMatch(topics: unknown, topic: string): boolean {
  if (!Array.isArray(topics)) return false;
  return topics.includes("*") || topics.includes(topic);
}

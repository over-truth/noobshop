import { eq } from "drizzle-orm";
import { requireStore } from "@/lib/auth";
import { withStore } from "@/lib/tenant";
import * as schema from "@/lib/db/schema";

// Public REST API v1 for merchants (and their integrations).
// Auth: Authorization: Bearer nsk_...
// Every response is tenant-scoped through RLS.
export async function GET(request: Request, ctx: { params: Promise<{ path?: string[] }> }) {
  return handle(request, ctx);
}
export async function POST(request: Request, ctx: { params: Promise<{ path?: string[] }> }) {
  return handle(request, ctx);
}
export async function PATCH(request: Request, ctx: { params: Promise<{ path?: string[] }> }) {
  return handle(request, ctx);
}
export async function DELETE(request: Request, ctx: { params: Promise<{ path?: string[] }> }) {
  return handle(request, ctx);
}

async function handle(request: Request, ctx: { params: Promise<{ path?: string[] }> }): Promise<Response> {
  const auth = await authenticate(request);
  if (!auth) return json({ error: "unauthorized", message: "Provide a valid API key: Authorization: Bearer nsk_..." }, 401);
  const { storeId } = auth;
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api\/v1\/?/, "").split("/").filter(Boolean);
  const method = request.method;
  const { api } = await import("@/lib/api");

  try {
    if (path[0] === "shop" && method === "GET") return json(await api.getShop(storeId));
    if (path[0] === "products") {
      if (path.length === 1 && method === "GET") return json(await api.listProducts(storeId, url.searchParams));
      if (path.length === 1 && method === "POST") return json(await api.createProduct(storeId, await request.json()), 201);
      if (path.length === 2 && method === "GET") return json(await api.getProduct(storeId, path[1]));
      if (path.length === 2 && method === "PATCH") return json(await api.updateProduct(storeId, path[1], await request.json()));
      if (path.length === 2 && method === "DELETE") return json(await api.deleteProduct(storeId, path[1]));
      if (path.length === 3 && path[2] === "variants" && method === "GET") return json(await api.listVariants(storeId, path[1]));
    }
    if (path[0] === "orders") {
      if (path.length === 1 && method === "GET") return json(await api.listOrders(storeId, url.searchParams));
      if (path.length === 2 && method === "GET") return json(await api.getOrder(storeId, path[1]));
      if (path.length === 2 && method === "PATCH") return json(await api.updateOrder(storeId, path[1], await request.json()));
    }
    if (path[0] === "customers" && method === "GET") return json(await api.listCustomers(storeId));
    if (path[0] === "webhooks" && method === "GET") return json(await api.listWebhooks(storeId));
    if (path[0] === "discounts" && method === "GET") return json(await api.listDiscounts(storeId));
    return json({ error: "not_found", message: `No route for ${method} /api/v1/${path.join("/")}` }, 404);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Server error";
    return json({ error: "bad_request", message }, 400);
  }
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8" } });
}

async function authenticate(request: Request): Promise<{ storeId: string } | null> {
  const header = request.headers.get("authorization") ?? "";
  const match = header.match(/^Bearer\s+(nsk_[A-Za-z0-9_-]+)$/i);
  if (!match) return null;
  const raw = match[1];
  const prefix = raw.slice(0, 12);
  const { sha256 } = await import("@/lib/crypto");
  const { getDb, rawQuery } = await import("@/lib/db/client");
  const { sql } = await import("drizzle-orm");
  const db = await getDb();
  const rows = await rawQuery<{ store_id: string | null }>(db, sql`select noobshop_store_for_api_key(${prefix}, ${sha256(raw)}) as store_id`);
  const storeId = rows[0]?.store_id;
  return storeId ? { storeId } : null;
}

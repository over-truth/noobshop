import { runMaintenance } from "@/lib/maintenance";

// Scheduled maintenance endpoint: GET /api/cron?secret=...
// In production this is called by a scheduler (cron, Windows Task Scheduler,
// or a cloud scheduler) once an hour. It is safe to run repeatedly.
export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const secret = process.env.CRON_SECRET;
  const provided = url.searchParams.get("secret") ?? request.headers.get("x-cron-secret");
  if (!secret || provided !== secret) {
    return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { "content-type": "application/json" } });
  }
  const result = await runMaintenance();
  return new Response(JSON.stringify({ ok: true, ...result }), { headers: { "content-type": "application/json" } });
}

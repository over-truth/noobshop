import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { getActiveStore, can } from "@/lib/auth";
import { runStaticExport } from "@/lib/export-runner";

// Streams a zip of the statically exported storefront.
// GET /admin/settings/export/static
export async function GET() {
  const active = await getActiveStore();
  if (!active || !can(active.role, "export")) {
    return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401, headers: { "content-type": "application/json" } });
  }
  const store = active.store;
  const workDir = path.join(process.cwd(), ".data", "exports", `${store.slug}-${Date.now()}`);
  try {
    await runStaticExport(store.id, workDir);
    const zipPath = `${workDir}.zip`;
    execFileSync("powershell", ["-NoProfile", "-Command", `Compress-Archive -Path '${workDir}\\*' -DestinationPath '${zipPath}' -Force`]);
    const { readFileSync } = await import("node:fs");
    const zip = readFileSync(zipPath);
    return new Response(zip, {
      headers: {
        "content-type": "application/zip",
        "content-disposition": `attachment; filename="${store.slug}-static-${new Date().toISOString().slice(0, 10)}.zip"`,
      },
    });
  } finally {
    try {
      if (existsSync(workDir)) rmSync(workDir, { recursive: true, force: true });
      if (existsSync(`${workDir}.zip`)) rmSync(`${workDir}.zip`, { force: true });
    } catch {
      // best effort cleanup
    }
  }
}

import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..", "web", "src");

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (full.endsWith(".tsx") || full.endsWith(".ts")) out.push(full);
  }
  return out;
}

// 1) Mark server-action modules explicitly.
const useServerFiles = [
  "app/(storefront)/actions.ts",
  "app/(storefront)/checkout-actions.ts",
  "app/admin/actions/catalog.ts",
  "app/admin/actions/orders.ts",
  "app/admin/actions/platform.ts",
  "app/admin/actions/danger.ts",
];
for (const rel of useServerFiles) {
  const file = path.join(root, rel);
  const c = readFileSync(file, "utf8");
  if (!c.startsWith('"use server"')) writeFileSync(file, `"use server";\n\n${c}`);
}

// 2) Report "use server" modules with exports that are not async functions.
for (const file of walk(root)) {
  const c = readFileSync(file, "utf8");
  if (!c.startsWith('"use server"')) continue;
  const bad = [...c.matchAll(/^export (const|function|type|class|let)\s+(\w+)/gm)]
    .filter((m) => m[1] !== "function")
    .map((m) => m[2]);
  if (bad.length > 0) console.log(`${path.relative(root, file)}: non-async exports -> ${bad.join(", ")}`);
}
console.log("done");

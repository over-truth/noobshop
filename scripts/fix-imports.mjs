import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..", "web");

const files = [
  "src/app/(storefront)/cart/page.tsx",
  "src/app/(storefront)/checkout-actions.ts",
  "src/app/(storefront)/checkout/complete/page.tsx",
  "src/app/(storefront)/checkout/page.tsx",
  "src/app/(storefront)/checkout/thanks/page.tsx",
  "src/app/(storefront)/sitemap.ts",
  "src/lib/storefront/load.ts",
];

for (const f of files) {
  let c = readFileSync(path.join(root, f), "utf8");
  // Drop the bogus withStore imports from the lookup module.
  c = c.replace(/import \{ withStore \} from "@\/lib\/tenant-lookup";\n?/g, "");
  // If withStore was merged into a lookup import, move it out.
  c = c.replace(/import \{([^}]*)\} from "@\/lib\/tenant-lookup";/g, (m, names) => {
    const list = names.split(",").map((n) => n.trim()).filter(Boolean);
    const keep = list.filter((n) => n !== "withStore");
    const out = [];
    if (keep.length) out.push(`import { ${keep.join(", ")} } from "@/lib/tenant-lookup";`);
    if (keep.length !== list.length) out.push(`import { withStore } from "@/lib/tenant";`);
    return out.join("\n");
  });
  // Collapse duplicate imports of withStore.
  const lines = c.split("\n");
  const seen = new Set();
  c = lines
    .filter((line) => {
      if (line.trim() === 'import { withStore } from "@/lib/tenant";') {
        if (seen.has("withStore")) return false;
        seen.add("withStore");
      }
      return true;
    })
    .join("\n");
  writeFileSync(path.join(root, f), c);
}
console.log("done");

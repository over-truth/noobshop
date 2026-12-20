#!/usr/bin/env node
// noobshop theme CLI
// Usage:
//   noobshop-theme push <theme-dir> [--url http://localhost:3000] [--slug demo]
//   noobshop-theme validate <theme-dir>
// A theme directory contains theme.json (see theme-sdk/schema.ts).
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

const [command, dir, ...rest] = process.argv.slice(2);

function flag(name, fallback) {
  const i = rest.indexOf(`--${name}`);
  return i >= 0 ? rest[i + 1] : fallback;
}

function die(message) {
  console.error(`error: ${message}`);
  process.exit(1);
}

if (!command || !dir) die("usage: noobshop-theme <push|validate> <theme-dir> [--url URL] [--slug STORE]");

const themePath = path.join(dir, "theme.json");
if (!existsSync(themePath)) die(`theme.json not found in ${dir}`);
const theme = JSON.parse(readFileSync(themePath, "utf8"));

// Minimal validation shared with the server-side schema.
const KNOWN_TYPES = new Set([
  "announcement-bar", "header", "hero", "product-grid", "featured-product",
  "rich-text", "image-with-text", "testimonial-carousel", "newsletter", "footer",
]);
const problems = [];
if (!theme.name) problems.push("theme.json: name is required");
if (!Array.isArray(theme.presets?.home)) problems.push("theme.json: presets.home must be an array");
for (const section of theme.presets?.home ?? []) {
  if (!KNOWN_TYPES.has(section.type)) problems.push(`unknown section type: ${section.type}`);
}

if (command === "validate") {
  if (problems.length) {
    console.error(problems.join("\n"));
    process.exit(1);
  }
  console.log(`OK: ${theme.name}@${theme.version ?? "1.0.0"}`);
  process.exit(0);
}

if (command === "push") {
  if (problems.length) die(problems.join("; "));
  const baseUrl = flag("url", process.env.NOOBSHOP_URL ?? "http://localhost:3000");
  const slug = flag("slug", process.env.NOOBSHOP_STORE ?? "demo");
  const token = process.env.NOOBSHOP_SESSION_TOKEN;
  if (!token) die("set NOOBSHOP_SESSION_TOKEN (merchant session cookie value)");
  const res = await fetch(`${baseUrl}/api/themes/upload?store=${slug}`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: `noobshop_session=${token}` },
    body: JSON.stringify(theme),
  });
  const body = await res.text();
  if (!res.ok) die(`upload failed (${res.status}): ${body}`);
  console.log(body);
  process.exit(0);
}

die(`unknown command: ${command}`);

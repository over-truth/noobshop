import { z } from "zod";
import { SECTIONS, type SectionDefinition } from "../lib/theme/sections";

// ---------------------------------------------------------------------------
// noobshop theme SDK: the contract for developer theme packages.
// A theme package is a directory with theme.json + optional React components.
// ---------------------------------------------------------------------------

export const themeManifestSchema = z.object({
  name: z.string().min(1).max(120),
  version: z.string().default("1.0.0"),
  developer: z.string().max(120).optional(),
  description: z.string().max(500).optional(),
  colorScheme: z
    .object({
      background: z.string().default("#ffffff"),
      foreground: z.string().default("#171717"),
      accent: z.string().default("#0f766e"),
      muted: z.string().default("#f5f5f5"),
    })
    .default({}),
  presets: z
    .object({
      home: z.array(z.object({ type: z.string(), settings: z.record(z.string(), z.unknown()).default({}) })).default([]),
      product: z.array(z.object({ type: z.string(), settings: z.record(z.string(), z.unknown()).default({}) })).default([]),
    })
    .default({ home: [], product: [] }),
});

export type ThemeManifest = z.infer<typeof themeManifestSchema>;

export function sectionRegistry(): SectionDefinition[] {
  return SECTIONS;
}

export function validateTheme(input: unknown): { ok: true; theme: ThemeManifest } | { ok: false; errors: string[] } {
  const parsed = themeManifestSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errors: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) };
  const known = new Set(SECTIONS.map((s) => s.type));
  const errors: string[] = [];
  for (const [where, list] of Object.entries(parsed.data.presets)) {
    list.forEach((section, i) => {
      if (!known.has(section.type)) errors.push(`presets.${where}[${i}]: unknown section type "${section.type}"`);
    });
  }
  return errors.length ? { ok: false, errors } : { ok: true, theme: parsed.data };
}

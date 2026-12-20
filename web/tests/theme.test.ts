import { describe, expect, it } from "vitest";
import { SECTIONS, SECTION_MAP, sectionDefaults } from "@/lib/theme/sections";
import { OFFICIAL_THEMES } from "@/lib/theme/official";

// Snapshot-style contract tests for the section registry: every official
// theme must only use known section types and known setting keys, so a theme
// can never render an unknown component or silently drop a setting.
describe("section registry", () => {
  it("has unique section types", () => {
    const types = SECTIONS.map((s) => s.type);
    expect(new Set(types).size).toBe(types.length);
  });

  it("every section has at least one field with a stable key", () => {
    for (const section of SECTIONS) {
      expect(section.fields.length).toBeGreaterThan(0);
      const keys = section.fields.map((f) => f.key);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });

  it("produces defaults for every field", () => {
    for (const section of SECTIONS) {
      const defaults = sectionDefaults(section.type);
      for (const field of section.fields) {
        expect(field.key in defaults).toBe(true);
      }
    }
  });
});

describe("official themes", () => {
  it("ships at least three themes", () => {
    expect(OFFICIAL_THEMES.length).toBeGreaterThanOrEqual(3);
  });

  for (const theme of OFFICIAL_THEMES) {
    it(`${theme.name} uses only known sections and settings`, () => {
      for (const section of [...theme.home, ...theme.product]) {
        const def = SECTION_MAP.get(section.type);
        expect(def, `unknown section type ${section.type}`).toBeDefined();
        const knownKeys = new Set(def!.fields.map((f) => f.key));
        for (const key of Object.keys(section.settings)) {
          expect(knownKeys.has(key), `${theme.name}: unknown setting "${key}" on ${section.type}`).toBe(true);
        }
      }
    });
  }
});

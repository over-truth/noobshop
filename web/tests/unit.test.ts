import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/crypto";
import { can } from "@/lib/auth";
import { migrationDatabaseUrl, runtimeDatabaseUrl } from "@/lib/db/client";

describe("password hashing", () => {
  it("verifies the correct password", () => {
    const stored = hashPassword("correct horse battery staple");
    expect(verifyPassword("correct horse battery staple", stored)).toBe(true);
  });
  it("rejects the wrong password", () => {
    const stored = hashPassword("correct horse battery staple");
    expect(verifyPassword("wrong", stored)).toBe(false);
  });
  it("uses a unique salt per hash", () => {
    expect(hashPassword("same")).not.toBe(hashPassword("same"));
  });
});

describe("role permissions", () => {
  it("owner can do everything", () => {
    expect(can("owner", "settings")).toBe(true);
    expect(can("owner", "orders:refund")).toBe(true);
  });
  it("staff can manage catalog and orders but not staff settings", () => {
    expect(can("staff", "products")).toBe(true);
    expect(can("staff", "orders")).toBe(true);
    expect(can("staff", "settings")).toBe(false);
  });
  it("support is limited to order handling", () => {
    expect(can("support", "orders")).toBe(true);
    expect(can("support", "orders:refund")).toBe(true);
    expect(can("support", "products")).toBe(false);
  });
});

describe("database URL selection", () => {
  function withEnv(vars: Record<string, string | undefined>, fn: () => void) {
    const saved = { DATABASE_URL: process.env.DATABASE_URL, APP_DATABASE_URL: process.env.APP_DATABASE_URL };
    for (const [k, v] of Object.entries(vars)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    try {
      fn();
    } finally {
      for (const [k, v] of Object.entries(saved)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  }

  it("runtime prefers the app role, migrations prefer the owner", () => {
    withEnv({ DATABASE_URL: "postgres://owner", APP_DATABASE_URL: "postgres://app" }, () => {
      expect(runtimeDatabaseUrl()).toBe("postgres://app");
      expect(migrationDatabaseUrl()).toBe("postgres://owner");
    });
  });

  it("falls back to DATABASE_URL when no app role is configured", () => {
    withEnv({ DATABASE_URL: "postgres://owner", APP_DATABASE_URL: undefined }, () => {
      expect(runtimeDatabaseUrl()).toBe("postgres://owner");
      expect(migrationDatabaseUrl()).toBe("postgres://owner");
    });
  });
});

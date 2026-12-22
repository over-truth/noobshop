import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/crypto";
import { can } from "@/lib/auth";
import { migrationDatabaseUrl, runtimeDatabaseUrl } from "@/lib/db/client";
import { computeTax, pickTaxRateBps } from "@/lib/tax";
import { monthlyOrderLimit, planAcceptsOrders } from "@/lib/plans";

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

describe("tax calculation", () => {
  it("adds exclusive tax on top of the discounted subtotal", () => {
    expect(computeTax({ subtotalCents: 3800, discountCents: 0, rateBps: 1000, taxIncluded: false })).toEqual({
      taxCents: 380,
      totalCents: 4180,
    });
    expect(computeTax({ subtotalCents: 10000, discountCents: 1000, rateBps: 1000, taxIncluded: false }).taxCents).toBe(900);
  });

  it("splits included tax out of the gross without changing the total", () => {
    // 11000 gross at 10% included => 1000 tax, 11000 total.
    expect(computeTax({ subtotalCents: 11000, discountCents: 0, rateBps: 1000, taxIncluded: true })).toEqual({
      taxCents: 1000,
      totalCents: 11000,
    });
  });

  it("prefers the per-country rate and falls back to the default", () => {
    const settings = { taxIncluded: false, defaultRateBps: 500, rates: { DE: 1900 } };
    expect(pickTaxRateBps(settings, "DE")).toBe(1900);
    expect(pickTaxRateBps(settings, "FR")).toBe(500);
    expect(pickTaxRateBps(null, "DE")).toBe(0);
  });
});

describe("plan limits", () => {
  const now = new Date("2026-12-22T00:00:00Z");

  it("blocks orders after the trial expires", () => {
    const error = planAcceptsOrders({
      plan: "starter",
      subscriptionStatus: "trialing",
      trialEndsAt: new Date("2026-12-21T00:00:00Z"),
      monthlyOrders: 0,
      now,
    });
    expect(error).toMatch(/not accepting new orders/);
  });

  it("blocks orders at the monthly plan limit but allows one below", () => {
    const limit = monthlyOrderLimit("starter");
    expect(
      planAcceptsOrders({ plan: "starter", subscriptionStatus: "active", trialEndsAt: null, monthlyOrders: limit, now }),
    ).toMatch(/order limit/);
    expect(
      planAcceptsOrders({ plan: "starter", subscriptionStatus: "active", trialEndsAt: null, monthlyOrders: limit - 1, now }),
    ).toBeNull();
  });

  it("allows orders during the trial", () => {
    expect(
      planAcceptsOrders({
        plan: "starter",
        subscriptionStatus: "trialing",
        trialEndsAt: new Date("2027-01-01T00:00:00Z"),
        monthlyOrders: 3,
        now,
      }),
    ).toBeNull();
  });
});

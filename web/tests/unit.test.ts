import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/crypto";
import { can } from "@/lib/auth";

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

import { describe, test, expect } from "bun:test";
import { adminToken, adminPasswordMatches } from "../../src/lib/auth";

describe("adminToken", () => {
  test("stabil untuk secret yang sama", () => {
    const t1 = adminToken("rahasia-123");
    const t2 = adminToken("rahasia-123");
    expect(t1).toBe(t2);
    expect(t1.length).toBeGreaterThan(0);
  });

  test("berbeda untuk secret yang berbeda", () => {
    const t1 = adminToken("rahasia-123");
    const t2 = adminToken("rahasia-456");
    expect(t1).not.toBe(t2);
  });
});

describe("adminPasswordMatches", () => {
  test("mengembalikan true jika password sama", () => {
    expect(adminPasswordMatches("admin123", "admin123")).toBe(true);
  });

  test("mengembalikan false jika password salah dengan panjang sama", () => {
    expect(adminPasswordMatches("admin123", "admin456")).toBe(false);
  });

  test("mengembalikan false jika panjang password berbeda (length mismatch)", () => {
    expect(adminPasswordMatches("short", "much-longer-password")).toBe(false);
    expect(adminPasswordMatches("much-longer-password", "short")).toBe(false);
  });
});

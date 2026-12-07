import { describe, test, expect } from "bun:test";
import { Hono } from "hono";
import {
  MEMBER_COOKIE,
  memberToken,
  memberIdFromCookie,
} from "../../src/lib/member-session";
import type { Env } from "../../src/env";

const dummyEnv = {
  adminSessionSecret: "test-secret-member",
} as Env;

describe("memberToken", () => {
  test("konsisten untuk secret dan id yang sama", () => {
    const t1 = memberToken("secret-a", 42);
    const t2 = memberToken("secret-a", 42);
    expect(t1).toBe(t2);
  });

  test("berbeda untuk id atau secret yang berbeda", () => {
    expect(memberToken("secret-a", 1)).not.toBe(memberToken("secret-a", 2));
    expect(memberToken("secret-a", 1)).not.toBe(memberToken("secret-b", 1));
  });
});

describe("memberIdFromCookie", () => {
  const app = new Hono();
  app.get("/check", (c) => {
    const id = memberIdFromCookie(c, dummyEnv);
    return c.json({ id });
  });

  test("mengembalikan id yang benar untuk cookie valid", async () => {
    const token = memberToken(dummyEnv.adminSessionSecret, 7);
    const res = await app.request("/check", {
      headers: { Cookie: `${MEMBER_COOKIE}=${token}` },
    });
    expect(await res.json()).toEqual({ id: 7 });
  });

  test("mengembalikan null jika cookie tidak ada", async () => {
    const res = await app.request("/check");
    expect(await res.json()).toEqual({ id: null });
  });

  test("mengembalikan null jika cookie salah", async () => {
    const res = await app.request("/check", {
      headers: { Cookie: `${MEMBER_COOKIE}=token-asal-ngawur` },
    });
    expect(await res.json()).toEqual({ id: null });
  });
});

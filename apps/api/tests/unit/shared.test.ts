import { describe, test, expect } from "bun:test";
import { createOrderSchema } from "../../../../packages/shared/src/index";

const validPayload = {
  customerName: "Budi Santoso",
  customerEmail: "budi@example.com",
  customerPhone: "08123456789",
  shippingAddress: "Jl. Surya Sumantri No. 65, Bandung",
  items: [{ productId: 1, qty: 2 }],
};

describe("createOrderSchema", () => {
  test("menerima input order yang valid", () => {
    const parsed = createOrderSchema.parse(validPayload);
    expect(parsed).toEqual(validPayload);
  });

  test("menolak email invalid", () => {
    const res = createOrderSchema.safeParse({
      ...validPayload,
      customerEmail: "bukan-email",
    });
    expect(res.success).toBe(false);
  });

  test("menolak qty > 99", () => {
    const res = createOrderSchema.safeParse({
      ...validPayload,
      items: [{ productId: 1, qty: 100 }],
    });
    expect(res.success).toBe(false);
  });

  test("menolak address < 10 karakter", () => {
    const res = createOrderSchema.safeParse({
      ...validPayload,
      shippingAddress: "Jl. A",
    });
    expect(res.success).toBe(false);
  });

  test("men-strip field harga dari client", () => {
    const parsed = createOrderSchema.parse({
      ...validPayload,
      price: 1,
      subtotal: 1,
      shippingFee: 0,
      total: 1,
      items: [{ productId: 1, qty: 2, unitPrice: 1, price: 1 }],
    });

    expect(parsed).toEqual(validPayload);
    expect("price" in parsed).toBe(false);
    expect("total" in parsed).toBe(false);
    expect("unitPrice" in parsed.items[0]!).toBe(false);
  });
});

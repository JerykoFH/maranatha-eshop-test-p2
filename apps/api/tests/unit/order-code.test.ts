import { test, describe, expect } from "bun:test";
import { generateOrderCode } from "../../src/lib/order-code";

describe("generateOrderCode", () => {
    test("tes code dengan format ORD- + 8 karakter tanpa I/O/1/0", () => {
        for (let i = 0; i < 100; i++) {
            const code = generateOrderCode();
            expect(code.startsWith("ORD-")).toBe(true);
            const bagi = code.slice(4);
            expect(bagi.length).toBe(8);
            expect(bagi).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
        }


    })
})
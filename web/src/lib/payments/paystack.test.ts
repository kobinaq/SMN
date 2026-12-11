import { describe, expect, it } from "vitest";
import { createHmac } from "crypto";
import { verifyPaystackWebhookSignature } from "@/lib/payments/paystack";

describe("verifyPaystackWebhookSignature", () => {
  it("accepts an HMAC SHA512 made with PAYSTACK_SECRET_KEY and rejects anything else", () => {
    const previous = process.env.PAYSTACK_SECRET_KEY;
    process.env.PAYSTACK_SECRET_KEY = "sk_test_fake";
    const body = '{"event":"charge.success"}';
    const good = createHmac("sha512", "sk_test_fake").update(body).digest("hex");
    const otherKey = createHmac("sha512", "sk_test_other").update(body).digest("hex");
    expect(verifyPaystackWebhookSignature(body, good)).toBe(true);
    expect(verifyPaystackWebhookSignature(body, otherKey)).toBe(false);
    expect(verifyPaystackWebhookSignature(`${body} `, good)).toBe(false);
    expect(verifyPaystackWebhookSignature(body, "nope")).toBe(false);
    expect(verifyPaystackWebhookSignature(body, null)).toBe(false);
    if (previous === undefined) delete process.env.PAYSTACK_SECRET_KEY;
    else process.env.PAYSTACK_SECRET_KEY = previous;
  });

  it("rejects every signature when PAYSTACK_SECRET_KEY is unset", () => {
    const previous = process.env.PAYSTACK_SECRET_KEY;
    delete process.env.PAYSTACK_SECRET_KEY;
    const body = "{}";
    expect(verifyPaystackWebhookSignature(body, createHmac("sha512", "").update(body).digest("hex"))).toBe(false);
    if (previous !== undefined) process.env.PAYSTACK_SECRET_KEY = previous;
  });
});

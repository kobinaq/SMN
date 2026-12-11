import { createHmac } from "crypto";
import { describe, expect, it, vi } from "vitest";
import { verifyPaystackWebhookSignature } from "@/lib/payments/paystack";
import { handlePaystackWebhook } from "@/lib/payments/webhook";

const SECRET = "sk_test_fake";
const sign = (body: string, key = SECRET) => createHmac("sha512", key).update(body).digest("hex");
const verify = (body: string, signature: string | null) => {
  process.env.PAYSTACK_SECRET_KEY = SECRET;
  return verifyPaystackWebhookSignature(body, signature);
};

const chargeSuccess = JSON.stringify({ event: "charge.success", data: { reference: "coh_ref", amount: 150000, currency: "GHS" } });

describe("handlePaystackWebhook", () => {
  it("rejects a bad signature with 401 and never fulfills", async () => {
    const fulfill = vi.fn();
    const result = await handlePaystackWebhook(chargeSuccess, sign(chargeSuccess, "sk_test_wrong"), { verifySignature: verify, fulfill });
    expect(result.status).toBe(401);
    expect(fulfill).not.toHaveBeenCalled();
  });

  it("rejects a missing signature", async () => {
    const fulfill = vi.fn();
    expect((await handlePaystackWebhook(chargeSuccess, null, { verifySignature: verify, fulfill })).status).toBe(401);
    expect(fulfill).not.toHaveBeenCalled();
  });

  it("fulfills charge.success with the amount Paystack reports", async () => {
    const fulfill = vi.fn().mockResolvedValue({ ok: true });
    const result = await handlePaystackWebhook(chargeSuccess, sign(chargeSuccess), { verifySignature: verify, fulfill });
    expect(result.status).toBe(200);
    expect(fulfill).toHaveBeenCalledWith("coh_ref", { amount: 150000, currency: "GHS" });
  });

  it("answers 503 while another runner is mid-delivery, so Paystack retries", async () => {
    const fulfill = vi.fn().mockResolvedValue({ ok: false, reason: "delivery_in_progress" });
    const result = await handlePaystackWebhook(chargeSuccess, sign(chargeSuccess), { verifySignature: verify, fulfill });
    expect(result.status).toBe(503);
  });

  it("acknowledges other events without fulfilling", async () => {
    const body = JSON.stringify({ event: "transfer.success", data: { reference: "x" } });
    const fulfill = vi.fn();
    expect((await handlePaystackWebhook(body, sign(body), { verifySignature: verify, fulfill })).status).toBe(200);
    expect(fulfill).not.toHaveBeenCalled();
  });
});

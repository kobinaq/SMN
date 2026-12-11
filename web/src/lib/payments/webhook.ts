import type { PaidAmount } from "@/lib/payments/fulfill";

export type WebhookDeps = {
  verifySignature: (rawBody: string, signature: string | null) => boolean;
  fulfill: (reference: string, paid: PaidAmount) => Promise<unknown>;
};

/**
 * Paystack webhook: reject a bad x-paystack-signature, deliver charge.success
 * once (fulfill is idempotent on reference), acknowledge every other event.
 */
export async function handlePaystackWebhook(
  rawBody: string,
  signature: string | null,
  deps: WebhookDeps,
): Promise<{ status: number; body: Record<string, unknown> }> {
  if (!deps.verifySignature(rawBody, signature)) {
    return { status: 401, body: { error: "Invalid signature." } };
  }
  let event: { event?: string; data?: { reference?: string; amount?: number; currency?: string } };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return { status: 400, body: { error: "Invalid JSON." } };
  }
  if (event.event === "charge.success" && event.data?.reference) {
    await deps.fulfill(event.data.reference, {
      amount: Number(event.data.amount),
      currency: event.data.currency,
    });
  }
  return { status: 200, body: { ok: true } };
}

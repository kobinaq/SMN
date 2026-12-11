import { getPayloadClient } from "@/lib/payload";
import { fulfillSuccessfulPayment } from "@/lib/payments/fulfill";
import { verifyPaystackWebhookSignature } from "@/lib/payments/paystack";
import { handlePaystackWebhook } from "@/lib/payments/webhook";

/** Set this URL in the Paystack dashboard: <site>/api/payments/webhook */
export async function POST(request: Request) {
  const rawBody = await request.text();
  try {
    const result = await handlePaystackWebhook(rawBody, request.headers.get("x-paystack-signature"), {
      verifySignature: verifyPaystackWebhookSignature,
      fulfill: async (reference, paid) => fulfillSuccessfulPayment(await getPayloadClient(), reference, { paid }),
    });
    return Response.json(result.body, { status: result.status });
  } catch (error) {
    // 500 makes Paystack retry; fulfillment released its claim, so a retry is safe.
    console.error("[payments-webhook]", error instanceof Error ? error.message : "failed");
    return Response.json({ error: "Webhook processing failed." }, { status: 500 });
  }
}

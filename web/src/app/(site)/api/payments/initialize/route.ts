import { memberAuthHeaders } from "@/lib/auth/member";
import { isEventsPublished } from "@/lib/features";
import { getPayloadClient } from "@/lib/payload";
import { payloadCheckoutLockStore } from "@/lib/payments/checkout-lock";
import { countConfirmedRegistrations } from "@/lib/payments/fulfill";
import { parseCheckoutRequest, startCheckout, type CheckoutDB } from "@/lib/payments/initialize";
import {
  newPaystackReference,
  newTicketCode,
  paymentsAvailable,
  paystackInitialize,
} from "@/lib/payments/paystack";
import { getServerURL } from "@/lib/server-url";

/**
 * Body: { itemType: "course" | "cohort" | "one-on-one" | "event", itemId? }.
 * The amount is looked up from Payload; the client never sends one.
 */
export async function POST(request: Request) {
  try {
    if (!paymentsAvailable()) {
      return Response.json({ error: "Payments are not configured yet." }, { status: 503 });
    }

    const payload = await getPayloadClient();
    const { user } = await payload.auth({ headers: await memberAuthHeaders() });
    if (!user || user.collection !== "members") {
      return Response.json({ error: "Member sign-in required.", signInRequired: true }, { status: 401 });
    }

    const item = parseCheckoutRequest(await request.json().catch(() => null));
    if (!item) return Response.json({ error: "Invalid checkout request." }, { status: 400 });

    const result = await startCheckout(item, {
      db: payload as unknown as CheckoutDB,
      member: { id: user.id, email: String((user as { email?: string }).email || "") },
      eventsOn: isEventsPublished(),
      lock: payloadCheckoutLockStore(payload),
      site: getServerURL(),
      newReference: newPaystackReference,
      newTicketCode,
      countConfirmedRegistrations: (eventId) => countConfirmedRegistrations(payload, eventId),
      paystackInitialize,
    });
    return Response.json(result.body, { status: result.status });
  } catch (error) {
    console.error("[payments-initialize]", error instanceof Error ? error.message : "failed");
    return Response.json({ error: "Unable to start checkout." }, { status: 500 });
  }
}

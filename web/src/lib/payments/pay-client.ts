/**
 * Browser side of checkout, kept free of React so it can be unit tested.
 * The request names the item only; the server looks up the price.
 */
import type { PayItemType } from "@/lib/payments/priced-item";
import { positivePesewas } from "@/lib/payments/priced-item";

export type PayTarget = { itemType: PayItemType; itemId?: string | number; amount: number; currency: string };

/** PayButton renders only for a whole-pesewa price above zero. */
export function shouldShowPayButton(amount: unknown): boolean {
  return positivePesewas(amount) !== null;
}

export function checkoutRequestBody(target: Pick<PayTarget, "itemType" | "itemId">) {
  return target.itemId === undefined
    ? { itemType: target.itemType }
    : { itemType: target.itemType, itemId: target.itemId };
}

export type PayOutcome =
  | { action: "redirect"; url: string }
  | { action: "sign-in"; url: string }
  | { action: "error"; message: string };

export async function startPayment(
  target: Pick<PayTarget, "itemType" | "itemId">,
  currentPath: string,
  fetchImpl: typeof fetch = fetch,
): Promise<PayOutcome> {
  let response: Response;
  try {
    response = await fetchImpl("/api/payments/initialize", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(checkoutRequestBody(target)),
    });
  } catch {
    return { action: "error", message: "Network error. Check your connection and try again." };
  }
  const result = (await response.json().catch(() => ({}))) as {
    authorizationUrl?: string;
    error?: string;
    signInRequired?: boolean;
  };
  if (response.status === 401) {
    return { action: "sign-in", url: `/login?callbackUrl=${encodeURIComponent(currentPath)}` };
  }
  if (!response.ok || !result.authorizationUrl) {
    return { action: "error", message: result.error || "Unable to start checkout." };
  }
  return { action: "redirect", url: result.authorizationUrl };
}

type PublicCohortLike = { id: string | number; price: number | null; currency: string; seatsLeft: number };
type PublicOneOnOneLike = { price: number | null; currency: string };

export type ProgramPayInput =
  | { kind: "cohort"; nextCohort: PublicCohortLike | null | undefined }
  | { kind: "one-on-one"; oneOnOne: PublicOneOnOneLike | null | undefined }
  | { kind: "workshops" };

/**
 * The pay target a public program page shows, or null to keep its current
 * CTA (Apply, Register interest, Enquire, Contact sales). Pass the server-side
 * `paymentsAvailable()`: without it there is no target. The catalogue only
 * lists published courses and open cohorts, so a cohort here is already live.
 */
export function programPayTarget(input: ProgramPayInput, paymentsAvailable: boolean): PayTarget | null {
  // Paystack is not configured: show no pay button rather than one that returns a 503.
  if (!paymentsAvailable) return null;
  switch (input.kind) {
    case "cohort": {
      const cohort = input.nextCohort;
      const amount = positivePesewas(cohort?.price);
      if (!cohort || !amount || cohort.seatsLeft <= 0) return null;
      return { itemType: "cohort", itemId: cohort.id, amount, currency: cohort.currency };
    }
    case "one-on-one": {
      const amount = positivePesewas(input.oneOnOne?.price);
      return amount ? { itemType: "one-on-one", amount, currency: input.oneOnOne?.currency || "GHS" } : null;
    }
    case "workshops":
    default:
      // Specialized Marketing Workshops are always "Contact sales".
      return null;
  }
}

/**
 * Which items can be bought online, and for how much. Pure: no Payload import,
 * so the server (checkout) and the pages (PayButton) share one rule.
 *
 * Money is whole pesewas. An item is payable only when it is live (published
 * or open) and its price is a whole number above zero. Workshops are never
 * payable: they always route to "Contact sales".
 */
import { DEFAULT_CURRENCY, effectivePrice, seatsLeft } from "@/lib/programs/next-open-cohort";

export const PAY_ITEM_TYPES = ["course", "cohort", "one-on-one", "event"] as const;
export type PayItemType = (typeof PAY_ITEM_TYPES)[number];

export type Offer = { amount: number; currency: string };

/** A whole number of pesewas above zero, else null. */
export function positivePesewas(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value > 0 ? value : null;
}

function currencyOf(value: unknown): string {
  return typeof value === "string" && value.trim() ? value.trim().toUpperCase() : DEFAULT_CURRENCY;
}

export type CohortForOffer = {
  status?: string | null;
  price?: number | null;
  currency?: string | null;
  seats?: number | null;
};

export type CatalogCourseForOffer = {
  status?: string | null;
  amount?: number | null;
  currency?: string | null;
};

/** An open cohort of a published course, with a price (cohort override or course default) and a free seat. */
export function cohortOffer(
  cohort: CohortForOffer,
  course: CatalogCourseForOffer | null | undefined,
  activeEnrollments = 0,
): Offer | null {
  if (cohort.status !== "open" || !course || course.status !== "published") return null;
  if (seatsLeft({ seats: cohort.seats ?? 0 }, activeEnrollments) <= 0) return null;
  const { price, currency } = effectivePrice(
    { price: cohort.price ?? null, currency: cohort.currency ?? null },
    { amount: course.amount ?? null, currency: course.currency ?? null },
  );
  const amount = positivePesewas(price);
  return amount ? { amount, currency: currencyOf(currency) } : null;
}

/** The One-on-One global has no draft state: a price above zero makes it payable. */
export function oneOnOneOffer(global: { price?: number | null; currency?: string | null } | null | undefined): Offer | null {
  const amount = positivePesewas(global?.price);
  return amount ? { amount, currency: currencyOf(global?.currency) } : null;
}

/** A published paid event. Never payable while the Events flag is off. */
export function eventOffer(
  event: { status?: string | null; pricing?: string | null; amount?: number | null; currency?: string | null },
  eventsOn: boolean,
): Offer | null {
  if (!eventsOn || event.status !== "published" || event.pricing !== "paid") return null;
  const amount = positivePesewas(event.amount);
  return amount ? { amount, currency: currencyOf(event.currency) } : null;
}

/** A published LMS course sold for purchase (not application-only) with a confirmed price. */
export function lmsCourseOffer(course: {
  status?: string | null;
  commerce?: string | null;
  amount?: number | null;
  currency?: string | null;
  priceConfirmed?: boolean | null;
}): Offer | null {
  if (course.status !== "published" || course.commerce !== "purchase" || course.priceConfirmed === false) return null;
  const amount = positivePesewas(course.amount);
  return amount ? { amount, currency: currencyOf(course.currency) } : null;
}

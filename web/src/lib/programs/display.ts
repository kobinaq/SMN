/**
 * Display rules for the public program pages. Pure functions, no Payload import.
 * Money is whole pesewas (GH₵1 = 100): null means "not priced yet", 0 means free.
 */
import type { PublicCohort } from "./next-open-cohort";

export const PRICE_PENDING_LABEL = "Price to be announced";
export const NEXT_COHORT_PENDING_LABEL = "Next cohort to be announced";
export const FREE_LABEL = "Free";

/** `GH₵1,250` for whole cedis, `GH₵1,250.50` otherwise. null → null (nothing to show). 0 → "Free". */
export function formatPesewas(price: number | null | undefined, currency?: string | null): string | null {
  if (price == null || !Number.isFinite(price) || price < 0) return null;
  if (price === 0) return FREE_LABEL;
  const whole = price % 100 === 0;
  const amount = (price / 100).toLocaleString("en-GH", {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  });
  const code = (currency || "GHS").toUpperCase();
  return code === "GHS" ? `GH₵${amount}` : `${code} ${amount}`;
}

/** The price line for a page: the formatted amount, or the pending label when unpriced. */
export function priceLabel(price: number | null | undefined, currency?: string | null): string {
  return formatPesewas(price, currency) ?? PRICE_PENDING_LABEL;
}

/** `12 January 2027`, always in UTC so server and browser agree. */
export function formatCohortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-GH", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}

/** One line about the next cohort, or the "to be announced" line when there is none. */
export function nextCohortLine(next: Pick<PublicCohort, "name" | "startsAt"> | null | undefined): string {
  if (!next) return NEXT_COHORT_PENDING_LABEL;
  const date = formatCohortDate(next.startsAt);
  return date ? `${next.name}, starts ${date}` : next.name;
}

export function seatsLeftLine(next: Pick<PublicCohort, "seatsLeft"> | null | undefined): string | null {
  if (!next) return null;
  return next.seatsLeft === 1 ? "1 seat left" : `${next.seatsLeft} seats left`;
}

/** The price a course shows: the next cohort's price when there is one, else the course default. */
export function coursePrice(row: {
  course: { defaultPrice: number | null; currency: string };
  nextCohort: Pick<PublicCohort, "price" | "currency"> | null;
}): { price: number | null; currency: string } {
  return row.nextCohort
    ? { price: row.nextCohort.price, currency: row.nextCohort.currency }
    : { price: row.course.defaultPrice, currency: row.course.currency };
}

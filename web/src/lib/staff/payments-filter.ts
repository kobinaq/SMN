/**
 * Query-string filters for the staff Payments list. Pure: parses search params
 * into a typed filter and builds the Payload `where` from it.
 */
export const PAYMENT_STATUSES = ["initialized", "success", "failed", "needs_refund", "refunded"] as const;
export const PAYMENT_KINDS = ["event", "course", "cohort", "one-on-one"] as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
export type PaymentKind = (typeof PAYMENT_KINDS)[number];

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  initialized: "Initialized",
  success: "Success",
  failed: "Failed",
  needs_refund: "Needs refund",
  refunded: "Refunded",
};

export const PAYMENT_KIND_LABELS: Record<PaymentKind, string> = {
  event: "Event",
  course: "Course",
  cohort: "Cohort",
  "one-on-one": "One-on-One",
};

export const STAFF_PAGE_SIZE = 25;

export type SearchParams = Record<string, string | string[] | undefined>;

export type PaymentFilter = { status?: PaymentStatus; kind?: PaymentKind; q?: string; page: number };

export function firstParam(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

export function parsePage(value: string | string[] | undefined): number {
  const page = Number.parseInt(firstParam(value), 10);
  return Number.isInteger(page) && page > 0 ? Math.min(page, 10_000) : 1;
}

export function oneOf<T extends string>(options: readonly T[], value: string): T | undefined {
  return (options as readonly string[]).includes(value) ? (value as T) : undefined;
}

export function parsePaymentFilter(params: SearchParams): PaymentFilter {
  const q = firstParam(params.q).slice(0, 100);
  return {
    status: oneOf(PAYMENT_STATUSES, firstParam(params.status)),
    kind: oneOf(PAYMENT_KINDS, firstParam(params.kind)),
    q: q || undefined,
    page: parsePage(params.page),
  };
}

type Where = Record<string, unknown>;

/** The free-text match covers the reference, the member and the item name. */
export function buildPaymentsWhere(filter: Pick<PaymentFilter, "status" | "kind" | "q">): Where {
  const and: Where[] = [];
  if (filter.status) and.push({ status: { equals: filter.status } });
  if (filter.kind) and.push({ kind: { equals: filter.kind } });
  if (filter.q) {
    const like = { like: filter.q };
    and.push({
      or: [
        { paystackReference: like },
        { "member.name": like },
        { "member.email": like },
        { "event.title": like },
        { "course.title": like },
        { "cohort.name": like },
      ],
    });
  }
  return and.length ? { and } : {};
}

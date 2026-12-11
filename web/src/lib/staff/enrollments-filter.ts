/** Query-string filters for the staff Enrollments list. Pure, like payments-filter. */
import { firstParam, oneOf, parsePage, type SearchParams } from "@/lib/staff/payments-filter";

export const ENROLLMENT_STATUSES = ["active", "completed", "paused", "cancelled"] as const;
export const ENROLLMENT_OFFERINGS = ["cohort", "one-on-one"] as const;

export type EnrollmentStatus = (typeof ENROLLMENT_STATUSES)[number];
export type EnrollmentOffering = (typeof ENROLLMENT_OFFERINGS)[number];

export const ENROLLMENT_OFFERING_LABELS: Record<EnrollmentOffering, string> = {
  cohort: "Cohort",
  "one-on-one": "One-on-One",
};

export type EnrollmentFilter = { status?: EnrollmentStatus; offering?: EnrollmentOffering; q?: string; page: number };

export function parseEnrollmentFilter(params: SearchParams): EnrollmentFilter {
  const q = firstParam(params.q).slice(0, 100);
  return {
    status: oneOf(ENROLLMENT_STATUSES, firstParam(params.status)),
    offering: oneOf(ENROLLMENT_OFFERINGS, firstParam(params.offering)),
    q: q || undefined,
    page: parsePage(params.page),
  };
}

/** The free-text match covers the member and the item (program or cohort name). */
export function buildEnrollmentsWhere(filter: Pick<EnrollmentFilter, "status" | "offering" | "q">) {
  const and: Record<string, unknown>[] = [];
  if (filter.status) and.push({ status: { equals: filter.status } });
  if (filter.offering) and.push({ offering: { equals: filter.offering } });
  if (filter.q) {
    const like = { like: filter.q };
    and.push({ or: [{ programName: like }, { "cohort.name": like }, { "member.name": like }, { "member.email": like }] });
  }
  return and.length ? { and } : {};
}

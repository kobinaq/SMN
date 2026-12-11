import { describe, expect, it } from "vitest";
import { buildEnrollmentsWhere, parseEnrollmentFilter } from "@/lib/staff/enrollments-filter";
import { buildPaymentsWhere, parsePaymentFilter } from "@/lib/staff/payments-filter";

describe("parsePaymentFilter", () => {
  it("keeps known status and kind values and drops unknown ones", () => {
    expect(parsePaymentFilter({ status: "needs_refund", kind: "cohort" })).toMatchObject({ status: "needs_refund", kind: "cohort" });
    const bad = parsePaymentFilter({ status: "nope", kind: ["x"] });
    expect(bad.status).toBeUndefined();
    expect(bad.kind).toBeUndefined();
  });

  it("defaults the page to 1 and rejects junk", () => {
    expect(parsePaymentFilter({}).page).toBe(1);
    expect(parsePaymentFilter({ page: "-3" }).page).toBe(1);
    expect(parsePaymentFilter({ page: "abc" }).page).toBe(1);
    expect(parsePaymentFilter({ page: "4" }).page).toBe(4);
  });

  it("trims the free-text query and treats blank as absent", () => {
    expect(parsePaymentFilter({ q: "  ama  " }).q).toBe("ama");
    expect(parsePaymentFilter({ q: "   " }).q).toBeUndefined();
  });
});

describe("buildPaymentsWhere", () => {
  it("is empty with no filters", () => {
    expect(buildPaymentsWhere({})).toEqual({});
  });

  it("ANDs status and kind", () => {
    expect(buildPaymentsWhere({ status: "failed", kind: "event" })).toEqual({
      and: [{ status: { equals: "failed" } }, { kind: { equals: "event" } }],
    });
  });

  it("matches the query against reference, member and item names", () => {
    const where = buildPaymentsWhere({ q: "ama" }) as { and: Array<{ or: Array<Record<string, unknown>> }> };
    const fields = where.and[0].or.map((clause) => Object.keys(clause)[0]);
    expect(fields).toEqual(["paystackReference", "member.name", "member.email", "event.title", "course.title", "cohort.name"]);
  });
});

describe("enrollment filter", () => {
  it("parses and builds a where", () => {
    const filter = parseEnrollmentFilter({ status: "active", offering: "one-on-one", q: "ama" });
    expect(filter).toMatchObject({ status: "active", offering: "one-on-one", q: "ama" });
    const where = buildEnrollmentsWhere(filter) as { and: unknown[] };
    expect(where.and).toHaveLength(3);
    expect(buildEnrollmentsWhere({})).toEqual({});
  });

  it("ignores unknown values", () => {
    expect(parseEnrollmentFilter({ status: "x", offering: "y" })).toMatchObject({ status: undefined, offering: undefined });
  });
});

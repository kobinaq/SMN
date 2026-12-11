import { describe, expect, it } from "vitest";
import {
  coursePrice,
  formatCohortDate,
  formatPesewas,
  NEXT_COHORT_PENDING_LABEL,
  nextCohortLine,
  PRICE_PENDING_LABEL,
  priceLabel,
  seatsLeftLine,
} from "@/lib/programs/display";

describe("formatPesewas", () => {
  it("formats whole cedis without decimals", () => {
    expect(formatPesewas(250000)).toBe("GH₵2,500");
    expect(formatPesewas(100)).toBe("GH₵1");
  });

  it("keeps pesewas when the price is not a whole cedi", () => {
    expect(formatPesewas(12550)).toBe("GH₵125.50");
    expect(formatPesewas(5)).toBe("GH₵0.05");
  });

  it("treats null as not priced and 0 as free", () => {
    expect(formatPesewas(null)).toBeNull();
    expect(formatPesewas(undefined)).toBeNull();
    expect(formatPesewas(0)).toBe("Free");
    expect(priceLabel(null)).toBe(PRICE_PENDING_LABEL);
    expect(priceLabel(0)).toBe("Free");
  });

  it("rejects negative and non-finite amounts", () => {
    expect(formatPesewas(-100)).toBeNull();
    expect(formatPesewas(Number.NaN)).toBeNull();
  });

  it("prefixes other currencies with their code", () => {
    expect(formatPesewas(250000, "usd")).toBe("USD 2,500");
  });
});

describe("next cohort lines", () => {
  it("says the next cohort is to be announced when there is none", () => {
    expect(nextCohortLine(null)).toBe(NEXT_COHORT_PENDING_LABEL);
    expect(NEXT_COHORT_PENDING_LABEL).toBe("Next cohort to be announced");
    expect(seatsLeftLine(null)).toBeNull();
  });

  it("names the cohort and its start date in UTC", () => {
    expect(formatCohortDate("2027-01-12T00:30:00.000Z")).toBe("12 January 2027");
    expect(nextCohortLine({ name: "January 2027", startsAt: "2027-01-12T00:30:00.000Z" })).toBe(
      "January 2027, starts 12 January 2027",
    );
  });

  it("pluralises seats left", () => {
    expect(seatsLeftLine({ seatsLeft: 1 })).toBe("1 seat left");
    expect(seatsLeftLine({ seatsLeft: 12 })).toBe("12 seats left");
  });
});

describe("coursePrice", () => {
  const course = { defaultPrice: 100000, currency: "GHS" };
  it("uses the next cohort price when there is a next cohort, even when it is not priced", () => {
    expect(coursePrice({ course, nextCohort: { price: 90000, currency: "GHS" } }).price).toBe(90000);
    expect(coursePrice({ course, nextCohort: { price: null, currency: "GHS" } }).price).toBeNull();
  });
  it("falls back to the course default without a next cohort", () => {
    expect(coursePrice({ course, nextCohort: null })).toEqual({ price: 100000, currency: "GHS" });
  });
});

import { describe, expect, it } from "vitest";
import { priceCta } from "./price-cta";

describe("priceCta", () => {
  it("course with an open cohort applies, default link", () => {
    const cta = priceCta({ product: "course", price: 250000, hasOpenCohort: true });
    expect(cta).toMatchObject({ label: "Apply", href: "/apply", disabled: false, price: 250000, currency: "GHS" });
  });

  it("course apply link can be overridden, blank falls back", () => {
    expect(priceCta({ product: "course", price: 1, hasOpenCohort: true, applyLink: "/apply/smm" }).href).toBe("/apply/smm");
    expect(priceCta({ product: "course", price: 1, hasOpenCohort: true, applyLink: "  " }).href).toBe("/apply");
  });

  it("course without an open cohort registers interest", () => {
    const cta = priceCta({ product: "course", price: 250000, hasOpenCohort: false, applyLink: "/apply/x" });
    expect(cta.label).toBe("Register interest");
    expect(cta.href).toBe("/contact?type=programme-social-media-marketing");
  });

  it("unpriced course keeps a null price", () => {
    expect(priceCta({ product: "course", price: null }).price).toBeNull();
  });

  it("priced one-on-one is payable, keeping the Enquire link as fallback", () => {
    const cta = priceCta({ product: "one-on-one", price: 500000, hasOpenCohort: true });
    expect(cta).toMatchObject({ label: "Enquire", href: "/contact?type=one-on-one-training", disabled: false, note: null, price: 500000, payable: true });
  });

  it("unpriced or free one-on-one just enquires", () => {
    for (const price of [null, 0]) {
      const cta = priceCta({ product: "one-on-one", price });
      expect(cta).toMatchObject({ label: "Enquire", href: "/contact?type=one-on-one-training", disabled: false, price, payable: false });
    }
  });

  it("only a priced one-on-one is payable; no other CTA is a pay action", () => {
    for (const product of ["course", "one-on-one", "workshops"] as const) {
      for (const price of [null, 0, 250000]) {
        for (const hasOpenCohort of [true, false]) {
          const cta = priceCta({ product, price, hasOpenCohort });
          expect(cta.payable, `${product} ${price} ${hasOpenCohort}`).toBe(product === "one-on-one" && price === 250000);
          expect(cta.label).not.toMatch(/\b(pay|buy|checkout|purchase|enroll)/i);
          expect(cta.note ?? "").not.toMatch(/pay|checkout|purchase/i);
          expect(cta.disabled).toBe(false);
          expect(cta.href).not.toBeNull();
          expect(cta.href ?? "").not.toMatch(/pay|checkout|paystack/i);
        }
      }
    }
  });

  it("workshops always contact sales, never a price", () => {
    const cta = priceCta({ product: "workshops", price: 999, hasOpenCohort: true });
    expect(cta).toMatchObject({
      label: "Contact sales",
      href: "/contact?type=organisational-training",
      price: null,
      currency: null,
      disabled: false,
    });
  });
});

import { positivePesewas } from "@/lib/payments/priced-item";

/**
 * CTA rules for the price-panel block. Pure: callers pass catalog facts in.
 * Prices are always staff-set; the panel never invents one.
 * Only a priced One-on-One is payable online (`payable`); every other CTA is a link.
 */
export type PriceProduct = "course" | "one-on-one" | "workshops";

export type PriceCtaInput = {
  product: PriceProduct;
  /** Staff-set price in minor units (pesewas), already resolved by the catalogue. */
  price: number | null;
  currency?: string | null;
  /** True when the course has an open next cohort with seats. */
  hasOpenCohort?: boolean;
  /** Optional editor-set apply link. Defaults to /apply. */
  applyLink?: string | null;
};

export type PriceCta = {
  label: string;
  href: string | null;
  disabled: boolean;
  note: string | null;
  /** Price in minor units to display, or null when none should be shown. */
  price: number | null;
  currency: string | null;
  /** True when the panel should render the online Pay button instead of the link. */
  payable: boolean;
};

export const DEFAULT_APPLY_LINK = "/apply";
export const REGISTER_INTEREST_HREF = "/contact?type=programme-social-media-marketing";
export const ONE_ON_ONE_HREF = "/contact?type=one-on-one-training";
export const WORKSHOPS_HREF = "/contact?type=organisational-training";

export function priceCta(input: PriceCtaInput): PriceCta {
  const currency = input.currency || "GHS";
  switch (input.product) {
    case "workshops":
      // Never a price or checkout.
      return { label: "Contact sales", href: WORKSHOPS_HREF, disabled: false, note: null, price: null, currency: null, payable: false };
    case "one-on-one":
      // Priced: pay online. Unpriced or free: Enquire.
      return {
        label: "Enquire",
        href: ONE_ON_ONE_HREF,
        disabled: false,
        note: null,
        price: input.price,
        currency,
        payable: positivePesewas(input.price) !== null,
      };
    case "course":
    default:
      return input.hasOpenCohort
        ? {
            label: "Apply",
            href: input.applyLink?.trim() || DEFAULT_APPLY_LINK,
            disabled: false,
            note: null,
            price: input.price,
            currency,
            payable: false,
          }
        : {
            label: "Register interest",
            href: REGISTER_INTEREST_HREF,
            disabled: false,
            note: null,
            price: input.price,
            currency,
            payable: false,
          };
  }
}

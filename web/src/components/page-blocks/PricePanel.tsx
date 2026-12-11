import { Band } from "@/components/site/kit";
import { PayButton } from "@/components/payments/PayButton";
import { Button } from "@/components/ui/Button";
import { getProgramsCatalogue } from "@/lib/programs/catalogue";
import { programPayTarget } from "@/lib/payments/pay-client";
import { paymentsAvailable } from "@/lib/payments/paystack";
import { priceCta, type PriceProduct } from "@/lib/page-blocks/price-cta";
import { safeHref } from "./helpers";
import { priceLabel } from "@/lib/programs/display";

type Props = {
  heading?: string;
  product?: PriceProduct;
  course?: { id?: number | string } | number | string | null;
  applyLink?: string;
};

export async function PricePanelBlock({ heading, product = "course", course, applyLink }: Props) {
  const courseId = course && typeof course === "object" ? course.id : course;
  const catalogue = product === "workshops" ? null : await getProgramsCatalogue().catch(() => null);

  let price: number | null = null;
  let currency: string | null = null;
  let hasOpenCohort = false;
  if (product === "course" && catalogue && courseId != null) {
    const row = catalogue.courses.find((c) => c.course.id === String(courseId));
    price = row ? (row.nextCohort?.price ?? row.course.defaultPrice) : null;
    currency = row ? (row.nextCohort?.currency ?? row.course.currency) : null;
    hasOpenCohort = Boolean(row?.nextCohort);
  } else if (product === "one-on-one" && catalogue) {
    price = catalogue.oneOnOne.price;
    currency = catalogue.oneOnOne.currency;
  }

  const cta = priceCta({ product, price, currency, hasOpenCohort, applyLink: safeHref(applyLink) });
  // Workshops never show a price; every other product shows the amount, "Free" or "Price to be announced".
  const shown = product === "workshops" ? null : priceLabel(cta.price, cta.currency);
  const pay =
    cta.payable && catalogue // No online payment when Paystack is not configured: fall back to Enquire.
      ? programPayTarget({ kind: "one-on-one", oneOnOne: catalogue.oneOnOne }, paymentsAvailable())
      : null;

  return (
    <Band>
      <div className="max-w-md rounded-2xl border border-edge-subtle bg-raised p-6">
        {heading ? <h2 className="font-display text-2xl text-text-1">{heading}</h2> : null}
        {shown ? <p className="mt-3 text-3xl font-semibold text-text-1">{shown}</p> : null}
        <div className="mt-6">
          {pay ? (
            <div className="flex flex-wrap items-center gap-4">
              <PayButton {...pay} label="Pay and book" className="" />
              {cta.href ? (
                <a href={cta.href} className="text-sm font-medium text-text-2 underline underline-offset-4 hover:text-text-1">
                  {cta.label}
                </a>
              ) : null}
            </div>
          ) : cta.href && !cta.disabled ? (
            <Button href={cta.href}>{cta.label}</Button>
          ) : (
            <Button disabled aria-disabled="true">{cta.label}</Button>
          )}
        </div>
        {cta.note ? <p className="mt-3 text-sm text-text-3">{cta.note}</p> : null}
      </div>
    </Band>
  );
}

import Link from "next/link";
import { Band } from "@/components/site/kit";
import { getProgramsCatalogue } from "@/lib/programs/catalogue";
import { coursePrice, nextCohortLine, priceLabel, seatsLeftLine } from "@/lib/programs/display";
import { priceCta } from "@/lib/page-blocks/price-cta";

/** Published courses with their next open cohort. Data comes from getProgramsCatalogue(), never from page text. */
export async function CourseListBlock({ heading, intro }: { heading?: string; intro?: string }) {
  const catalogue = await getProgramsCatalogue().catch(() => null);
  const rows = catalogue?.courses ?? [];
  return (
    <Band>
      {heading ? <h2 className="font-display display-3 text-text-1">{heading}</h2> : null}
      {intro ? <p className="mt-4 max-w-2xl text-base leading-relaxed text-text-2">{intro}</p> : null}
      {rows.length ? (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {rows.map((row) => {
            const { course, nextCohort } = row;
            const { price, currency } = coursePrice(row);
            // Same rules as the price panel: Apply while a cohort is open, otherwise Register interest.
            const cta = priceCta({ product: "course", price, currency, hasOpenCohort: Boolean(nextCohort) });
            const seats = seatsLeftLine(nextCohort);
            return (
              <li key={course.id} className="flex flex-col rounded-2xl border border-edge-subtle bg-raised p-5">
                <h3 className="font-display text-lg text-text-1">
                  <Link href={`/programs/cohorts/${course.slug}`}>{course.title}</Link>
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-text-2">{course.summary}</p>
                <dl className="mt-4 space-y-1 text-sm text-text-2">
                  <div><dt className="inline text-text-3">Next cohort: </dt><dd className="inline">{nextCohortLine(nextCohort)}</dd></div>
                  {seats ? <div><dt className="inline text-text-3">Seats: </dt><dd className="inline">{seats}</dd></div> : null}
                  <div><dt className="inline text-text-3">Price: </dt><dd className="inline">{priceLabel(price, currency)}</dd></div>
                </dl>
                {cta.href ? (
                  <Link
                    href={cta.href}
                    className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-accent underline-offset-4 hover:underline"
                  >
                    {cta.label}
                  </Link>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-8 text-sm text-text-3">No courses to show yet.</p>
      )}
    </Band>
  );
}

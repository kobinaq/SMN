import type { Metadata, ResolvingMetadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { withDefaultShareImages } from "@/lib/share-metadata";
import { Band, CtaBand, Masthead } from "@/components/site/kit";
import { FactStrip } from "@/components/site/layouts";
import { Button } from "@/components/ui/Button";
import { ArrowRight } from "@/components/ui/icons";
import { img } from "@/lib/images";
import { coursePrice, nextCohortLine, priceLabel, seatsLeftLine } from "@/lib/programs/display";
import { courseHref, loadCatalogue, resolveCourseRows } from "@/lib/programs/public-courses";

export const revalidate = 60;

export function generateMetadata(_props: unknown, parent: ResolvingMetadata): Promise<Metadata> {
  return withDefaultShareImages(metadata, parent);
}

const title = "Cohorts | Think Social Academy";
const description = "Cohort-based social media marketing programs at Think Social Academy, with the next open cohort for each.";

const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/programs/cohorts" },
  openGraph: { title, description, url: "/programs/cohorts" },
};

export default async function CohortsPage() {
  const rows = resolveCourseRows(await loadCatalogue());
  // Lead with the course whose next cohort starts soonest; courses with no open cohort follow.
  const startOf = (row: (typeof rows)[number]) => {
    const time = row.nextCohort ? Date.parse(row.nextCohort.startsAt) : NaN;
    return Number.isFinite(time) ? time : Infinity;
  };
  const ordered = [...rows].sort((a, b) => {
    const diff = startOf(a) - startOf(b);
    return Number.isNaN(diff) ? 0 : diff;
  });
  const [lead, ...rest] = ordered;
  const leadPrice = lead ? coursePrice(lead) : null;
  const leadSeats = lead ? seatsLeftLine(lead.nextCohort) : null;
  return (
    <>
      <Masthead
        title="Cohorts"
        lede="Structured, practical programs that run in cohorts. Pick a program to see its next cohort."
      />

      {lead ? (
        <Band size="lg">
          <article className="grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-center lg:gap-16">
            <Link
              href={courseHref(lead.course.slug)}
              aria-hidden
              tabIndex={-1}
              className="group relative order-1 block aspect-[4/3] overflow-hidden rounded-2xl border border-edge-subtle bg-inset sm:rounded-3xl lg:order-2 lg:aspect-[5/4]"
            >
              <Image
                src={img.cohortPage}
                alt=""
                fill
                priority
                className="object-cover transition-transform duration-700 ease-[var(--ease-out)] group-hover:scale-[1.03] motion-reduce:transition-none"
                sizes="(min-width: 1024px) 45vw, 100vw"
              />
            </Link>
            <div className="order-2 min-w-0 lg:order-1">
              <h2 className="max-w-3xl font-display display-2 text-balance text-text-1">
                <Link href={courseHref(lead.course.slug)} className="transition-colors hover:text-accent">
                  {lead.course.title}
                </Link>
              </h2>
              <p className="mt-4 max-w-prose text-base leading-relaxed text-text-2 sm:mt-5 sm:text-lg sm:leading-8">
                {lead.course.summary}
              </p>
              <FactStrip
                className="mt-8 sm:mt-10"
                size="text-2xl"
                facts={[
                  { label: "Next cohort", value: nextCohortLine(lead.nextCohort) },
                  ...(leadSeats ? [{ label: "Seats", value: leadSeats }] : []),
                  ...(leadPrice ? [{ label: "Price", value: priceLabel(leadPrice.price, leadPrice.currency) }] : []),
                ]}
              />
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button href={courseHref(lead.course.slug)}>View program details</Button>
              </div>
            </div>
          </article>
        </Band>
      ) : null}

      {rest.length > 0 ? (
        <Band tone="raised">
          <h2 className="max-w-3xl font-display display-2 text-balance text-text-1">More cohort programs</h2>
          <ul className="mt-8 border-b border-edge-subtle sm:mt-12">
            {rest.map((row) => {
              const { price, currency } = coursePrice(row);
              const seats = seatsLeftLine(row.nextCohort);
              return (
                <li
                  key={row.course.id}
                  className="rule grid gap-3 py-7 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] sm:items-center sm:gap-8 sm:py-8"
                >
                  <div className="min-w-0">
                    <h3 className="font-display text-2xl text-text-1">
                      <Link href={courseHref(row.course.slug)} className="transition-colors hover:text-accent">
                        {row.course.title}
                      </Link>
                    </h3>
                    <p className="mt-2 max-w-prose text-sm leading-relaxed text-text-2">{row.course.summary}</p>
                  </div>
                  <p className="text-sm leading-relaxed text-text-2">
                    <span className="block text-text-1">{nextCohortLine(row.nextCohort)}</span>
                    {seats ? <span className="block">{seats}</span> : null}
                    <span className="block">{priceLabel(price, currency)}</span>
                  </p>
                  <Link
                    href={courseHref(row.course.slug)}
                    className="group inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-accent"
                  >
                    View program details<span className="sr-only">: {row.course.title}</span>
                    <ArrowRight className="h-4 w-4 transition-transform duration-[var(--dur-fast)] group-hover:translate-x-1" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </Band>
      ) : null}

      <CtaBand
        title="Not sure which cohort fits?"
        lede="Compare the programs, or tell us what you want to learn and we will point you to the right one."
        actions={
          <>
            <Button href="/programs#programs">Compare programs</Button>
            <Button href="/contact" variant="secondary">
              Ask us
            </Button>
          </>
        }
      />
    </>
  );
}

import type { Metadata, ResolvingMetadata } from "next";
import Link from "next/link";
import { withDefaultShareImages } from "@/lib/share-metadata";
import { Band, Masthead } from "@/components/site/kit";
import { gridFillSpan } from "@/lib/grid-fill";
import { cn } from "@/lib/utils";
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
  return (
    <>
      <Masthead
        title="Cohorts"
        lede="Structured, practical programs that run in cohorts. Pick a program to see its next cohort."
      />
      <Band>
        <ul className="grid gap-px overflow-hidden border border-edge-subtle bg-edge-subtle empty:hidden sm:grid-cols-2">
          {rows.map((row, index) => {
            const { price, currency } = coursePrice(row);
            const seats = seatsLeftLine(row.nextCohort);
            return (
              <li
                key={row.course.id}
                className={cn("flex flex-col bg-canvas p-7 transition-colors hover:bg-raised sm:p-8", gridFillSpan(index, rows.length, { sm: 2 }))}
              >
                <h2 className="font-display text-2xl text-text-1">
                  <Link href={courseHref(row.course.slug)} className="transition-colors hover:text-accent">
                    {row.course.title}
                  </Link>
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-text-2">{row.course.summary}</p>
                <dl className="mt-4 space-y-1 text-sm text-text-2">
                  <div>{nextCohortLine(row.nextCohort)}</div>
                  {seats ? <div>{seats}</div> : null}
                  <div>{priceLabel(price, currency)}</div>
                </dl>
                <Link
                  href={courseHref(row.course.slug)}
                  className="mt-auto inline-flex min-h-11 items-center pt-5 text-sm font-medium text-accent underline-offset-2 hover:underline"
                >
                  View program details
                </Link>
              </li>
            );
          })}
        </ul>
      </Band>
    </>
  );
}

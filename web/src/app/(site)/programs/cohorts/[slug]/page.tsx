import type { Metadata, ResolvingMetadata } from "next";
import { notFound } from "next/navigation";
import { PayButton } from "@/components/payments/PayButton";
import { ProgramDetail, ProgramFacts, type ProgramFact } from "@/components/programs/ProgramBlocks";
import { programPayTarget } from "@/lib/payments/pay-client";
import { paymentsAvailable } from "@/lib/payments/paystack";
import { seoTitle } from "@/lib/brand";
import { coursePrice, nextCohortLine, priceLabel, seatsLeftLine } from "@/lib/programs/display";
import {
  findCourseRow,
  loadCatalogue,
  programCopyForCourse,
  resolveCourseRows,
} from "@/lib/programs/public-courses";
import { withDefaultShareImages } from "@/lib/share-metadata";

export const revalidate = 60;

type Props = { params: Promise<{ slug: string }> };

async function loadRow(slug: string) {
  return findCourseRow(resolveCourseRows(await loadCatalogue()), slug);
}

export async function generateMetadata({ params }: Props, parent: ResolvingMetadata): Promise<Metadata> {
  const row = await loadRow((await params).slug);
  if (!row) return {};
  const program = programCopyForCourse(row);
  return withDefaultShareImages(
    {
      title: seoTitle(program.title),
      description: program.paragraphs[0],
      alternates: { canonical: program.href },
      openGraph: { url: program.href },
    },
    parent,
  );
}

export default async function CoursePage({ params }: Props) {
  const row = await loadRow((await params).slug);
  if (!row) notFound();

  const program = programCopyForCourse(row);
  const { price, currency } = coursePrice(row);
  const seats = seatsLeftLine(row.nextCohort);
  const facts: ProgramFact[] = [
    { label: "Price", value: priceLabel(price, currency) },
    { label: "Next cohort", value: nextCohortLine(row.nextCohort) },
    ...(seats ? [{ label: "Seats", value: seats }] : []),
  ];

  // Priced open cohort: pay online. Unpriced or free: Apply / Register interest as before.
  const pay = programPayTarget({ kind: "cohort", nextCohort: row.nextCohort }, paymentsAvailable());

  return (
    <ProgramDetail
      program={program}
      facts={<ProgramFacts facts={facts} />}
      payAction={pay ? <PayButton {...pay} label="Pay and enroll" className="" /> : undefined}
      applyHref={row.nextCohort ? "/apply" : undefined}
    />
  );
}

import type { Metadata, ResolvingMetadata } from "next";
import { PayButton } from "@/components/payments/PayButton";
import { ProgramDetail, ProgramFacts, type ProgramFact } from "@/components/programs/ProgramBlocks";
import { programPayTarget } from "@/lib/payments/pay-client";
import { paymentsAvailable } from "@/lib/payments/paystack";
import { seoTitle } from "@/lib/brand";
import { oneOnOneProgram } from "@/lib/pages/programs";
import { priceLabel } from "@/lib/programs/display";
import { loadCatalogue } from "@/lib/programs/public-courses";
import { withDefaultShareImages } from "@/lib/share-metadata";

export const revalidate = 60;

export function generateMetadata(_props: unknown, parent: ResolvingMetadata): Promise<Metadata> {
  return withDefaultShareImages(metadata, parent);
}

const metadata: Metadata = {
  title: seoTitle(oneOnOneProgram.title),
  description: oneOnOneProgram.paragraphs[0],
  alternates: { canonical: oneOnOneProgram.href },
  openGraph: { url: oneOnOneProgram.href },
};

export default async function OneOnOnePage() {
  const data = (await loadCatalogue())?.oneOnOne;

  const facts: ProgramFact[] = [{ label: "Price", value: priceLabel(data?.price, data?.currency) }];
  if (data) {
    facts.push(
      { label: "Duration", value: `${data.durationWeeks} ${data.durationWeeks === 1 ? "week" : "weeks"}` },
      { label: "Sessions", value: `${data.sessionCount} sessions, ${data.daysPerWeek} days a week` },
    );
    if (data.included.length) facts.push({ label: "Included", value: data.included.join(", ") });
  }

  // Priced: pay online. Unpriced: the enquiry form below stays the only CTA.
  const pay = programPayTarget({ kind: "one-on-one", oneOnOne: data }, paymentsAvailable());

  return (
    <ProgramDetail
      program={oneOnOneProgram}
      facts={<ProgramFacts facts={facts}>{pay ? <PayButton {...pay} label="Pay and book" /> : null}</ProgramFacts>}
    />
  );
}

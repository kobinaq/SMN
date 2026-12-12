import type { Metadata, ResolvingMetadata } from "next";
import { PayButton } from "@/components/payments/PayButton";
import type { ProgramFact } from "@/components/programs/ProgramBlocks";
import {
  ProgramActionBand,
  ProgramAudience,
  ProgramDevelop,
  ProgramHeader,
  ProgramOutcome,
} from "@/components/programs/layouts";
import { Band } from "@/components/site/kit";
import { FactStrip, StickyAction } from "@/components/site/layouts";
import { Button } from "@/components/ui/Button";
import { img } from "@/lib/images";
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
  if (data?.included.length) facts.push({ label: "Included", value: data.included.join(", ") });

  // Priced: pay online. Unpriced: the enquiry form below stays the only CTA.
  const pay = programPayTarget({ kind: "one-on-one", oneOnOne: data }, paymentsAvailable());

  return (
    <>
      <ProgramHeader
        program={oneOnOneProgram}
        image={img.mentorshipTalk}
        alt="Two women in conversation at a low table"
        facts={facts}
        actions={
          pay ? (
            <>
              <PayButton {...pay} label="Pay and book" className="" />
              <Button href="#enquiry" variant="secondary">
                Ask a question first
              </Button>
            </>
          ) : (
            <Button href="#enquiry">{oneOnOneProgram.ctaLabel}</Button>
          )
        }
      />

      {/* How it runs: the schedule staff set in the One-on-One settings. */}
      {data ? (
        <Band tone="raised" size="sm">
          <h2 className="font-display display-3 text-text-1">How the training runs</h2>
          <FactStrip
            className="mt-8 sm:mt-10"
            size="display-2"
            facts={[
              { label: data.durationWeeks === 1 ? "Week" : "Weeks", value: data.durationWeeks },
              { label: "Sessions", value: data.sessionCount },
              { label: "Days a week", value: data.daysPerWeek },
            ]}
          />
        </Band>
      ) : null}

      <ProgramAudience program={oneOnOneProgram} />
      <ProgramDevelop program={oneOnOneProgram} />
      <ProgramOutcome program={oneOnOneProgram} tone="canvas" />
      <ProgramActionBand
        program={oneOnOneProgram}
        lede={oneOnOneProgram.compare ? <p>{oneOnOneProgram.compare.format}.</p> : undefined}
      />
      <StickyAction label={priceLabel(data?.price, data?.currency)}>
        {pay ? <PayButton {...pay} label="Pay and book" className="" /> : <Button href="#enquiry">Inquire</Button>}
      </StickyAction>
    </>
  );
}

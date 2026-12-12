import type { Metadata, ResolvingMetadata } from "next";
import {
  ProgramActionBand,
  ProgramAudience,
  ProgramHeader,
  ProgramOtherSections,
  ProgramOutcome,
  ProgramStory,
} from "@/components/programs/layouts";
import { StickyAction } from "@/components/site/layouts";
import { Button } from "@/components/ui/Button";
import { seoTitle } from "@/lib/brand";
import { img } from "@/lib/images";
import { workshopProgram } from "@/lib/pages/programs";
import { withDefaultShareImages } from "@/lib/share-metadata";

export function generateMetadata(_props: unknown, parent: ResolvingMetadata): Promise<Metadata> {
  return withDefaultShareImages(metadata, parent);
}

const metadata: Metadata = {
  title: seoTitle(workshopProgram.title),
  description: workshopProgram.paragraphs[0],
  alternates: { canonical: workshopProgram.href },
  openGraph: { url: workshopProgram.href },
};

export default function SpecializedMarketingWorkshopsPage() {
  return (
    <>
      <ProgramHeader
        program={workshopProgram}
        image={img.eventWorkshop}
        alt="Three workshop participants giving a thumbs up"
        actions={<Button href="#enquiry">{workshopProgram.ctaLabel}</Button>}
      />
      <ProgramStory program={workshopProgram} />
      <ProgramAudience program={workshopProgram} />
      <ProgramOutcome program={workshopProgram} tone="canvas" />
      <ProgramOtherSections program={workshopProgram} />
      <ProgramActionBand
        program={workshopProgram}
        lede={workshopProgram.compare ? <p>{workshopProgram.compare.format}.</p> : undefined}
      />
      <StickyAction>
        <Button href="#enquiry">{workshopProgram.ctaLabel}</Button>
      </StickyAction>
    </>
  );
}

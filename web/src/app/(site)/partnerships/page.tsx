import type { Metadata, ResolvingMetadata } from "next";
import { withDefaultShareImages } from "@/lib/share-metadata";
import { EnquiryForm } from "@/components/forms/EnquiryForm";
import { Band, CtaBand, Masthead } from "@/components/site/kit";
import { PullQuote, SplitFeature, Timeline } from "@/components/site/layouts";
import { Button } from "@/components/ui/Button";
import { img } from "@/lib/images";
import {
  partnershipEnquiry,
  partnershipOpportunities,
  partnershipShapes,
  partnershipSteps,
  partnershipsClose,
  partnershipsHero,
  partnershipsSeo,
  partnershipsWhy,
} from "@/lib/pages/partnerships";

export function generateMetadata(_props: unknown, parent: ResolvingMetadata): Promise<Metadata> {
  return withDefaultShareImages(metadata, parent);
}

const metadata: Metadata = {
  title: { absolute: partnershipsSeo.title },
  description: partnershipsSeo.description,
  alternates: { canonical: "/partnerships" },
  openGraph: { title: partnershipsSeo.title, description: partnershipsSeo.description, url: "/partnerships" },
};

/** One photo per opportunity row, alternating sides down the page. */
const opportunityImages = [
  { src: img.communityCollab, alt: "A man and a woman talking at a café table" },
  { src: img.mentorSupport, alt: "Two women smiling together for a photo" },
  { src: img.internPath, alt: "Two women in conversation on a sofa" },
  { src: img.communityPortrait, alt: "Two women seated side by side on a sofa" },
  { src: img.practicePair, alt: "A man and a woman standing together at a TSA meetup" },
] as const;

export default function PartnershipsPage() {
  const [whyLead, ...whyRest] = partnershipsWhy.paragraphs;
  return (
    <>
      <Masthead
        image={img.careersWork}
        alt="Two women smiling together, one holding a notebook"
        title={partnershipsHero.title}
        lede={partnershipsHero.lede}
        actions={<Button href={partnershipsHero.ctaHref}>{partnershipsHero.ctaLabel}</Button>}
      />

      {/* Why: the claim as a pull quote, the reasoning beside it. */}
      <Band size="lg">
        <h2 className="max-w-3xl font-display display-2 text-balance text-text-1">{partnershipsWhy.title}</h2>
        <div className="mt-8 grid gap-8 sm:mt-12 lg:grid-cols-12 lg:gap-12">
          <div className="max-w-prose space-y-4 text-base leading-relaxed text-text-2 sm:space-y-5 lg:order-2 lg:col-span-5">
            <p>{whyLead}</p>
            {whyRest.slice(0, -1).map((paragraph) => (
              <p key={paragraph.slice(0, 40)}>{paragraph}</p>
            ))}
          </div>
          {whyRest.length > 0 ? <PullQuote className="lg:order-1 lg:col-span-7" quote={whyRest[whyRest.length - 1]} /> : null}
        </div>
      </Band>

      {/* Opportunities: alternating image and text rows. */}
      <Band tone="raised">
        <h2 className="max-w-3xl font-display display-2 text-balance text-text-1">Partnership opportunities</h2>
        <div className="mt-8 space-y-14 sm:mt-12 sm:space-y-20">
          {partnershipOpportunities.map((item, index) => {
            const photo = opportunityImages[index % opportunityImages.length];
            return (
              <SplitFeature
                key={item.title}
                title={item.title}
                titleAs="h3"
                titleSize="display-3"
                image={photo.src}
                alt={photo.alt}
                reverse={index % 2 === 1}
                aspect="aspect-[16/10]"
              >
                <p>{item.body}</p>
              </SplitFeature>
            );
          })}
        </div>
      </Band>

      {/* Shapes: an index of formats, two columns from sm. */}
      <Band>
        <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
          <h2 className="font-display display-2 text-balance text-text-1 lg:col-span-4">{partnershipShapes.title}</h2>
          <ol className="grid border-b border-edge-subtle sm:grid-cols-2 sm:gap-x-10 lg:col-span-8">
            {partnershipShapes.items.map((item, index) => (
              <li key={item} className="flex gap-5 rule py-6 sm:py-7">
                <span aria-hidden className="tnum w-8 shrink-0 pt-1 text-sm text-accent">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="font-display text-xl leading-snug text-text-1 sm:text-2xl">{item}</span>
              </li>
            ))}
          </ol>
        </div>
      </Band>

      {/* Steps: a timeline from first conversation to delivery. */}
      <Band tone="raised">
        <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
          <h2 className="font-display display-2 text-balance text-text-1 lg:col-span-5">{partnershipSteps.title}</h2>
          <Timeline
            className="lg:col-span-7"
            items={partnershipSteps.items.map((step, index) => ({ ...step, meta: `Step ${index + 1}` }))}
          />
        </div>
      </Band>

      <Band id="enquiry" className="scroll-mt-24">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,32rem)] lg:gap-16">
          <div>
            <h2 className="max-w-xl font-display display-2 text-balance text-text-1">{partnershipEnquiry.title}</h2>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-text-2 sm:mt-5 sm:text-lg sm:leading-8">
              {partnershipEnquiry.lede}
            </p>
          </div>
          <div className="rounded-2xl border border-edge-subtle bg-raised p-5 sm:rounded-3xl sm:p-8">
            <EnquiryForm
              idPrefix="partnership"
              enquiryType="partnership"
              submitLabel={partnershipEnquiry.submitLabel}
              successMessage={partnershipEnquiry.success}
              fields={[
                { name: "name", label: "Name", kind: "text", autoComplete: "name", api: "name" },
                { name: "organisation", label: "Organization", kind: "text", autoComplete: "organization", api: "organisation" },
                { name: "email", label: "Work email", kind: "email", autoComplete: "email", api: "email" },
                { name: "partnershipType", label: "Partnership type", kind: "text" },
                { name: "explore", label: "What would you like to explore?", kind: "textarea", api: "message" },
              ]}
            />
          </div>
        </div>
      </Band>

      <CtaBand
        title={partnershipsClose.title}
        actions={<Button href={partnershipsClose.ctaHref}>{partnershipsClose.ctaLabel}</Button>}
      />
    </>
  );
}

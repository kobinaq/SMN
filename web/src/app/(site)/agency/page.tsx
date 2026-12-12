import type { Metadata, ResolvingMetadata } from "next";
import { withDefaultShareImages } from "@/lib/share-metadata";
import { EnquiryForm } from "@/components/forms/EnquiryForm";
import { Band, CtaBand, Masthead } from "@/components/site/kit";
import { SplitFeature, Timeline } from "@/components/site/layouts";
import { Button } from "@/components/ui/Button";
import { agencyEnabled } from "@/lib/features";
import { img } from "@/lib/images";
import {
  agencyApproach,
  agencyAudience,
  agencyClose,
  agencyEnquiry,
  agencyHero,
  agencyRelationship,
  agencySeo,
  agencyServices,
} from "@/lib/pages/agency";

export function generateMetadata(_props: unknown, parent: ResolvingMetadata): Promise<Metadata> {
  return withDefaultShareImages(metadata, parent);
}

const metadata: Metadata = {
  title: { absolute: agencySeo.title },
  description: agencySeo.description,
  alternates: { canonical: "/agency" },
  robots: agencyEnabled ? { index: true, follow: true } : { index: false, follow: false },
  openGraph: { title: agencySeo.title, description: agencySeo.description, url: "/agency" },
};

/** One photo per service, alternating sides. */
const serviceImages = [
  { src: img.jobsFocus, alt: "A man and a woman talking in lounge chairs" },
  { src: img.courseAi, alt: "A woman checking her phone in an armchair" },
  { src: img.courseGrowth, alt: "Two women talking across a table" },
  { src: img.eventAi, alt: "A speaker with a microphone addressing a room" },
] as const;

export default function AgencyPage() {
  return (
    <>
      <Masthead
        image={img.storiesLounge}
        alt="Women talking in armchairs at a TSA meetup"
        title={agencyHero.title}
        lede={agencyHero.lede}
        actions={<Button href={agencyHero.ctaHref}>{agencyHero.ctaLabel}</Button>}
      />

      {/* Services: one image row each, no manual numbering. */}
      <Band size="lg">
        <h2 className="max-w-3xl font-display display-2 text-balance text-text-1">{agencyServices.title}</h2>
        <div className="mt-8 space-y-14 sm:mt-12 sm:space-y-20">
          {agencyServices.items.map((service, index) => {
            const photo = serviceImages[index % serviceImages.length];
            return (
              <SplitFeature
                key={service.title}
                title={service.title}
                titleAs="h3"
                titleSize="display-3"
                image={photo.src}
                alt={photo.alt}
                reverse={index % 2 === 1}
                aspect="aspect-[16/10]"
              >
                <p>{service.body}</p>
                {"extra" in service && service.extra ? <p>{service.extra}</p> : null}
              </SplitFeature>
            );
          })}
        </div>
      </Band>

      {/* Approach: four phases on a rail. */}
      <Band tone="raised">
        <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-5">
            <h2 className="font-display display-2 text-balance text-text-1">{agencyApproach.title}</h2>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-text-2 sm:mt-5 sm:text-lg sm:leading-8">
              {agencyApproach.lede}
            </p>
          </div>
          <Timeline className="lg:col-span-7" items={[...agencyApproach.items]} />
        </div>
      </Band>

      <CtaBand
        title={agencyClose.title}
        lede={agencyClose.lede}
        actions={<Button href={agencyClose.ctaHref}>{agencyClose.ctaLabel}</Button>}
      />

      {/* Audience: one statement, set large. */}
      <Band>
        <h2 className="max-w-4xl border-l-4 border-accent pl-6 font-display display-3 text-balance text-text-1">
          {agencyAudience.title}
        </h2>
        <p className="mt-6 max-w-prose pl-7 text-base leading-relaxed text-text-2 sm:text-lg sm:leading-8">
          {agencyAudience.body}
        </p>
      </Band>

      <Band id="enquiry" tone="raised" className="scroll-mt-24">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,32rem)] lg:gap-16">
          <div>
            <h2 className="max-w-xl font-display display-2 text-balance text-text-1">{agencyEnquiry.title}</h2>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-text-2 sm:mt-5 sm:text-lg sm:leading-8">
              {agencyEnquiry.lede}
            </p>
          </div>
          <div>
            <div className="rounded-2xl border border-edge-subtle bg-canvas p-5 sm:rounded-3xl sm:p-8">
              <EnquiryForm
                idPrefix="agency"
                enquiryType="partnership"
                submitLabel={agencyEnquiry.submitLabel}
                successMessage={agencyEnquiry.success}
                fields={[
                  { name: "name", label: "Name", kind: "text", autoComplete: "name", api: "name" },
                  { name: "organisation", label: "Business/organization", kind: "text", autoComplete: "organization", api: "organisation" },
                  { name: "email", label: "Work email", kind: "email", autoComplete: "email", api: "email" },
                  { name: "links", label: "Website or social media links", kind: "text" },
                  { name: "support", label: "Support required", kind: "text" },
                  { name: "goals", label: "Tell us about your goals", kind: "textarea", api: "message" },
                ]}
              />
            </div>
            <p className="mt-5 max-w-xl text-sm leading-relaxed text-text-3">{agencyRelationship}</p>
          </div>
        </div>
      </Band>
    </>
  );
}

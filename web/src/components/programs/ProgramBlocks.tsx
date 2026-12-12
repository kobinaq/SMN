import type { ReactNode } from "react";
import Link from "next/link";
import { EnquiryForm, type EnquiryField } from "@/components/forms/EnquiryForm";
import { Band, Checklist } from "@/components/site/kit";
import { Button } from "@/components/ui/Button";
import type { EnquiryType } from "@/lib/enquiries";
import type { ProgramCopy } from "@/lib/pages/programs";

export const interestFields = [
  { name: "name", label: "Name", kind: "text", autoComplete: "name", api: "name" },
  { name: "email", label: "Email", kind: "email", autoComplete: "email", api: "email" },
  { name: "message", label: "Message", kind: "textarea", api: "message" },
] as const satisfies readonly EnquiryField[];

export const workshopFields = [
  { name: "name", label: "Contact person", kind: "text", autoComplete: "name", api: "name" },
  { name: "organisation", label: "Organization name", kind: "text", autoComplete: "organization", api: "organisation" },
  { name: "email", label: "Email", kind: "email", autoComplete: "email", api: "email" },
  { name: "teamSize", label: "Team size", kind: "text" },
  { name: "objectives", label: "Training objectives", kind: "textarea", api: "message" },
  { name: "delivery", label: "Preferred delivery format", kind: "text" },
] as const satisfies readonly EnquiryField[];

export const programEnquiryType = {
  cohort: "programme-social-media-marketing",
  "one-on-one": "one-on-one-training",
  workshop: "organisational-training",
} as const satisfies Record<ProgramCopy["kind"], EnquiryType>;

function ProgramBody({
  program,
  titleTag = "h2",
}: {
  program: ProgramCopy;
  titleTag?: "h1" | "h2";
}) {
  const Title = titleTag;
  return (
    <>
      <Title className="font-display display-2 text-text-1">{program.title}</Title>
      <p className="mt-3 text-sm text-text-3">{program.descriptor}</p>
      <div className="mt-6 max-w-3xl space-y-4 text-base leading-relaxed text-text-2">
        {program.paragraphs.map((paragraph) => (
          <p key={paragraph.slice(0, 48)}>{paragraph}</p>
        ))}
      </div>
      <div className="mt-10 space-y-10">
        {program.sections.map((section) => (
          <div key={section.heading}>
            {titleTag === "h1" ? (
              <h2 className="font-display text-2xl text-text-1">{section.heading}</h2>
            ) : (
              <h3 className="font-display text-2xl text-text-1">{section.heading}</h3>
            )}
            {section.body ? <p className="mt-3 text-base leading-relaxed text-text-2">{section.body}</p> : null}
            {section.items ? <Checklist className="mt-4 max-w-3xl" items={section.items} /> : null}
          </div>
        ))}
      </div>
    </>
  );
}

/** Hub section: `href` and `ctaLabel` override the program's own when the hub points at a listing page. */
export function ProgramSections({
  program,
  href = program.href,
  ctaLabel = program.ctaLabel,
  tone = "canvas",
}: {
  program: ProgramCopy;
  href?: string;
  ctaLabel?: string;
  /** The hub alternates canvas and raised so stacked programs read as separate sections. */
  tone?: "canvas" | "raised";
}) {
  return (
    <Band id={program.id} tone={tone}>
      <ProgramBody program={program} />
      <div className="mt-10">
        <Button href={href}>{ctaLabel}</Button>
      </div>
    </Band>
  );
}

export type ProgramFact = { label: string; value: string };

/** Price, dates and other staff-set facts. Values are already formatted by lib/programs/display. */
export function ProgramFacts({ facts, children }: { facts: readonly ProgramFact[]; children?: ReactNode }) {
  return (
    <div className="mt-10 max-w-xl rounded-2xl border border-edge-subtle bg-raised p-6">
      <dl className="space-y-3 text-base text-text-2">
        {facts.map((fact) => (
          <div key={fact.label} className="flex flex-wrap gap-x-2">
            <dt className="text-text-3">{fact.label}:</dt>
            <dd className="text-text-1">{fact.value}</dd>
          </div>
        ))}
      </dl>
      {children}
    </div>
  );
}

export function ProgramDetail({
  program,
  facts,
  applyHref,
  payAction,
}: {
  program: ProgramCopy;
  /** Shown under the description (price, next cohort, sessions). */
  facts?: ReactNode;
  /** Cohort programs with an open cohort: a link to apply replaces the register-interest form. */
  applyHref?: string;
  /** Priced, payable cohort: the pay button becomes the main action and Apply a secondary link. */
  payAction?: ReactNode;
}) {
  return (
    <>
      <header className="border-b border-edge-subtle bg-canvas pt-[calc(6rem+env(safe-area-inset-top))] pb-14 sm:pt-40 sm:pb-20">
        <div className="container-wide">
          <Link href="/programs" className="text-sm text-text-3 underline-offset-2 hover:text-text-1 hover:underline">
            All programs
          </Link>
          <div className="mt-8">
            <ProgramBody program={program} titleTag="h1" />
            {facts}
          </div>
        </div>
      </header>
      <Band id={program.kind === "cohort" ? "register" : "enquiry"} tone="raised">
        <ProgramAction program={program} applyHref={applyHref} payAction={payAction} />
      </Band>
    </>
  );
}

function ProgramAction({
  program,
  applyHref,
  payAction,
}: {
  program: ProgramCopy;
  applyHref?: string;
  payAction?: ReactNode;
}) {
  const enquiryType = programEnquiryType[program.kind];
  const label = program.kind === "cohort" ? "Register interest" : program.ctaLabel;
  if (program.kind === "cohort" && applyHref) {
    return (
      <div className="max-w-xl">
        <h2 className="font-display display-3 text-text-1">Apply for the next cohort</h2>
        {payAction ? (
          <div className="mt-8 flex flex-wrap items-center gap-4">
            {payAction}
            <Button href={applyHref} variant="secondary">
              Apply
            </Button>
          </div>
        ) : (
          <div className="mt-8">
            <Button href={applyHref}>Apply</Button>
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="max-w-xl">
      <h2 className="font-display display-3 text-text-1">{label}</h2>
      <div className="mt-8">
        <EnquiryForm
          idPrefix={program.kind}
          fields={program.kind === "workshop" ? workshopFields : interestFields}
          enquiryType={enquiryType}
          submitLabel={label}
          successMessage="Message sent. We'll get back to you soon."
        />
      </div>
    </div>
  );
}

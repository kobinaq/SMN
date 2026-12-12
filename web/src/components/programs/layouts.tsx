import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { EnquiryForm } from "@/components/forms/EnquiryForm";
import {
  interestFields,
  programEnquiryType,
  workshopFields,
  type ProgramFact,
} from "@/components/programs/ProgramBlocks";
import { Band } from "@/components/site/kit";
import { LabeledBlocks, SpecTable, SplitFeature, StickyAction, Timeline } from "@/components/site/layouts";
import { Button } from "@/components/ui/Button";
import { ArrowLeft } from "@/components/ui/icons";
import type { ProgramCopy, ProgramSection } from "@/lib/pages/programs";
import { splitAudience } from "@/lib/pages/split-audience";
import { cn } from "@/lib/utils";

/**
 * Program layouts for UI pass 2. New components only: ProgramBody,
 * ProgramSections, ProgramFacts and ProgramDetail in ProgramBlocks keep
 * their default output.
 */

type SectionRole = "audience" | "develop" | "outcome" | "other";

/** Program sections are written copy; their role is read from the heading. */
export function sectionRole(section: ProgramSection): SectionRole {
  if (/who/i.test(section.heading)) return "audience";
  if (/develop/i.test(section.heading)) return "develop";
  if (/leave with/i.test(section.heading)) return "outcome";
  return "other";
}

function findSection(program: ProgramCopy, role: SectionRole) {
  return program.sections.find((section) => sectionRole(section) === role);
}

/** A list of short items as ruled rows, with no bullets. */
function RuledItems({ items, columns = 1 }: { items: readonly string[]; columns?: 1 | 2 }) {
  return (
    <ul className={cn("border-b border-edge-subtle", columns === 2 && "sm:grid sm:grid-cols-2 sm:gap-x-8")}>
      {items.map((item) => (
        <li key={item} className="rule py-3 text-base leading-relaxed text-text-2">
          {item}
        </li>
      ))}
    </ul>
  );
}

/* -------------------------------------------------------------------------- */
/* Hub                                                                        */
/* -------------------------------------------------------------------------- */

/**
 * One program on the hub: image beside the description, then the program's
 * sections as labeled rows. Image side alternates down the page.
 */
export function ProgramFeature({
  program,
  image,
  alt,
  reverse = false,
  tone = "canvas",
  href = program.href,
  ctaLabel = program.ctaLabel,
}: {
  program: ProgramCopy;
  image: string;
  alt: string;
  reverse?: boolean;
  tone?: "canvas" | "raised";
  href?: string;
  ctaLabel?: string;
}) {
  return (
    <Band id={program.id} tone={tone} className="scroll-mt-24">
      <SplitFeature
        title={program.title}
        image={image}
        alt={alt}
        reverse={reverse}
        actions={<Button href={href}>{ctaLabel}</Button>}
      >
        <p className="text-sm text-text-3">{program.descriptor}</p>
        {program.paragraphs.map((paragraph) => (
          <p key={paragraph.slice(0, 48)}>{paragraph}</p>
        ))}
      </SplitFeature>
      {program.sections.length > 0 ? (
        <LabeledBlocks
          className="mt-12 sm:mt-16"
          labelSize="text-xl"
          items={program.sections.map((section) => ({
            key: section.heading,
            label: section.heading,
            body: (
              <>
                {section.body ? <p>{section.body}</p> : null}
                {section.items ? (
                  <RuledItems items={section.items} columns={section.items.length > 4 ? 2 : 1} />
                ) : null}
              </>
            ),
          }))}
        />
      ) : null}
    </Band>
  );
}

/* -------------------------------------------------------------------------- */
/* Detail pages                                                               */
/* -------------------------------------------------------------------------- */

/**
 * Split header for a program page: title, lede, facts and the main actions
 * on one side, the photo on the other. On mobile the photo comes first,
 * because on a program page it is the hook.
 */
export function ProgramHeader({
  program,
  image,
  alt,
  facts,
  actions,
}: {
  program: ProgramCopy;
  image: string;
  alt: string;
  facts?: readonly ProgramFact[];
  actions?: ReactNode;
}) {
  const [lede] = program.paragraphs;
  return (
    <header className="border-b border-edge-subtle bg-canvas pt-[calc(5.5rem+env(safe-area-inset-top))] pb-16 sm:pt-36 sm:pb-24">
      <div className="container-wide">
        <Link
          href="/programs"
          className="inline-flex min-h-11 items-center gap-2 text-sm text-text-3 underline-offset-2 hover:text-text-1 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          All programs
        </Link>
        <div className="mt-6 grid gap-10 lg:mt-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-start lg:gap-16">
          <div className="order-2 min-w-0 lg:order-1">
            <h1 className="max-w-[18ch] font-display display-2 text-balance text-text-1">{program.title}</h1>
            <p className="mt-4 text-sm text-text-3 sm:mt-5">{program.descriptor}</p>
            {lede ? (
              <p className="mt-6 max-w-2xl text-base leading-relaxed text-text-2 sm:text-lg sm:leading-8">{lede}</p>
            ) : null}
            {facts && facts.length > 0 ? (
              <SpecTable
                className="mt-8 sm:mt-10"
                caption="Program facts"
                rows={facts.map((fact) => ({ label: fact.label, values: [fact.value] }))}
              />
            ) : null}
            {actions ? <div className="mt-8 flex flex-wrap items-center gap-3">{actions}</div> : null}
          </div>
          <div className="relative order-1 aspect-[4/3] overflow-hidden rounded-2xl border border-edge-subtle bg-inset sm:rounded-3xl lg:order-2 lg:aspect-[4/5]">
            <Image src={image} alt={alt} fill priority className="object-cover" sizes="(min-width: 1024px) 45vw, 100vw" />
          </div>
        </div>
      </div>
    </header>
  );
}

/** Remaining paragraphs after the lede, set as one quiet text band. */
export function ProgramStory({ program }: { program: ProgramCopy }) {
  const rest = program.paragraphs.slice(1);
  if (rest.length === 0) return null;
  return (
    <Band tone="raised" size="sm">
      <div className="max-w-3xl space-y-4 text-lg leading-8 text-text-1 sm:space-y-5 sm:text-xl sm:leading-9">
        {rest.map((paragraph) => (
          <p key={paragraph.slice(0, 48)}>{paragraph}</p>
        ))}
      </div>
    </Band>
  );
}

/** "Who it's for": each group on its own labeled row. */
export function ProgramAudience({ program, tone = "canvas" }: { program: ProgramCopy; tone?: "canvas" | "raised" }) {
  const section = findSection(program, "audience");
  if (!section?.items?.length) return null;
  return (
    <Band tone={tone}>
      <h2 className="max-w-3xl font-display display-2 text-balance text-text-1">{section.heading}</h2>
      <LabeledBlocks
        className="mt-8 sm:mt-12"
        labelSize="text-xl"
        numbered
        items={section.items.map((item, index) => {
          const [label, body] = splitAudience(item);
          return { key: `${index}-${item.slice(0, 24)}`, label, body };
        })}
      />
    </Band>
  );
}

/** "What you'll develop": the skills in order, on a rail. */
export function ProgramDevelop({ program, tone = "raised" }: { program: ProgramCopy; tone?: "canvas" | "raised" }) {
  const section = findSection(program, "develop");
  if (!section?.items?.length) return null;
  return (
    <Band tone={tone}>
      <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
        <div className="lg:col-span-5">
          <h2 className="font-display display-2 text-balance text-text-1 lg:sticky lg:top-28">{section.heading}</h2>
        </div>
        <Timeline dense className="lg:col-span-7" items={section.items.map((item) => ({ title: item }))} />
      </div>
    </Band>
  );
}

/**
 * "What you leave with": the first two items set large as a pair, any
 * further items as ruled rows under them.
 */
export function ProgramOutcome({ program, tone = "canvas" }: { program: ProgramCopy; tone?: "canvas" | "raised" }) {
  const section = findSection(program, "outcome");
  if (!section) return null;
  const items = section.items ?? (section.body ? [section.body] : []);
  if (items.length === 0) return null;
  const lead = items.slice(0, 2);
  const rest = items.slice(2);
  return (
    <Band tone={tone}>
      <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
        <h2 className="font-display display-2 text-balance text-text-1 lg:col-span-4">{section.heading}</h2>
        <div className="min-w-0 lg:col-span-8">
          <dl className={cn("grid border-t-2 border-accent", lead.length > 1 && "sm:grid-cols-2")}>
            {lead.map((item, index) => (
              <div
                key={item}
                className={cn(
                  "py-6 sm:py-8",
                  index > 0 && "border-t border-edge-subtle sm:border-l sm:border-t-0 sm:pl-8",
                  index === 0 && lead.length > 1 && "sm:pr-8",
                )}
              >
                <dt className="sr-only">{section.heading}</dt>
                <dd className="font-display display-3 text-balance text-text-1">{item}</dd>
              </div>
            ))}
          </dl>
          {rest.length > 0 ? <RuledItems items={rest} /> : null}
        </div>
      </div>
    </Band>
  );
}

/** Any section the roles above do not cover, as labeled rows. */
export function ProgramOtherSections({ program }: { program: ProgramCopy }) {
  const others = program.sections.filter((section) => sectionRole(section) === "other");
  if (others.length === 0) return null;
  return (
    <Band>
      <LabeledBlocks
        items={others.map((section) => ({
          key: section.heading,
          label: section.heading,
          body: (
            <>
              {section.body ? <p>{section.body}</p> : null}
              {section.items ? <RuledItems items={section.items} /> : null}
            </>
          ),
        }))}
      />
    </Band>
  );
}

/**
 * The action band at the foot of a program page. Cohort with an open cohort:
 * pay (when priced) and apply. Anything else: the same enquiry form and
 * enquiry type as ProgramDetail, beside a short lead-in.
 */
export function ProgramActionBand({
  program,
  applyHref,
  payAction,
  lede,
}: {
  program: ProgramCopy;
  applyHref?: string;
  payAction?: ReactNode;
  lede?: ReactNode;
}) {
  const id = program.kind === "cohort" ? "register" : "enquiry";
  const label = program.kind === "cohort" ? "Register interest" : program.ctaLabel;

  if (program.kind === "cohort" && applyHref) {
    return (
      <Band id={id} tone="blue" size="lg" bordered={false} className="scroll-mt-24">
        <div className="max-w-3xl">
          <h2 className="font-display display-2 text-balance text-text-1">Apply for the next cohort</h2>
          {lede ? <div className="mt-4 max-w-xl text-base leading-relaxed text-text-2 sm:mt-5 sm:text-lg">{lede}</div> : null}
          {payAction ? (
            <div className="mt-8 flex flex-wrap items-center gap-4 sm:mt-10">
              {payAction}
              <Button href={applyHref} variant="secondary">
                Apply
              </Button>
            </div>
          ) : (
            <div className="mt-8 sm:mt-10">
              <Button href={applyHref} variant="light">
                Apply
              </Button>
            </div>
          )}
        </div>
      </Band>
    );
  }

  return (
    <Band id={id} tone="raised" size="lg" className="scroll-mt-24">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,32rem)] lg:gap-16">
        <div>
          <h2 className="max-w-xl font-display display-2 text-balance text-text-1">{label}</h2>
          {lede ? (
            <div className="mt-4 max-w-xl space-y-4 text-base leading-relaxed text-text-2 sm:mt-5 sm:text-lg sm:leading-8">
              {lede}
            </div>
          ) : null}
        </div>
        <div className="rounded-2xl border border-edge-subtle bg-canvas p-5 sm:rounded-3xl sm:p-8">
          <EnquiryForm
            idPrefix={program.kind}
            fields={program.kind === "workshop" ? workshopFields : interestFields}
            enquiryType={programEnquiryType[program.kind]}
            submitLabel={label}
            successMessage="Message sent. We'll get back to you soon."
          />
        </div>
      </div>
    </Band>
  );
}

/** Mobile bar that jumps to the page's action band. */
export function ProgramStickyAction({ label, href, actionLabel }: { label?: ReactNode; href: string; actionLabel: string }) {
  return (
    <StickyAction label={label}>
      <Button href={href}>{actionLabel}</Button>
    </StickyAction>
  );
}

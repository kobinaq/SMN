import type { Metadata, ResolvingMetadata } from "next";
import { withDefaultShareImages } from "@/lib/share-metadata";
import { ProgramFeature } from "@/components/programs/layouts";
import { Band, CtaBand, Masthead } from "@/components/site/kit";
import { AccordionList, LabeledBlocks, PullQuote, SpecTable, type SpecRow } from "@/components/site/layouts";
import { Button } from "@/components/ui/Button";
import {
  programFaqs,
  cohortsHubHref,
  programs,
  programsClose,
  programsHero,
  programsSeo,
  whyLearn,
} from "@/lib/pages/programs";
import { img } from "@/lib/images";
import { coursePrice, formatPesewas } from "@/lib/programs/display";
import { loadCatalogue, resolveCourseRows } from "@/lib/programs/public-courses";

export const revalidate = 60;

export function generateMetadata(_props: unknown, parent: ResolvingMetadata): Promise<Metadata> {
  return withDefaultShareImages(metadata, parent);
}

const metadata: Metadata = {
  title: { absolute: programsSeo.title },
  description: programsSeo.description,
  alternates: { canonical: "/programs" },
  openGraph: { title: programsSeo.title, description: programsSeo.description, url: "/programs" },
};

/** Photo per program on the hub, alternating sides. */
const programImages = {
  cohort: { src: img.cohortPage, alt: "A room of learners at a TSA cohort session" },
  "one-on-one": { src: img.mentorshipPair, alt: "A man and a woman seated together in a lounge" },
  workshop: { src: img.eventWorkshop, alt: "Three workshop participants giving a thumbs up" },
} as const;

export default async function ProgramsPage() {
  const catalogue = await loadCatalogue();
  const courseRows = resolveCourseRows(catalogue);
  // A price only shows where staff have set one. With several cohort courses the hub
  // does not pick one, so the cohort column links to the cohorts page instead.
  const singleCourse = courseRows.length === 1 ? coursePrice(courseRows[0]) : null;
  const cohortPrice = singleCourse ? formatPesewas(singleCourse.price, singleCourse.currency) : null;
  const oneOnOne = catalogue?.oneOnOne;
  const oneOnOnePrice = oneOnOne ? formatPesewas(oneOnOne.price, oneOnOne.currency) : null;
  const oneOnOneLength = oneOnOne
    ? `${oneOnOne.durationWeeks} ${oneOnOne.durationWeeks === 1 ? "week" : "weeks"}, ${oneOnOne.sessionCount} sessions`
    : null;

  const compareRows: SpecRow[] = [
    { label: "Format", values: programs.map((program) => program.compare?.format) },
    { label: "Best for", values: programs.map((program) => program.compare?.audience) },
    ...(oneOnOneLength
      ? [{ label: "Length", values: programs.map((program) => (program.kind === "one-on-one" ? oneOnOneLength : undefined)) }]
      : []),
    ...(cohortPrice || oneOnOnePrice
      ? [
          {
            label: "Price",
            values: programs.map((program) =>
              program.kind === "cohort" ? cohortPrice : program.kind === "one-on-one" ? oneOnOnePrice : program.ctaLabel,
            ),
          },
        ]
      : []),
    { label: "You leave with", values: programs.map((program) => program.compare?.outcome) },
  ];

  const [whyLead, ...whyRest] = whyLearn.items;

  return (
    <>
      <Masthead
        image={img.courseSocial}
        alt="Women seated in armchairs listening to a speaker"
        title={programsHero.title}
        lede={programsHero.lede}
        actions={
          <>
            <Button href={programsHero.ctaHref}>{programsHero.ctaLabel}</Button>
            <Button href={cohortsHubHref} variant="secondary">
              View cohorts
            </Button>
          </>
        }
      />

      {/* Compare the three programs before reading each one. */}
      <Band id="programs" className="scroll-mt-24">
        <h2 className="max-w-3xl font-display display-2 text-balance text-text-1">Three ways to learn with TSA</h2>
        <SpecTable
          className="mt-8 sm:mt-12"
          caption="Programs compared"
          highlight={0}
          columns={programs.map((program) => ({
            title: program.title,
            action: (
              <a
                href={`#${program.id}`}
                className="inline-flex min-h-11 items-center text-sm font-semibold text-accent underline-offset-4 hover:underline"
              >
                Read more<span className="sr-only"> about {program.title}</span>
              </a>
            ),
          }))}
          rows={compareRows}
        />
      </Band>

      {programs.map((program, index) => {
        const photo = programImages[program.kind];
        return (
          <ProgramFeature
            key={program.id}
            program={program}
            image={photo.src}
            alt={photo.alt}
            reverse={index % 2 === 1}
            tone={index % 2 === 0 ? "raised" : "canvas"}
            {...(program.kind === "cohort" ? { href: cohortsHubHref, ctaLabel: "View cohorts" } : {})}
          />
        );
      })}

      {/* Why learn: the lead reason set large, the rest as rows. */}
      <Band>
        <h2 className="max-w-3xl font-display display-2 text-balance text-text-1">{whyLearn.title}</h2>
        <div className="mt-8 grid gap-10 sm:mt-12 lg:grid-cols-12 lg:gap-12">
          <PullQuote className="lg:col-span-5" quote={whyLead} />
          <LabeledBlocks
            className="lg:col-span-7"
            labelSize="text-xl"
            numbered
            items={whyRest.map((item) => ({ key: item, label: item }))}
          />
        </div>
      </Band>

      <Band tone="raised">
        <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
          <h2 className="font-display display-2 text-balance text-text-1 lg:col-span-4">Frequently asked questions</h2>
          <AccordionList className="lg:col-span-8" items={programFaqs} />
        </div>
      </Band>

      <CtaBand
        title={programsClose.title}
        lede={programsClose.body}
        actions={<Button href={programsClose.ctaHref}>{programsClose.ctaLabel}</Button>}
      />
    </>
  );
}

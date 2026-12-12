import Image from "next/image";
import { Band, CtaBand, Masthead } from "@/components/site/kit";
import { LabeledBlocks, PullQuote, Timeline } from "@/components/site/layouts";
import { Button } from "@/components/ui/Button";
import { instructor } from "@/lib/content";
import { img } from "@/lib/images";
import { defaultAboutContent, type AboutContent } from "@/lib/page-blocks/parity";

/** The About page. The code page and the CMS page both render this, so they cannot drift. */
export function AboutPage({ content = defaultAboutContent() }: { content?: AboutContent }) {
  const { hero: aboutHero, founder: aboutFounder, approach: aboutApproach, audience: aboutAudience, close: aboutClose } = content;
  // The first founder paragraph opens the story as a pull quote; the rest follow as body text.
  const [leadParagraph, ...restParagraphs] = aboutFounder.paragraphs;
  return (
    <>
      <Masthead
        image={aboutHero.image?.src ?? img.aboutMission}
        alt={aboutHero.image?.alt ?? "Instructor presenting to a room of learners"}
        title={aboutHero.title}
        lede={aboutHero.lede}
        actions={<Button href={aboutHero.cta.href}>{aboutHero.cta.label}</Button>}
      />

      {/* Founder: a large portrait beside the story. */}
      <Band id="founder" size="lg">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div className="order-2 lg:order-1">
            <div className="relative aspect-[4/5] overflow-hidden rounded-2xl border border-edge-subtle bg-inset sm:rounded-3xl lg:sticky lg:top-28">
              <Image
                src={aboutFounder.image?.src ?? instructor.image}
                alt={aboutFounder.image?.alt ?? `${aboutFounder.name}, ${aboutFounder.role}`}
                unoptimized={aboutFounder.image?.unoptimized}
                fill
                className="object-cover"
                sizes="(max-width: 1024px) 100vw, 42vw"
              />
            </div>
          </div>
          <div className="order-1 min-w-0 lg:order-2">
            <h2 className="max-w-3xl font-display display-2 text-balance text-text-1">{aboutFounder.heading}</h2>
            <p className="mt-4 text-sm text-text-1 sm:mt-5">
              {aboutFounder.name}
              <span className="mx-2 text-edge-strong">·</span>
              <span className="text-text-3">{aboutFounder.role}</span>
            </p>
            {leadParagraph ? <PullQuote className="mt-8 sm:mt-12" quote={leadParagraph} /> : null}
            {aboutFounder.storyHeading ? (
              <h3 className="mt-10 font-display text-2xl text-text-1 sm:mt-14">{aboutFounder.storyHeading}</h3>
            ) : null}
            {restParagraphs.length > 0 ? (
              <div className="mt-4 max-w-prose space-y-4 text-base leading-relaxed text-text-2 sm:mt-5 sm:space-y-5">
                {restParagraphs.map((paragraph) => (
                  <p key={paragraph.slice(0, 40)}>{paragraph}</p>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </Band>

      {/* Approach: principles on a rail, read in order rather than as equal cards. */}
      <Band tone="raised" id="approach">
        <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
          <h2 className="font-display display-2 text-balance text-text-1 lg:col-span-5">{aboutApproach.title}</h2>
          <Timeline
            className="lg:col-span-7"
            items={aboutApproach.items.map((item) => ({ title: item.title, body: item.body }))}
          />
        </div>
      </Band>

      {/* Full-bleed photo between the principles and the audience. */}
      <section aria-hidden className="relative h-[46svh] min-h-72 border-b border-edge-subtle sm:h-[60svh]">
        <Image src={img.academyGroup} alt="" fill className="object-cover" sizes="100vw" />
        <div className="absolute inset-0 bg-gradient-to-t from-near-black/80 via-near-black/20 to-transparent" />
      </section>

      {/* Audience: each group gets its own row instead of a bullet. */}
      <Band id="who">
        <h2 className="max-w-3xl font-display display-2 text-balance text-text-1">{aboutAudience.title}</h2>
        <LabeledBlocks
          className="mt-8 sm:mt-12"
          labelSize="text-xl"
          numbered
          items={aboutAudience.items.map((item, index) => {
            const [label, body] = splitAudience(item);
            return { key: `${index}-${item.slice(0, 24)}`, label, body };
          })}
        />
      </Band>

      <CtaBand
        title={aboutClose.title}
        lede={aboutClose.lede}
        actions={<Button href={aboutClose.cta.href}>{aboutClose.cta.label}</Button>}
      />
    </>
  );
}

/**
 * Splits an audience line into who and what: "Business owners who want…"
 * becomes "Business owners" and "Who want…". A line with no clear break stays
 * whole as the label, so no wording is lost or invented.
 */
export function splitAudience(line: string): [string, string | undefined] {
  const match = line.match(/^(.+?)\s+(building|developing|who|investing|looking|wanting|seeking)\s+(.+)$/i);
  if (!match) return [line, undefined];
  const [, who, verb, rest] = match;
  return [who, `${verb.charAt(0).toUpperCase()}${verb.slice(1)} ${rest}`];
}

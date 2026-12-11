import Image from "next/image";
import Link from "next/link";
import { Band, SectionHead } from "@/components/site/kit";
import { ArrowUpRight } from "@/components/ui/icons";
import { img } from "@/lib/images";
import { defaultHomeContent, type HomeContent } from "@/lib/page-blocks/parity";

const offeringImages = [
  {
    src: img.cohortSpotlight,
    alt: "TSA cohort learning together",
  },
  {
    src: img.mentorshipTalk,
    alt: "One-on-one marketing training conversation",
  },
  {
    src: img.eventWorkshop,
    alt: "Team marketing workshop in session",
  },
] as const;

/** Doc Section 3 - three learning formats. */
export function LearningOfferings({ offerings = defaultHomeContent().offerings }: { offerings?: HomeContent["offerings"] }) {
  return (
    <Band tone="canvas" size="lg" fade id="learn-offerings">
      <SectionHead title={offerings.title} />
      <div data-stagger className="mt-12 grid gap-px overflow-hidden border border-edge-subtle bg-edge-subtle lg:grid-cols-3">
        {offerings.items.map((item, index) => {
          const photo = item.image ?? offeringImages[index];
          return (
            <Link
              key={item.title}
              href={item.cta.href}
              data-stagger-item
              className="group flex min-h-11 flex-col bg-canvas transition-colors hover:bg-raised"
            >
              <div className="relative aspect-[16/10] overflow-hidden">
                {photo ? <Image
                  src={photo.src}
                  alt={photo.alt}
                  unoptimized={"unoptimized" in photo ? photo.unoptimized : undefined}
                  fill
                  className="object-cover transition duration-700 ease-out group-hover:scale-[1.03]"
                  sizes="(max-width: 1024px) 100vw, 33vw"
                /> : null}
              </div>
              <div className="flex flex-1 flex-col p-7 sm:p-8">
                {item.meta ? <p className="eyebrow text-accent">{item.meta}</p> : null}
                <h3 className="mt-3 font-display text-2xl text-text-1 transition-colors group-hover:text-accent">
                  {item.title}
                </h3>
                <p className="mt-4 flex-1 text-sm leading-relaxed text-text-2 sm:text-base">{item.body}</p>
                {item.audience ? (
                  <p className="mt-4 text-xs leading-relaxed text-text-3">{item.audience}</p>
                ) : null}
                <span className="mt-6 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-accent">
                  {item.cta.label}
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </Band>
  );
}

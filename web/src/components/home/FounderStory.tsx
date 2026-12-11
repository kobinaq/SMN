import Image from "next/image";
import { Button } from "@/components/ui/Button";
import { Reveal } from "@/components/motion/Reveal";
import { Band } from "@/components/site/kit";
import { instructor } from "@/lib/content";
import { defaultHomeContent, type HomeContent } from "@/lib/page-blocks/parity";

/** Doc Section 2 - founder profile follows the hero on the homepage. */
export function FounderStory({ founder = defaultHomeContent().founder }: { founder?: HomeContent["founder"] }) {
  return (
    <Band tone="raised" size="lg" fade bordered={false}>
      <div className="grid items-start gap-10 lg:grid-cols-2 lg:gap-16 lg:pt-[max(0rem,calc(22.9rem-15.7vw))]">
        <Reveal>
          <div className="relative aspect-[4/5] overflow-hidden" data-parallax-wrap>
            <Image
              src={founder.image?.src ?? instructor.image}
              alt={founder.image?.alt ?? founder.name}
              unoptimized={founder.image?.unoptimized}
              fill
              className="object-cover"
              data-parallax
              sizes="(max-width: 1024px) 100vw, 40vw"
              priority
            />
          </div>
        </Reveal>

        <div>
          <h2 className="font-display text-[clamp(1.8rem,1.1rem+3.15vw,3.75rem)] leading-[0.96] tracking-[-0.04em] text-text-1">{founder.heading}</h2>
          <div className="mt-8 max-w-[62ch] space-y-5 text-base leading-relaxed text-text-2">
            {founder.paragraphs.map((paragraph) => (
              <p key={paragraph.slice(0, 48)}>{paragraph}</p>
            ))}
          </div>
          <p className="mt-8 text-sm text-text-1">
            {founder.name}
            <span className="mx-2 text-edge-strong">·</span>
            <span className="text-text-3">{founder.role}</span>
          </p>
          <div className="mt-8">
            <Button href={founder.cta.href} variant="secondary">
              {founder.cta.label}
            </Button>
          </div>
        </div>
      </div>
    </Band>
  );
}

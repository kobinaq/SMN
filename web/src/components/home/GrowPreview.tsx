import Image from "next/image";
import { Button } from "@/components/ui/Button";
import { Band } from "@/components/site/kit";
import { img } from "@/lib/images";
import { defaultHomeContent, type HomeContent } from "@/lib/page-blocks/parity";

/** Doc Section 7 - Grow hub teaser. Always shows; articles load from CMS elsewhere. */
export function GrowPreview({ grow = defaultHomeContent().grow }: { grow?: HomeContent["grow"] }) {
  return (
    <Band tone="raised" size="lg" fade>
      <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div className="relative aspect-[5/4] overflow-hidden" data-parallax-wrap>
          <Image
            src={img.postStrategy}
            alt="Strategy notes and marketing planning materials"
            fill
            className="object-cover"
            data-parallax
            sizes="(max-width: 1024px) 100vw, 48vw"
          />
        </div>
        <div>
          <h2 className="font-display display-2 text-text-1">{grow.kicker}</h2>
          <p className="mt-6 max-w-[58ch] text-base leading-relaxed text-text-2 sm:text-lg">
            {grow.body}
          </p>
          <div className="mt-8">
            <Button href={grow.cta.href} variant="secondary">
              {grow.cta.label}
            </Button>
          </div>
        </div>
      </div>
    </Band>
  );
}

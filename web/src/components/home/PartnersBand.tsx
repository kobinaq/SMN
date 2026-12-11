import Image from "next/image";
import { Button } from "@/components/ui/Button";
import { Band } from "@/components/site/kit";
import { img } from "@/lib/images";
import { defaultHomeContent, type HomeContent } from "@/lib/page-blocks/parity";

/** Doc Section 9 - partner / agency invitation. */
export function PartnersBand({ partner = defaultHomeContent().partner }: { partner?: HomeContent["partner"] }) {
  return (
    <Band tone="blue" size="lg" fade>
      <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
        <div>
          <h2 className="max-w-[18ch] font-display display-2 text-text-1">{partner.title}</h2>
          <p className="mt-6 max-w-[62ch] text-base leading-relaxed text-text-2 sm:text-lg">
            {partner.body}
          </p>
          {partner.agencyBody ? (
            <p className="mt-4 max-w-[62ch] text-base leading-relaxed text-text-2">
              {partner.agencyBody}
            </p>
          ) : null}
          <div className="mt-8 flex flex-wrap gap-3">
            <Button href={partner.cta.href} variant="light">
              {partner.cta.label}
            </Button>
            {partner.agencyCta ? (
              <Button href={partner.agencyCta.href} variant="secondary">
                {partner.agencyCta.label}
              </Button>
            ) : null}
          </div>
        </div>
        <div className="relative aspect-[5/4] overflow-hidden" data-parallax-wrap>
          <Image
            src={img.hireConversation}
            alt="Partnership conversation between marketers"
            fill
            className="object-cover"
            data-parallax
            sizes="(max-width: 1024px) 100vw, 48vw"
          />
        </div>
      </div>
    </Band>
  );
}

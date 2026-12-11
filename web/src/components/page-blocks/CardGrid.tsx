import Link from "next/link";
import { Band, SectionHead } from "@/components/site/kit";
import { ArrowUpRight } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import { gridFillSpan, type GridColumns } from "@/lib/grid-fill";
import { Picture, isExternal, safeHref } from "./helpers";
import type { LinkData, MediaRef } from "./types";

type Card = { meta?: string; title?: string; text?: string; audience?: string; image?: MediaRef; imagePreset?: string | null; link?: LinkData };
type Props = { heading?: string; intro?: string; variant?: "program-types" | "approaches" | "audiences"; cards?: Card[] };

const columns = {
  "program-types": "sm:grid-cols-2 lg:grid-cols-3",
  approaches: "sm:grid-cols-2",
  audiences: "sm:grid-cols-2 lg:grid-cols-4",
} as const;

const fill: Record<keyof typeof columns, GridColumns> = {
  "program-types": { sm: 2, lg: 3 },
  approaches: { sm: 2 },
  audiences: { sm: 2, lg: 4 },
};

/** Tiles joined by hairlines, the same grid as the home Learning offerings. `meta` is a plain line under the title, not an eyebrow. */
export function CardGridBlock({ heading, intro, variant = "program-types", cards }: Props) {
  if (!cards?.length) return null;
  return (
    <Band size="lg">
      {heading ? <SectionHead title={heading} lede={intro} /> : null}
      {!heading && intro ? <p className="max-w-2xl text-base leading-relaxed text-text-2">{intro}</p> : null}
      <ul
        className={`${heading || intro ? "mt-12" : ""} grid gap-px overflow-hidden border border-edge-subtle bg-edge-subtle ${columns[variant] ?? columns["program-types"]}`}
      >
        {cards.map((card, i) => {
          const href = safeHref(card.link?.href);
          return (
            <li
              key={i}
              className={cn(
                "group flex flex-col bg-canvas transition-colors hover:bg-raised",
                gridFillSpan(i, cards.length, fill[variant] ?? fill["program-types"]),
              )}
            >
              <Picture
                media={card.image}
                preset={card.imagePreset}
                className="aspect-[16/10] rounded-none border-0 sm:rounded-none [&_img]:transition [&_img]:duration-700 [&_img]:ease-out group-hover:[&_img]:scale-[1.03]"
              />
              <div className="flex flex-1 flex-col p-7 sm:p-8">
                <h3 className="font-display text-2xl text-text-1 transition-colors group-hover:text-accent">{card.title}</h3>
                {card.meta ? <p className="mt-2 text-sm text-text-3">{card.meta}</p> : null}
                {card.text ? <p className="mt-4 text-sm leading-relaxed text-text-2 sm:text-base">{card.text}</p> : null}
                {card.audience ? <p className="mt-4 text-xs leading-relaxed text-text-3">{card.audience}</p> : null}
                {href && card.link?.label ? (
                  <Link
                    href={href}
                    className="mt-auto inline-flex min-h-11 items-center gap-2 pt-6 text-sm font-semibold text-accent"
                    {...(isExternal(href) ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  >
                    {card.link.label}
                    <ArrowUpRight className="h-4 w-4" aria-hidden />
                  </Link>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </Band>
  );
}

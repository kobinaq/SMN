import Image from "next/image";
import type { ReactNode } from "react";
import { Plus } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

/**
 * Layout primitives for the inner public pages (UI pass 2).
 *
 * Each one replaces a "heading plus bullet list" section with a form that
 * fits its content: a spec table for facts, a timeline for phases, labeled
 * blocks for parallel items, a split feature for a story with an image.
 * They are new exports only. The kit in `kit.tsx` keeps its defaults, so the
 * home page renders exactly as before.
 */

/* -------------------------------------------------------------------------- */
/* SpecTable                                                                  */
/* -------------------------------------------------------------------------- */

export type SpecRow = {
  label: string;
  /** One value per column. A single-value table passes one entry. */
  values: readonly ReactNode[];
  note?: ReactNode;
};

export type SpecColumn = {
  title: ReactNode;
  /** Short line under the column title, such as the format. */
  meta?: ReactNode;
  /**
   * Plain link at the foot of the column. It renders twice (desktop table and
   * mobile block), so never pass a form, a pay button or anything with an id.
   */
  action?: ReactNode;
};

/**
 * Rows of label and value. With `columns`, it compares two or three things
 * side by side. Below `sm` it never scrolls sideways: a single-value table
 * stacks label over value, and a comparison becomes one block per column.
 */
export function SpecTable({
  rows,
  columns,
  highlight,
  caption,
  className,
}: {
  rows: readonly SpecRow[];
  columns?: readonly SpecColumn[];
  /** Index of a column to mark as the lead option. */
  highlight?: number;
  caption?: string;
  className?: string;
}) {
  if (columns && columns.length > 0) {
    return <SpecCompare rows={rows} columns={columns} highlight={highlight} caption={caption} className={className} />;
  }
  return (
    <dl className={cn("border-b border-edge-subtle", className)} aria-label={caption}>
      {rows.map((row) => (
        <div
          key={row.label}
          className="grid gap-1 rule py-5 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] sm:gap-8 sm:py-6"
        >
          <dt className="text-sm text-text-3 sm:pt-1">{row.label}</dt>
          <dd className="min-w-0">
            <div className="text-lg leading-snug text-text-1 sm:text-xl">{row.values[0]}</div>
            {row.note ? <div className="mt-2 max-w-prose text-sm leading-relaxed text-text-2">{row.note}</div> : null}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function SpecCompare({
  rows,
  columns,
  highlight,
  caption,
  className,
}: {
  rows: readonly SpecRow[];
  columns: readonly SpecColumn[];
  highlight?: number;
  caption?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      {/* sm and up: a real table, one column per option. */}
      <table className="hidden w-full table-fixed border-collapse text-left sm:table">
        {caption ? <caption className="sr-only">{caption}</caption> : null}
        <thead>
          <tr>
            <td className="w-[11rem] lg:w-[14rem]" />
            {columns.map((column, index) => (
              <th
                key={index}
                scope="col"
                className={cn(
                  "border-t-2 px-5 pb-6 pt-5 align-top font-normal",
                  index === highlight ? "border-accent" : "border-edge",
                )}
              >
                <span className="block font-display text-2xl text-text-1">{column.title}</span>
                {column.meta ? <span className="mt-2 block text-sm text-text-3">{column.meta}</span> : null}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className="border-t border-edge-subtle align-top">
              <th scope="row" className="py-5 pr-5 text-sm font-normal text-text-3">
                {row.label}
              </th>
              {columns.map((_, index) => (
                <td key={index} className="px-5 py-5 text-base leading-relaxed text-text-1">
                  {row.values[index] ?? <span className="sr-only">Not listed</span>}
                </td>
              ))}
            </tr>
          ))}
          {columns.some((column) => column.action) ? (
            <tr className="border-t border-edge-subtle">
              <td />
              {columns.map((column, index) => (
                <td key={index} className="px-5 pt-6 align-top">
                  {column.action}
                </td>
              ))}
            </tr>
          ) : null}
        </tbody>
      </table>

      {/* Below sm: one block per option, label over value. */}
      <div className="space-y-10 sm:hidden">
        {columns.map((column, index) => (
          <div
            key={index}
            className={cn("border-t-2 pt-5", index === highlight ? "border-accent" : "border-edge")}
          >
            <h3 className="font-display text-2xl text-text-1">{column.title}</h3>
            {column.meta ? <p className="mt-2 text-sm text-text-3">{column.meta}</p> : null}
            <dl className="mt-4">
              {rows.map((row) =>
                row.values[index] ? (
                  <div key={row.label} className="rule py-4">
                    <dt className="text-sm text-text-3">{row.label}</dt>
                    <dd className="mt-1 text-base leading-relaxed text-text-1">{row.values[index]}</dd>
                  </div>
                ) : null,
              )}
            </dl>
            {column.action ? <div className="mt-5">{column.action}</div> : null}
          </div>
        ))}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Timeline                                                                   */
/* -------------------------------------------------------------------------- */

/** Phased steps on a vertical rail. `meta` carries a duration or phase name. */
export function Timeline({
  items,
  dense = false,
  className,
}: {
  items: ReadonlyArray<{ title: string; body?: ReactNode; meta?: string }>;
  /** Smaller titles and spacing, for steps written as full sentences. */
  dense?: boolean;
  className?: string;
}) {
  return (
    <ol className={cn("relative border-l border-edge ml-2 sm:ml-3", className)}>
      {items.map((item, index) => (
        <li key={item.title} className={cn("relative pl-8 last:pb-0 sm:pl-12", dense ? "pb-7 sm:pb-8" : "pb-10 sm:pb-12")}>
          <span
            aria-hidden
            className={cn(
              "absolute -left-[7px] h-3.5 w-3.5 rounded-full border-2 border-accent",
              dense ? "top-1.5" : "top-2",
              index === 0 ? "bg-accent" : "bg-canvas",
            )}
          />
          <h3 className={cn("font-display text-text-1", dense ? "text-lg leading-snug sm:text-xl" : "text-2xl")}>{item.title}</h3>
          {item.meta ? <p className="tnum mt-2 text-sm text-text-3">{item.meta}</p> : null}
          {item.body ? <div className="mt-3 max-w-prose text-base leading-relaxed text-text-2">{item.body}</div> : null}
        </li>
      ))}
    </ol>
  );
}

/* -------------------------------------------------------------------------- */
/* PullQuote                                                                  */
/* -------------------------------------------------------------------------- */

export function PullQuote({
  quote,
  attribution,
  className,
}: {
  quote: ReactNode;
  attribution?: ReactNode;
  className?: string;
}) {
  return (
    <figure className={cn("max-w-3xl border-l-4 border-accent pl-6", className)}>
      {/* Only a quote with a source is a blockquote; the page's own words are a plain paragraph. */}
      {attribution ? (
        <blockquote className="font-display display-3 text-balance text-text-1">{quote}</blockquote>
      ) : (
        <p className="font-display display-3 text-balance text-text-1">{quote}</p>
      )}
      {attribution ? <figcaption className="mt-5 text-sm text-text-3">{attribution}</figcaption> : null}
    </figure>
  );
}

/* -------------------------------------------------------------------------- */
/* SplitFeature                                                               */
/* -------------------------------------------------------------------------- */

/**
 * Text beside an image. On mobile the text comes first, unless the image is
 * the hook (`imageFirst`). `reverse` puts the image on the left from `lg`.
 */
export function SplitFeature({
  title,
  titleAs = "h2",
  titleSize = "display-2",
  children,
  actions,
  image,
  alt,
  reverse = false,
  imageFirst = false,
  priority = false,
  unoptimized,
  aspect = "aspect-[4/5] lg:aspect-[5/4]",
  className,
}: {
  title?: ReactNode;
  titleAs?: "h1" | "h2" | "h3";
  titleSize?: "display-1" | "display-2" | "display-3" | "text-2xl";
  children?: ReactNode;
  actions?: ReactNode;
  image: string;
  alt: string;
  reverse?: boolean;
  imageFirst?: boolean;
  priority?: boolean;
  unoptimized?: boolean;
  aspect?: string;
  className?: string;
}) {
  const Title = titleAs;
  // Mobile order: text first unless the image is the hook. From lg: image right, or left with `reverse`.
  const textOrder = cn(imageFirst ? "order-2" : "order-1", reverse ? "lg:order-2" : "lg:order-1");
  const imageOrder = cn(imageFirst ? "order-1" : "order-2", reverse ? "lg:order-1" : "lg:order-2");
  const titleClass = titleSize === "text-2xl" ? "font-display text-2xl sm:text-3xl" : `font-display ${titleSize}`;
  return (
    <div
      className={cn(
        "grid items-center gap-8 lg:gap-16",
        reverse ? "lg:grid-cols-[0.9fr_1.1fr]" : "lg:grid-cols-[1.1fr_0.9fr]",
        className,
      )}
    >
      <div className={cn("min-w-0", textOrder)}>
        {title ? <Title className={cn(titleClass, "max-w-3xl text-balance text-text-1")}>{title}</Title> : null}
        {children ? (
          <div className={cn("max-w-prose space-y-4 text-base leading-relaxed text-text-2 sm:space-y-5", title && "mt-4 sm:mt-5")}>
            {children}
          </div>
        ) : null}
        {actions ? <div className="mt-8 flex flex-wrap items-center gap-3">{actions}</div> : null}
      </div>
      <div
        className={cn(
          "relative overflow-hidden rounded-2xl border border-edge-subtle bg-inset sm:rounded-3xl",
          aspect,
          imageOrder,
        )}
      >
        <Image
          src={image}
          alt={alt}
          fill
          priority={priority}
          unoptimized={unoptimized}
          className="object-cover"
          sizes="(min-width: 1024px) 45vw, 100vw"
        />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* FactStrip                                                                  */
/* -------------------------------------------------------------------------- */

/** Three or four figures inline on one rule, with no boxes. */
export function FactStrip({
  facts,
  size = "display-3",
  className,
}: {
  facts: ReadonlyArray<{ value: ReactNode; label: string }>;
  size?: "display-2" | "display-3" | "text-2xl";
  className?: string;
}) {
  // Four or more facts stay stacked until there is room for one row of all of them.
  const wide = facts.length >= 4;
  const cols = wide ? "lg:grid-cols-4" : facts.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2";
  const cell = wide
    ? "border-b border-edge-subtle py-5 lg:border-b-0 lg:border-l lg:px-6 lg:py-6 lg:first:border-l-0 lg:first:pl-0"
    : "border-b border-edge-subtle py-5 sm:border-b-0 sm:border-l sm:px-6 sm:py-6 sm:first:border-l-0 sm:first:pl-0";
  const valueClass = size === "text-2xl" ? "font-display text-2xl" : `font-display ${size}`;
  return (
    <dl className={cn("grid border-t border-edge-subtle", cols, className)}>
      {facts.map((fact) => (
        <div
          key={fact.label}
          className={cn("flex flex-col-reverse gap-2", cell)}
        >
          <dt className="text-sm text-text-3">{fact.label}</dt>
          <dd className={cn("tnum min-w-0 break-words text-text-1", valueClass)}>{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/* -------------------------------------------------------------------------- */
/* LabeledBlocks                                                              */
/* -------------------------------------------------------------------------- */

/**
 * Parallel items on a 12-column rhythm: a label column and a body column,
 * with a rule between rows. The replacement for a heading and a bullet list.
 */
export function LabeledBlocks({
  items,
  numbered = false,
  labelSize = "text-2xl",
  className,
}: {
  items: ReadonlyArray<{ label: ReactNode; body?: ReactNode; action?: ReactNode; key?: string }>;
  /** Put 01, 02 … before each label, in the accent color. */
  numbered?: boolean;
  labelSize?: "text-xl" | "text-2xl" | "display-3";
  className?: string;
}) {
  const labelClass = labelSize === "display-3" ? "font-display display-3" : `font-display ${labelSize}`;
  return (
    <div className={cn("border-b border-edge-subtle", className)}>
      {items.map((item, index) => (
        <div
          key={item.key ?? (typeof item.label === "string" ? item.label : index)}
          className="grid gap-3 rule py-7 sm:py-9 lg:grid-cols-12 lg:gap-12"
        >
          <div className={item.body || item.action ? "lg:col-span-4" : "lg:col-span-12"}>
            <h3 className={cn(labelClass, "flex items-baseline gap-4 text-balance text-text-1")}>
              {numbered ? (
                <span aria-hidden className="tnum shrink-0 font-sans text-base text-accent">
                  {String(index + 1).padStart(2, "0")}
                </span>
              ) : null}
              <span>{item.label}</span>
            </h3>
          </div>
          {item.body || item.action ? (
            <div className="min-w-0 lg:col-span-8">
              {item.body ? <div className="max-w-prose text-base leading-relaxed text-text-2">{item.body}</div> : null}
              {item.action ? <div className="mt-4">{item.action}</div> : null}
            </div>
          ) : null}
        </div>
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* AccordionList                                                              */
/* -------------------------------------------------------------------------- */

/** Native details/summary, styled with a plus that turns into a cross. */
export function AccordionList({
  items,
  className,
}: {
  items: ReadonlyArray<{ question: string; answer: ReactNode }>;
  className?: string;
}) {
  return (
    <div className={cn("border-b border-edge-subtle", className)}>
      {items.map((item) => (
        <details key={item.question} className="group rule">
          <summary className="flex min-h-11 cursor-pointer list-none items-start justify-between gap-6 py-6 font-display text-xl text-text-1 transition-colors hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent sm:text-2xl [&::-webkit-details-marker]:hidden">
            <span>{item.question}</span>
            <span
              aria-hidden
              className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-edge text-text-2 transition-transform duration-[var(--dur-base)] ease-[var(--ease-out)] group-open:rotate-45"
            >
              <Plus className="h-4 w-4" />
            </span>
          </summary>
          <div className="max-w-prose pb-7 pr-14 text-base leading-relaxed text-text-2">{item.answer}</div>
        </details>
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* StickyAction                                                               */
/* -------------------------------------------------------------------------- */

/**
 * Mobile-only action bar. Render it as the last element of a page: it is
 * sticky to the bottom of the screen while the page content scrolls, and
 * comes to rest above the footer instead of covering it.
 */
export function StickyAction({ children, label }: { children: ReactNode; label?: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-30 border-t border-edge bg-raised/95 backdrop-blur sm:hidden">
      <div className="container-wide flex min-h-16 items-center justify-between gap-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        {label ? <div className="min-w-0 text-sm leading-snug text-text-2">{label}</div> : <span />}
        <div className="flex shrink-0 items-center gap-2">{children}</div>
      </div>
    </div>
  );
}

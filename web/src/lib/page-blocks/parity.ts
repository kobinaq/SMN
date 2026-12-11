/**
 * Parity guard for the home and about pages.
 *
 * The code pages carry interactive and richer layouts that the generic blocks do not
 * reproduce. A published CMS page therefore renders through the existing code
 * components only when its blocks are exactly the supported "parity" shapes below;
 * the CMS supplies text, links and images, never layout. Anything else returns null
 * and the caller renders the code page.
 */
import { agencyEnabled } from "@/lib/features";
import {
  homepageAudience, homepageFounder, homepageGrow, homepageHero, homepageOfferings, homepagePartner, homepageValues,
} from "@/lib/pages/home";
import { aboutApproach, aboutAudience, aboutClose, aboutFounder, aboutHero } from "@/lib/pages/about";
import { validateHref } from "./link-validation";
import { presetImage } from "./image-presets";

type Block = { blockType?: string } & Record<string, unknown>;
type Layout = ReadonlyArray<Block> | null | undefined;

export type ImageRef = { src: string; alt: string; unoptimized?: boolean };
export type CtaLink = { label: string; href: string };

export type HomeContent = {
  hero: { eyebrow: string; headline: string; supporting: string; primary: CtaLink; secondary: CtaLink };
  founder: { heading: string; name: string; role: string; cta: CtaLink; paragraphs: readonly string[]; image?: ImageRef };
  offerings: {
    title: string;
    items: ReadonlyArray<{ title: string; meta: string; body: string; audience: string; cta: CtaLink; image?: ImageRef }>;
  };
  audience: { title: string; items: ReadonlyArray<{ title: string; body: string }> };
  values: { title: string; items: ReadonlyArray<{ title: string; body: string }> };
  grow: { kicker: string; body: string; cta: CtaLink };
  partner: { title: string; body: string; agencyBody?: string; cta: CtaLink; agencyCta?: CtaLink };
};

export type AboutContent = {
  hero: { kicker: string; title: string; lede: string; cta: CtaLink; image?: ImageRef };
  founder: { kicker: string; heading: string; name: string; role: string; storyHeading?: string; paragraphs: readonly string[]; image?: ImageRef };
  approach: { title: string; items: ReadonlyArray<{ title: string; body: string }> };
  audience: { title: string; items: readonly string[] };
  close: { title: string; lede: string; cta: CtaLink };
};

const text = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const optText = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

function link(v: unknown): CtaLink | null {
  const o = v as { label?: unknown; href?: unknown } | null | undefined;
  const label = text(o?.label);
  const href = text(o?.href);
  return label && href && validateHref(href) === true ? { label, href } : null;
}

/** An optional link group. Payload returns an empty group as {label: null, href: null}: that is absent, not invalid. */
function optLink(v: unknown): CtaLink | null | undefined {
  const o = v as { label?: unknown; href?: unknown } | null | undefined;
  if (!text(o?.label) && !text(o?.href)) return undefined;
  return link(v);
}

/** Uploaded image first, then the built-in preset, else undefined so the component keeps its code image. */
function image(block: Block): ImageRef | undefined {
  const media = block.image as { url?: unknown; alt?: unknown } | null | undefined;
  if (media && typeof media === "object" && typeof media.url === "string" && media.url) {
    return { src: media.url, alt: typeof media.alt === "string" ? media.alt : "", unoptimized: true };
  }
  const preset = presetImage(typeof block.imagePreset === "string" ? block.imagePreset : null);
  return preset ? { src: preset.url, alt: preset.alt } : undefined;
}

type Node = { type?: string; text?: string; format?: number; tag?: string; listType?: string; children?: Node[] };
type Plain = { kind: "paragraph" | "heading"; text: string } | { kind: "list"; items: string[] };

/** Plain text only: formatted runs, links, images or numbered lists are not parity, so they return null. */
function plainText(node: Node): string | null {
  const kids = node.children ?? [];
  let out = "";
  for (const kid of kids) {
    if (kid.type !== "text" || kid.format) return null;
    out += kid.text ?? "";
  }
  return out.trim();
}

function plainBlocks(data: unknown): Plain[] | null {
  const root = (data as { root?: Node } | null | undefined)?.root;
  if (!root?.children) return null;
  const out: Plain[] = [];
  for (const node of root.children) {
    if (node.type === "paragraph" || node.type === "heading") {
      const value = plainText(node);
      if (value === null) return null;
      if (value) out.push({ kind: node.type, text: value });
    } else if (node.type === "list" && node.listType === "bullet") {
      const items: string[] = [];
      for (const item of node.children ?? []) {
        const value = item.type === "listitem" ? plainText(item) : null;
        if (!value) return null;
        items.push(value);
      }
      out.push({ kind: "list", items });
    } else return null;
  }
  return out;
}

function cards(block: Block, variant: string): Block[] | null {
  if (block.blockType !== "card-grid" || (block.variant ?? "program-types") !== variant) return null;
  const rows = block.cards;
  return Array.isArray(rows) && rows.length > 0 ? (rows as Block[]) : null;
}

function titleBody(rows: Block[]): Array<{ title: string; body: string }> | null {
  const items = rows.map((c) => ({ title: text(c.title), body: text(c.text) }));
  return items.every((i) => i.title && i.body) ? (items as Array<{ title: string; body: string }>) : null;
}

function ctaBand(block: Block) {
  if (block.blockType !== "cta-band") return null;
  const heading = text(block.heading);
  const body = text(block.text);
  const primary = link(block.primary);
  if (!heading || !body || !primary) return null;
  const secondary = optLink(block.secondary);
  if (secondary === null) return null;
  return { heading, body, primary, secondary };
}

export function homeParityContent(layout: Layout): HomeContent | null {
  if (!layout || layout.length !== 7) return null;
  const [hero, founder, offerings, audience, values, grow, partner] = layout;

  if (hero.blockType !== "hero") return null;
  const buttons = Array.isArray(hero.buttons) ? (hero.buttons as Block[]) : [];
  const primary = link(buttons[0]);
  const secondary = link(buttons[1]);
  const headline = text(hero.headline);
  const supporting = text(hero.text);
  const eyebrow = text(hero.eyebrow);
  if (buttons.length !== 2 || !primary || !secondary || !headline || !supporting || !eyebrow) return null;

  if (founder.blockType !== "founder-story") return null;
  const story = plainBlocks(founder.story);
  const paragraphs = story?.every((b) => b.kind === "paragraph") ? story.map((b) => (b as { text: string }).text) : null;
  const fName = text(founder.name);
  const fRole = text(founder.role);
  const fHeading = text(founder.heading);
  const fCta = link(founder.cta);
  if (!paragraphs?.length || !fName || !fRole || !fHeading || !fCta || optText(founder.quote)) return null;

  const offerRows = cards(offerings, "program-types");
  if (!offerRows) return null;
  const offerItems = offerRows.map((c) => ({
    title: text(c.title),
    body: text(c.text),
    cta: link(c.link),
    meta: optText(c.meta),
    audience: optText(c.audience),
    image: image(c),
  }));
  if (!offerItems.every((i) => i.title && i.body && i.cta)) return null;
  const offerTitle = text(offerings.heading);

  const audRows = cards(audience, "audiences");
  const valRows = cards(values, "approaches");
  const audItems = audRows && titleBody(audRows);
  const valItems = valRows && titleBody(valRows);
  const audTitle = text(audience.heading);
  const valTitle = text(values.heading);
  if (!offerTitle || !audItems || !valItems || !audTitle || !valTitle) return null;

  const growBand = ctaBand(grow);
  const partnerBand = ctaBand(partner);
  if (!growBand || growBand.secondary || !partnerBand) return null;
  const [partnerBody, agencyBody, ...rest] = partnerBand.body.split(/\n\n+/);
  if (rest.length) return null;
  if (partnerBand.secondary && !agencyBody) return null;

  return {
    hero: { eyebrow, headline, supporting, primary, secondary },
    founder: { heading: fHeading, name: fName, role: fRole, cta: fCta, paragraphs, image: image(founder) },
    offerings: { title: offerTitle, items: offerItems as HomeContent["offerings"]["items"] },
    audience: { title: audTitle, items: audItems },
    values: { title: valTitle, items: valItems },
    grow: { kicker: growBand.heading, body: growBand.body, cta: growBand.primary },
    partner: {
      title: partnerBand.heading,
      body: partnerBody,
      ...(partnerBand.secondary ? { agencyBody, agencyCta: partnerBand.secondary } : {}),
      cta: partnerBand.primary,
    },
  };
}

export function aboutParityContent(layout: Layout): AboutContent | null {
  if (!layout || layout.length !== 5) return null;
  const [hero, founder, approach, audience, close] = layout;

  if (hero.blockType !== "hero") return null;
  const buttons = Array.isArray(hero.buttons) ? (hero.buttons as Block[]) : [];
  const cta = link(buttons[0]);
  const kicker = text(hero.eyebrow);
  const title = text(hero.headline);
  const lede = text(hero.text);
  if (buttons.length !== 1 || !cta || !kicker || !title || !lede) return null;

  if (founder.blockType !== "founder-story") return null;
  const story = plainBlocks(founder.story);
  if (!story) return null;
  const storyHeading = story[0]?.kind === "heading" ? (story[0] as { text: string }).text : undefined;
  const body = story.slice(storyHeading ? 1 : 0);
  if (!body.length || !body.every((b) => b.kind === "paragraph")) return null;
  const fKicker = text(founder.eyebrow);
  const fHeading = text(founder.heading);
  const fName = text(founder.name);
  const fRole = text(founder.role);
  if (!fKicker || !fHeading || !fName || !fRole || optText(founder.quote) || optLink(founder.cta) !== undefined) return null;

  const rows = cards(approach, "approaches");
  const items = rows && titleBody(rows);
  const approachTitle = text(approach.heading);
  if (!items || !approachTitle) return null;

  if (audience.blockType !== "text-section") return null;
  const list = plainBlocks(audience.body);
  const audTitle = text(audience.heading);
  if (!audTitle || list?.length !== 1 || list[0].kind !== "list") return null;

  const closeBand = ctaBand(close);
  if (!closeBand || closeBand.secondary) return null;

  return {
    hero: { kicker, title, lede, cta, image: image(hero) },
    founder: {
      kicker: fKicker,
      heading: fHeading,
      name: fName,
      role: fRole,
      storyHeading,
      paragraphs: body.map((b) => (b as { text: string }).text),
      image: image(founder),
    },
    approach: { title: approachTitle, items },
    audience: { title: audTitle, items: list[0].items },
    close: { title: closeBand.heading, lede: closeBand.body, cta: closeBand.primary },
  };
}

/** Today's code copy in the same shape the CMS maps onto, so the code page and the CMS page share one component. */
export function defaultHomeContent(): HomeContent {
  return {
    hero: {
      eyebrow: homepageHero.eyebrow,
      headline: homepageHero.headline,
      supporting: homepageHero.supporting,
      primary: { label: homepageHero.primaryCtaLabel, href: homepageHero.primaryCtaHref },
      secondary: { label: homepageHero.secondaryCtaLabel, href: homepageHero.secondaryCtaHref },
    },
    founder: {
      heading: homepageFounder.heading,
      name: homepageFounder.name,
      role: homepageFounder.role,
      cta: { label: homepageFounder.ctaLabel, href: homepageFounder.ctaHref },
      paragraphs: homepageFounder.paragraphs,
    },
    offerings: {
      title: homepageOfferings.title,
      items: homepageOfferings.items.map((i) => ({
        title: i.title, meta: i.meta, body: i.body, audience: i.audience, cta: { label: i.ctaLabel, href: i.href },
      })),
    },
    audience: homepageAudience,
    values: homepageValues,
    grow: { kicker: homepageGrow.kicker, body: homepageGrow.body, cta: { label: homepageGrow.ctaLabel, href: homepageGrow.ctaHref } },
    partner: {
      title: homepagePartner.title,
      body: homepagePartner.body,
      cta: { label: homepagePartner.ctaLabel, href: homepagePartner.ctaHref },
      ...(agencyEnabled
        ? { agencyBody: homepagePartner.agencyBody, agencyCta: { label: homepagePartner.agencyCtaLabel, href: homepagePartner.agencyCtaHref } }
        : {}),
    },
  };
}

export function defaultAboutContent(): AboutContent {
  return {
    hero: { kicker: aboutHero.kicker, title: aboutHero.title, lede: aboutHero.lede, cta: { label: aboutHero.ctaLabel, href: aboutHero.ctaHref } },
    founder: {
      kicker: aboutFounder.kicker, heading: aboutFounder.heading, name: aboutFounder.name, role: aboutFounder.role,
      storyHeading: aboutFounder.storyHeading, paragraphs: aboutFounder.paragraphs,
    },
    approach: { title: aboutApproach.title, items: aboutApproach.items },
    audience: { title: aboutAudience.title, items: aboutAudience.items },
    close: { title: aboutClose.title, lede: aboutClose.lede, cta: { label: aboutClose.ctaLabel, href: aboutClose.ctaHref } },
  };
}

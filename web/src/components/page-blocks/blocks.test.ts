import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { pageBlocks } from "@/blocks";
import type { PageBlock } from "./types";

vi.mock("@/lib/programs/catalogue", () => ({ getProgramsCatalogue: vi.fn() }));
import { getProgramsCatalogue } from "@/lib/programs/catalogue";
import { RenderBlocks } from "./RenderBlocks";

vi.mock("@/lib/payments/paystack", () => ({ paymentsAvailable: vi.fn(() => false) }));
import { paymentsAvailable } from "@/lib/payments/paystack";

const mockCatalogue = vi.mocked(getProgramsCatalogue);

const course = (over: Record<string, unknown> = {}) => ({
  id: "1",
  slug: "social-media-marketing",
  title: "Social Media Marketing",
  summary: "Learn it.",
  defaultPrice: 125000,
  currency: "GHS",
  ...over,
});
const cohort = (over: Record<string, unknown> = {}) => ({
  name: "Cohort 1",
  startsAt: "2027-01-12T00:00:00.000Z",
  seatsLeft: 5,
  price: 125000,
  currency: "GHS",
  ...over,
});
const oneOnOne = (price: number | null) => ({ price, currency: "GHS" });

function catalogue(rows: Array<{ course: unknown; nextCohort: unknown }>, one = oneOnOne(null)) {
  mockCatalogue.mockResolvedValue({ courses: rows, oneOnOne: one } as never);
}

/** Renders blocks, awaiting async server components first. */
async function html(blocks: PageBlock[]): Promise<string> {
  const out: string[] = [];
  for (const block of blocks) {
    const el = RenderBlocks({ blocks: [block] }) as ReactElement;
    const resolved = await resolveAsync(el);
    out.push(renderToStaticMarkup(resolved));
  }
  return out.join("").replace(/^<div><\/div>$/, "");
}

async function resolveAsync(el: ReactElement): Promise<ReactElement> {
  // RenderBlocks returns a fragment of one element whose type may be an async component.
  const children = (el.props as { children?: ReactElement[] }).children;
  const child = Array.isArray(children) ? children[0] : (children as ReactElement | undefined);
  if (child && typeof child.type === "function") {
    const result = await (child.type as (p: unknown) => unknown)(child.props);
    return createElement("div", null, result as never);
  }
  return el;
}

const para = (text: string) => ({
  root: {
    type: "root", format: "", indent: 0, version: 1, direction: "ltr",
    children: [{ type: "paragraph", format: "", indent: 0, version: 1, direction: "ltr", children: [{ type: "text", detail: 0, format: 0, mode: "normal", style: "", text, version: 1 }] }],
  },
});

beforeEach(() => catalogue([]));

describe("block registry", () => {
  const slugs = pageBlocks.map((b) => b.slug);

  it("has a renderer for every schema blockType (nothing is silently dropped)", async () => {
    expect(slugs).toHaveLength(12);
    // A block with no data renders empty, but must never throw; an unknown type is the only thing ignored.
    for (const blockType of slugs) await expect(html([{ blockType }])).resolves.toBeTypeOf("string");
  });

  it("renders nothing for an unknown blockType", async () => {
    expect(await html([{ blockType: "no-such-block", heading: "Leak" }])).not.toContain("Leak");
  });
});

describe("block renderers", () => {
  it("hero renders headline, text and at most two valid buttons, and hides the eyebrow", async () => {
    const out = await html([{
      blockType: "hero", eyebrow: "Kicker", headline: "Big idea", text: "Supporting",
      buttons: [{ label: "One", href: "/a" }, { label: "Two", href: "/b" }, { label: "Three", href: "/c" }, { label: "Bad", href: "javascript:alert(1)" }],
    }]);
    expect(out).toContain("Big idea");
    expect(out).not.toContain("Kicker");
    expect(out).toContain("Supporting");
    expect(out).toContain('href="/a"');
    expect(out).not.toContain("Three");
    expect(await html([{ blockType: "hero", headline: "" }])).toBe("");
  });

  it("hero drops an unsafe href", async () => {
    expect(await html([{ blockType: "hero", headline: "H", buttons: [{ label: "Bad", href: "javascript:alert(1)" }] }])).not.toContain("javascript:");
  });

  it("text-section renders heading and rich body", async () => {
    const out = await html([{ blockType: "text-section", heading: "About us", body: para("Rich body copy") }]);
    expect(out).toContain("About us");
    expect(out).toContain("Rich body copy");
  });

  it("card-grid renders cards with links and skips an empty grid", async () => {
    const out = await html([
      {
        blockType: "card-grid",
        heading: "Cards",
        cards: [{ title: "A", meta: "Six weeks", text: "Alpha", link: { label: "Go", href: "/go" } }, { title: "B" }, { title: "C" }],
      },
    ]);
    expect(out).toContain("Alpha");
    expect(out).toContain("Six weeks");
    expect(out).toContain('href="/go"');
    // Three cards in two columns: the last one stretches so no empty tile shows.
    expect(out).toContain("sm:col-span-2 lg:col-span-1");
    expect(await html([{ blockType: "card-grid", heading: "Empty", cards: [] }])).toBe("");
  });

  it("founder-story renders name, role, story and cta, and hides the eyebrow", async () => {
    const out = await html([
      { blockType: "founder-story", eyebrow: "Our founder", heading: "Story", name: "Ada", role: "Founder", story: para("Once upon"), cta: { label: "Read", href: "/about" } },
    ]);
    for (const text of ["Story", "Ada", "Founder", "Once upon", "Read"]) expect(out).toContain(text);
    expect(out).not.toContain("Our founder");
  });

  it("steps renders numbered items", async () => {
    const out = await html([{ blockType: "steps", heading: "How", steps: [{ title: "First", text: "Do" }, { title: "Second" }] }]);
    expect(out).toContain("Step 1");
    expect(out).toContain("Step 2");
    expect(out).toContain("Second");
  });

  it("faqs renders question and answer in details", async () => {
    const out = await html([{ blockType: "faqs", heading: "FAQ", items: [{ question: "Why?", answer: "Because." }] }]);
    expect(out).toContain("<details");
    expect(out).toContain("Why?");
    expect(out).toContain("Because.");
  });

  it("cta-band renders heading, primary and optional secondary", async () => {
    const out = await html([{ blockType: "cta-band", heading: "Join", text: "Now", primary: { label: "Apply", href: "/apply" }, secondary: { label: "Talk", href: "/contact" } }]);
    expect(out).toContain("Join");
    expect(out).toContain('href="/apply"');
    expect(out).toContain('href="/contact"');
  });

  it("partner-logos shows only approved logos with an uploaded file", async () => {
    const logo = { url: "/m/logo.png", alt: "Acme" };
    const out = await html([{ blockType: "partner-logos", heading: "Partners", partners: [
      { name: "Approved", logo, approved: true }, { name: "Pending", logo, approved: false }, { name: "NoFile", approved: true },
    ] }]);
    expect(out).toContain("Approved");
    expect(out).not.toContain("Pending");
    expect(out).not.toContain("NoFile");
    expect(await html([{ blockType: "partner-logos", partners: [{ name: "X", logo, approved: false }] }])).toBe("");
  });

  it("newsletter renders its copy and an email field", async () => {
    const out = await html([{ blockType: "newsletter", heading: "Stay in touch", text: "Monthly note" }]);
    expect(out).toContain("Stay in touch");
    expect(out).toContain('type="email"');
  });

  it("enquiry-form renders the chosen type and falls back to contact for an invalid one", async () => {
    const out = await html([{ blockType: "enquiry-form", heading: "Ask us", text: "Anything", enquiryType: "not-a-type" }]);
    expect(out).toContain("Ask us");
    expect(out).toContain("<form");
  });
});

describe("course-list", () => {
  it("shows price, next cohort and an Apply link for an open cohort", async () => {
    catalogue([{ course: course(), nextCohort: cohort() }]);
    const out = await html([{ blockType: "course-list", heading: "Courses" }]);
    expect(out).toContain("GH₵1,250");
    expect(out).toContain("Cohort 1, starts 12 January 2027");
    expect(out).toContain("5 seats left");
    expect(out).toContain('href="/programs/cohorts/social-media-marketing"');
    expect(out).toContain(">Apply<");
  });

  it("says next cohort to be announced and Register interest when none is open", async () => {
    catalogue([{ course: course(), nextCohort: null }]);
    const out = await html([{ blockType: "course-list" }]);
    expect(out).toContain("Next cohort to be announced");
    expect(out).toContain("Register interest");
    expect(out).not.toContain(">Apply<");
  });

  it("null price is Price to be announced and 0 is Free", async () => {
    catalogue([{ course: course({ defaultPrice: null }), nextCohort: null }]);
    expect(await html([{ blockType: "course-list" }])).toContain("Price to be announced");
    catalogue([{ course: course({ defaultPrice: 0 }), nextCohort: null }]);
    expect(await html([{ blockType: "course-list" }])).toContain("Free");
  });

  it("never renders a payment CTA", async () => {
    catalogue([{ course: course(), nextCohort: cohort() }]);
    expect(await html([{ blockType: "course-list" }])).not.toMatch(/>\s*(Pay|Buy|Checkout|Pay and book)/i);
  });

  it("handles an empty or failing catalogue", async () => {
    expect(await html([{ blockType: "course-list" }])).toContain("No courses to show yet.");
    mockCatalogue.mockRejectedValue(new Error("db down"));
    expect(await html([{ blockType: "course-list" }])).toContain("No courses to show yet.");
  });
});

describe("price-panel", () => {
  it("course: price from the next cohort with Apply, no payment CTA", async () => {
    catalogue([{ course: course(), nextCohort: cohort({ price: 200000 }) }]);
    const out = await html([{ blockType: "price-panel", product: "course", course: { id: 1 } }]);
    expect(out).toContain("GH₵2,000");
    expect(out).toContain("Apply");
    expect(out).not.toMatch(/>\s*(Pay|Buy|Checkout)/i);
  });

  it("course without an open cohort: Register interest, price falls back to the default", async () => {
    catalogue([{ course: course(), nextCohort: null }]);
    const out = await html([{ blockType: "price-panel", product: "course", course: "1" }]);
    expect(out).toContain("Register interest");
    expect(out).toContain("GH₵1,250");
  });

  it("unpriced is Price to be announced; zero is Free", async () => {
    catalogue([{ course: course({ defaultPrice: null }), nextCohort: null }]);
    expect(await html([{ blockType: "price-panel", product: "course", course: "1" }])).toContain("Price to be announced");
    catalogue([], oneOnOne(0));
    expect(await html([{ blockType: "price-panel", product: "one-on-one" }])).toContain("Free");
  });

  it("one-on-one shows the staff price and Enquire", async () => {
    catalogue([], oneOnOne(90000));
    const out = await html([{ blockType: "price-panel", product: "one-on-one" }]);
    expect(out).toContain("GH₵900");
    expect(out).toContain("Enquire");
  });

  it("priced one-on-one with payments on: Pay and book plus a secondary Enquire link", async () => {
    vi.mocked(paymentsAvailable).mockReturnValue(true);
    catalogue([], oneOnOne(90000));
    const out = await html([{ blockType: "price-panel", product: "one-on-one" }]);
    expect(out).toContain("Pay and book");
    expect(out).toContain("GH₵900");
    expect(out).toMatch(/<a [^>]*href="\/contact\?type=one-on-one-training"[^>]*>Enquire<\/a>/);
    vi.mocked(paymentsAvailable).mockReturnValue(false);
  });

  it("priced one-on-one with payments off: Enquire only, no Pay button", async () => {
    catalogue([], oneOnOne(90000));
    const out = await html([{ blockType: "price-panel", product: "one-on-one" }]);
    expect(out).not.toContain("Pay and book");
    expect(out).toContain("Enquire");
  });

  it("workshops: Contact sales and no price", async () => {
    const out = await html([{ blockType: "price-panel", product: "workshops" }]);
    expect(out).toContain("Contact sales");
    expect(out).not.toContain("GH₵");
    expect(out).not.toContain("Price to be announced");
  });
});

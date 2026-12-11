import { describe, expect, it } from "vitest";
import { buildAboutPage, buildHomePage } from "@/lib/cms-import/page-import";
import { aboutParityContent, defaultAboutContent, defaultHomeContent, homeParityContent } from "./parity";

/** Preset images resolve to the same files the components default to, so compare copy only. */
const withoutImages = (v: unknown) => JSON.parse(JSON.stringify(v, (k, x) => (k === "image" ? undefined : x)));
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

/** What Payload returns for the imported docs: ids, nulls for unset fields and empty link groups. */
function asPayloadReturns(layout: Array<Record<string, unknown>>) {
  const nulls = { eyebrow: null, quote: null, image: null, blockName: null };
  return layout.map((block, i) => {
    const out: Record<string, unknown> = { id: `b${i}`, ...nulls, ...clone(block) };
    if (block.blockType === "cta-band" && !block.secondary) out.secondary = { label: null, href: null };
    if (block.blockType === "founder-story" && !block.cta) out.cta = { label: null, href: null };
    if (block.blockType === "card-grid") {
      out.cards = (block.cards as Array<Record<string, unknown>>).map((c, j) => ({
        id: `c${j}`, meta: null, audience: null, image: null, imagePreset: null, link: { label: null, href: null }, ...c,
      }));
    }
    return out;
  });
}

describe("home parity", () => {
  it("accepts the documents as Payload returns them (nulls and empty link groups)", () => {
    expect(homeParityContent(asPayloadReturns(buildHomePage().layout))).not.toBeNull();
    expect(homeParityContent(asPayloadReturns(buildHomePage({ agencyEnabled: true }).layout))?.partner.agencyCta).toBeTruthy();
    expect(aboutParityContent(asPayloadReturns(buildAboutPage().layout))).not.toBeNull();
  });

  it("the imported home page maps back to exactly the code copy", () => {
    expect(withoutImages(homeParityContent(buildHomePage().layout))).toEqual(withoutImages(defaultHomeContent()));
  });

  it("with the agency on, the partner band carries the agency copy and link", () => {
    const content = homeParityContent(buildHomePage({ agencyEnabled: true }).layout);
    expect(content?.partner.agencyBody).toBeTruthy();
    expect(content?.partner.agencyCta?.href).toBe("/agency");
  });

  it("editor text changes flow through", () => {
    const layout = clone(buildHomePage().layout);
    layout[0].headline = "A new headline.";
    (layout[2].cards as Array<Record<string, unknown>>)[0].title = "Renamed";
    const content = homeParityContent(layout);
    expect(content?.hero.headline).toBe("A new headline.");
    expect(content?.offerings.items[0].title).toBe("Renamed");
  });

  it("falls back to the code page for anything that is not a parity variant", () => {
    const base = buildHomePage().layout;
    expect(homeParityContent(null)).toBeNull();
    expect(homeParityContent(base.slice(1))).toBeNull(); // block removed
    expect(homeParityContent([base[1], base[0], ...base.slice(2)])).toBeNull(); // reordered
    expect(homeParityContent([...base, { blockType: "faqs", items: [] }])).toBeNull(); // extra block
    const wrongVariant = clone(base);
    wrongVariant[3].variant = "approaches";
    expect(homeParityContent(wrongVariant)).toBeNull();
    const oneButton = clone(base);
    (oneButton[0].buttons as unknown[]).pop();
    expect(homeParityContent(oneButton)).toBeNull();
    const badLink = clone(base);
    (badLink[0].buttons as Array<{ href: string }>)[0].href = "javascript:alert(1)";
    expect(homeParityContent(badLink)).toBeNull();
  });
});

describe("about parity", () => {
  it("the imported about page maps back to exactly the code copy", () => {
    expect(withoutImages(aboutParityContent(buildAboutPage().layout))).toEqual(withoutImages(defaultAboutContent()));
  });

  it("rejects rich formatting, extra blocks and wrong shapes", () => {
    const base = buildAboutPage().layout;
    expect(aboutParityContent([...base, base[4]])).toBeNull();
    const bold = clone(base);
    ((bold[1].story as { root: { children: Array<{ children: Array<{ format: number }> }> } }).root.children[1].children[0]).format = 1;
    expect(aboutParityContent(bold)).toBeNull();
    const twoButtons = clone(base);
    (twoButtons[0].buttons as unknown[]).push({ label: "x", href: "/x" });
    expect(aboutParityContent(twoButtons)).toBeNull();
  });
});

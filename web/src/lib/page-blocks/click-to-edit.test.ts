import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RenderBlocks } from "@/components/page-blocks/RenderBlocks";
import {
  C2E_SOURCE,
  adminFieldId,
  adminRowId,
  blockFieldPath,
  blockLabel,
  isTrustedMessage,
  isValidFieldPath,
} from "./click-to-edit";

describe("click-to-edit contract", () => {
  it("builds block paths under the layout array", () => {
    expect(blockFieldPath(2)).toBe("layout.2");
    expect(adminFieldId("layout.0.buttons.1.label")).toBe("field-layout__0__buttons__1__label");
    expect(adminRowId(3)).toBe("layout-row-3");
  });

  it("accepts only layout field paths", () => {
    expect(isValidFieldPath("layout.0")).toBe(true);
    expect(isValidFieldPath("layout.2.items.1.body")).toBe(true);
    for (const bad of ["", "title", "layout", "layout.x", "layout.0..a", "layout.0.<script>", "users.0", 5, null]) {
      expect(isValidFieldPath(bad)).toBe(false);
    }
  });

  it("trusts only same-origin messages that carry our source tag", () => {
    const origin = "https://site.test";
    expect(isTrustedMessage({ origin, data: { source: C2E_SOURCE } }, origin)).toBe(true);
    expect(isTrustedMessage({ origin: "https://evil.test", data: { source: C2E_SOURCE } }, origin)).toBe(false);
    expect(isTrustedMessage({ origin, data: { source: "other" } }, origin)).toBe(false);
    expect(isTrustedMessage({ origin, data: null }, origin)).toBe(false);
  });

  it("labels blocks from their slug", () => {
    expect(blockLabel("card-grid")).toBe("Card grid");
  });
});

describe("RenderBlocks editable wrapper", () => {
  const blocks = [
    { blockType: "steps", id: "a", heading: "How it works", steps: [{ title: "One", text: "First" }] },
    { blockType: "steps", id: "b", heading: "Again", steps: [{ title: "Two", text: "Second" }] },
  ];

  it("adds block attributes only when editable", () => {
    const html = renderToStaticMarkup(RenderBlocks({ blocks, editable: true }));
    expect(html).toContain('data-block-index="0"');
    expect(html).toContain('data-block-index="1"');
    expect(html).toContain('data-block-type="steps"');
    expect(html).toContain('data-field-path="layout.1"');
  });

  it("renders no overlay markup for public pages", () => {
    const html = renderToStaticMarkup(RenderBlocks({ blocks }));
    expect(html).not.toMatch(/data-block-|data-field-path|data-c2e/);
    expect(html).toContain("How it works");
  });
});

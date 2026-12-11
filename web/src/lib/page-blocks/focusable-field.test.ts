// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { firstFocusableField } from "./click-to-edit";

function row(html: string): HTMLElement {
  document.body.innerHTML = `<div id="layout-row-0">${html}</div>`;
  return document.getElementById("layout-row-0")!;
}

describe("firstFocusableField", () => {
  it("skips the blockName input and returns the first visible field", () => {
    const r = row(`<input type="text" name="layout.0.blockName" id="field-layout__0__blockName"><input id="a" name="layout.0.heading"><input id="b">`);
    expect(firstFocusableField(r)?.id).toBe("a");
  });
  it("skips hidden, disabled, readonly and collapsed inputs", () => {
    const r = row(`<input type="hidden" id="h"><input disabled id="d"><input readonly id="ro">
      <div class="collapsible--collapsed"><input id="c"></div><div hidden><input id="hh"></div>
      <textarea id="t"></textarea>`);
    expect(firstFocusableField(r)?.id).toBe("t");
  });
  it("returns null when nothing is editable", () => {
    expect(firstFocusableField(row(`<input name="layout.0.blockName">`))).toBeNull();
  });
});

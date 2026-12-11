import { expect, test } from "@playwright/test";

/**
 * With reduced motion on, nothing on the public pages waits for a fade or a
 * slide: every element the motion code would animate is fully visible and
 * not offset as soon as the page has loaded, before any scroll.
 */
test.use({ contextOptions: { reducedMotion: "reduce" } });

const pages = ["/", "/programs", "/programs/one-on-one", "/programs/specialized-marketing-workshops", "/resources"];
const animated = ".reveal-hidden, [data-section-fade], [data-stagger-item], [data-parallax]";

for (const path of pages) {
  test(`${path} shows its content with no motion under reduced motion`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const hidden = await page.locator(animated).evaluateAll((els) =>
      els
        .map((el) => {
          const style = getComputedStyle(el);
          return {
            selector: `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}.${[...el.classList].slice(0, 3).join(".")}`,
            opacity: Number(style.opacity),
            visibility: style.visibility,
            transform: style.transform,
          };
        })
        .filter((s) => s.opacity < 1 || s.visibility === "hidden" || (s.transform !== "none" && /matrix\(1, 0, 0, 1, 0, (?!0\))/.test(s.transform))),
    );
    expect(hidden, `elements still hidden or offset on ${path}`).toEqual([]);
  });
}

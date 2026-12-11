import { expect, test, type APIRequestContext } from "@playwright/test";
import { requireStaff } from "./auth-credentials";

/**
 * Runs against the CMS-reading server that scripts/run-e2e.mjs starts over the imported, published
 * home and about pages. Skipped when that server is not available (remote runs).
 */
const cmsBase = process.env.PLAYWRIGHT_CMS_BASE_URL;
test.skip(!cmsBase, "Needs PLAYWRIGHT_CMS_BASE_URL (started by scripts/run-e2e.mjs).");
test.use({ baseURL: cmsBase });

test.describe("CMS-rendered home keeps the coded hero", () => {
  test("hero cards render, respond to hover, drag and focus, and the CTAs link", async ({ page }) => {
    await page.goto("/");
    const hero = page.locator("[data-hero]");
    await expect(hero.getByRole("heading", { level: 1 })).toContainText("opportunity-ready");
    await expect(page.locator(".hero-fan img")).toHaveCount(5);
    await expect(hero.getByRole("link", { name: "Explore our programs" })).toHaveAttribute("href", "/programs");
    await expect(hero.getByRole("link", { name: "Discover TSA" })).toHaveAttribute("href", "/about");

    // Cards are draggable and focusable on desktop widths.
    const card = page.locator(".hero-fan [tabindex='0']").nth(2);
    await expect(page.locator(".hero-fan [tabindex='0']")).toHaveCount(5);
    const before = await card.boundingBox();
    expect(before).not.toBeNull();

    await card.hover();
    await expect.poll(async () => (await card.boundingBox())!.width).toBeGreaterThan(before!.width + 4); // whileHover scale

    const start = await card.boundingBox();
    await page.mouse.down();
    await page.mouse.move(start!.x + start!.width / 2 + 60, start!.y + start!.height / 2 + 30, { steps: 8 });
    await page.mouse.up();
    // dragConstraints are zero, so the card springs back; the pointer still engaged it without navigating away.
    await expect(page).toHaveURL(/\/$/);

    await card.focus();
    await expect(card).toBeFocused();
  });

  test("hero is the dark code hero with the cards in the first viewport", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    const stage = page.locator(".hero-stage");
    const box = await stage.boundingBox();
    expect(box!.y).toBeLessThan(800);
    await expect(page.locator("[data-hero]")).toHaveClass(/bg-near-black/);
  });

  test("other home sections keep their code layout (offerings, audience, approach, resources, partners)", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("#learn-offerings a[href^='/programs']")).toHaveCount(3);
    await expect(page.getByRole("heading", { name: "Who we serve" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "The TSA approach" })).toBeVisible();
    await expect(page.locator("[data-parallax-wrap]")).toHaveCount(5);
    await expect(page.getByRole("link", { name: "Explore partnerships" })).toHaveAttribute("href", "/partnerships");
  });

  test("offerings and founder images load on the CMS home and about", async ({ page }) => {
    const loaded = async (selector: string, count: number) => {
      const imgs = page.locator(selector);
      await expect(imgs).toHaveCount(count);
      for (let i = 0; i < count; i++) {
        const img = imgs.nth(i);
        await img.scrollIntoViewIfNeeded();
        await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth)).toBeGreaterThan(0);
      }
    };
    await page.goto("/");
    await loaded("#learn-offerings img", 3);
    await page.goto("/about");
    await expect(page.locator("#founder img").first()).toBeVisible();
    const founderCount = await page.locator("#founder img").count();
    await loaded("#founder img", founderCount);
  });

  test("about keeps the masthead, founder anchor and definition grid", async ({ page }) => {
    await page.goto("/about");
    await expect(page.locator("#founder")).toBeVisible();
    await expect(page.locator("#approach")).toBeVisible();
    await expect(page.locator("#who")).toBeVisible();
  });

  test("an editor's text change shows up in the coded hero", async ({ page }) => {
    const staff = requireStaff();
    const api = page.request;
    const login = await api.post("/api/users/login", { data: { email: staff.email, password: staff.password } });
    expect(login.ok()).toBeTruthy();
    const headers = { Authorization: `JWT ${(await login.json()).token}` };
    const found = await api.get("/api/pages?where[slug][equals]=home&limit=1&depth=0", { headers });
    const body = await found.json();
    expect(found.ok(), JSON.stringify(body)).toBeTruthy();
    const doc = body.docs[0] as { id: number | string; layout: Array<Record<string, unknown>> };
    const original = doc.layout[0].eyebrow as string;
    const marker = "E2E PARITY EDIT";

    const save = (eyebrow: string) =>
      patchHeroEyebrow(api, headers, doc.id, doc.layout.map((b, i) => (i === 0 ? { ...b, eyebrow } : b)));
    try {
      await save(marker);
      await expect
        .poll(async () => (await (await page.request.get("/", { headers: { "cache-control": "no-cache" } })).text()).includes(marker), { timeout: 20_000 })
        .toBe(true);
      await page.goto("/");
      await expect(page.locator("[data-hero]")).toContainText(marker);
      await expect(page.locator(".hero-fan img")).toHaveCount(5);
    } finally {
      await save(original);
    }
  });
});

async function patchHeroEyebrow(api: APIRequestContext, headers: Record<string, string>, id: number | string, layout: unknown[]) {
  const res = await api.patch(`/api/pages/${id}`, { data: { layout, _status: "published" }, headers });
  expect(res.ok(), await res.text()).toBeTruthy();
}

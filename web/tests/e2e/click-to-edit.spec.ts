import { expect, test } from "@playwright/test";
import { requireStaff } from "./auth-credentials";

const OVERLAY_MARKUP = /data-block-index|data-block-type|data-field-path|data-c2e-overlay|smn-click-to-edit/;

test.describe("click-to-edit: public site", () => {
  for (const path of ["/", "/about", "/programs"]) {
    test(`${path} ships no overlay markup or code`, async ({ page, request }) => {
      const html = await (await request.get(path)).text();
      expect(html).not.toMatch(OVERLAY_MARKUP);
      const scripts: string[] = [];
      page.on("response", async (res) => {
        if (res.url().includes("/_next/static/") && res.url().endsWith(".js")) scripts.push(await res.text().catch(() => ""));
      });
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      expect(await page.content()).not.toMatch(OVERLAY_MARKUP);
      for (const js of scripts) expect(js).not.toContain("smn-click-to-edit");
    });
  }

  test("public pages stay unframeable", async ({ request }) => {
    const res = await request.get("/");
    expect(res.headers()["x-frame-options"]).toBe("DENY");
    expect(res.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  });

  test("admin stays unframeable", async ({ request }) => {
    const res = await request.get("/admin", { maxRedirects: 0 });
    expect(res.headers()["x-frame-options"]).toBe("DENY");
    const csp = res.headers()["content-security-policy"];
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("frame-src 'self'");
  });

  test("public pages do not get frame-src 'self'", async ({ request }) => {
    const csp = (await request.get("/")).headers()["content-security-policy"];
    expect(csp).not.toContain("frame-src 'self'");
  });
});

test.describe("click-to-edit: preview routes", () => {
  test("preview routes allow same-origin framing only", async ({ request }) => {
    const res = await request.get("/preview/pages/home");
    expect(res.headers()["x-frame-options"]).toBe("SAMEORIGIN");
    const csp = res.headers()["content-security-policy"];
    expect(csp).toContain("frame-ancestors 'self'");
    expect(csp).not.toContain("frame-ancestors 'none'");
  });

  test("anonymous visitors get a 404 with no block markup", async ({ request }) => {
    const res = await request.get("/preview/pages/home");
    expect(res.status()).toBe(404);
    expect(await res.text()).not.toMatch(OVERLAY_MARKUP);
  });
});

test.describe("click-to-edit: staff in Payload Live Preview", () => {
  test("overlay appears in the preview iframe and a click focuses the block's fields", async ({ page }) => {
    const staff = requireStaff();
    const login = await page.request.post("/api/users/login", { data: { email: staff.email, password: staff.password } });
    expect(login.ok()).toBeTruthy();
    const { token } = await login.json();
    // The Payload login also signs the user in as staff, so the preview route accepts the same cookie.

    const slug = `c2e-${Date.now()}`;
    const created = await page.request.post("/api/pages", {
      data: {
        title: "Click to edit",
        slug,
        _status: "draft",
        layout: [
          { blockType: "steps", heading: "First block", steps: [{ title: "A", text: "a" }] },
          { blockType: "steps", heading: "Second block", steps: [{ title: "B", text: "b" }] },
        ],
      },
      headers: { Authorization: `JWT ${token}` },
    });
    expect(created.ok(), await created.text()).toBeTruthy();
    const id = (await created.json()).doc.id;

    await page.goto(`/admin/collections/pages/${id}`);
    await page.locator("#live-preview-toggler, button[aria-label*='ive preview' i]").first().click();
    const frame = page.frameLocator("iframe").first();
    const second = frame.locator('[data-block-index="1"]');
    await expect(second).toBeVisible({ timeout: 30_000 });
    await second.hover();
    await expect(frame.locator("[data-c2e-overlay]")).toContainText("Steps");
    await second.click();
    await expect(page.locator("#layout-row-1")).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.activeElement?.closest("#layout-row-1") !== null)).toBe(true);
  });
});

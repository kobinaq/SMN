import { expect, test } from "@playwright/test";

test.describe("launch QA fixes", () => {
  test("footer Contact links to /contact", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.locator("footer").getByRole("link", { name: "Contact", exact: true }),
    ).toHaveAttribute("href", "/contact");
  });

  test("apply payment step says the fee will be confirmed", async ({ page }) => {
    await page.goto("/apply");
    await expect(page.getByText("We'll confirm the fee and how to pay.")).toBeVisible();
    await expect(page.getByText(/Pay the confirmed fee/i)).toHaveCount(0);
  });

  test("privacy does not mention Mailchimp and keeps Paystack", async ({ request }) => {
    const res = await request.get("/privacy");
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(html).not.toMatch(/mailchimp/i);
    expect(html).toMatch(/paystack/i);
  });

  test("no page shows the British spelling 'Specialised'", async ({ page }) => {
    for (const path of ["/", "/about", "/programs", "/programs/cohorts", "/programs/one-on-one", "/programs/specialized-marketing-workshops", "/resources", "/partnerships", "/contact", "/apply", "/privacy", "/terms"]) {
      await page.goto(path);
      const text = await page.locator("body").innerText();
      expect(text, path).not.toMatch(/specialised/i);
    }
  });

  for (const path of ["/login", "/forgot-password", "/staff/login", "/staff/forgot-password"]) {
    test(`empty submit shows an error: ${path}`, async ({ page }) => {
      await page.goto(path);
      await page.locator('form button[type="submit"]').click();
      await expect(page.getByText("Enter your email.").first()).toBeVisible();
      if (!path.includes("forgot")) {
        await expect(page.getByText("Enter your password.").first()).toBeVisible();
      }
    });
  }

  test("empty /apply submit shows an error on each required field", async ({ page }) => {
    await page.goto("/apply");
    const submit = page.locator("main form button[type='submit']");
    await expect(submit).toBeEnabled();
    await submit.click();
    for (const message of [
      "Enter your full name.",
      "Enter your email.",
      "Enter a WhatsApp or phone number.",
      "Enter your city or country.",
      "Enter your current role.",
      "Select an experience level.",
      "Tell us what you want from this cohort.",
    ]) {
      await expect(page.getByText(message, { exact: true }), message).toBeVisible();
    }
  });

  test("empty /resources sections show an intentional empty state", async ({ page }) => {
    await page.goto("/resources");
    const articles = page.locator("#articles");
    if ((await articles.locator("li").count()) === 0) {
      await expect(page.getByText("Articles are on the way")).toBeVisible();
    }
    const tools = page.locator("#tools");
    if ((await tools.locator("li").count()) === 0) {
      await expect(page.getByText("Tools are on the way")).toBeVisible();
    }
  });
});

import { expect, type Page, test } from "@playwright/test";
import { requireMember } from "./auth-credentials";

const LESSON_VIDEO =
  "/app/learning/courses/demo-content-strategy/lessons/demo-strategy-before-calendar";

async function loginMember(page: Page) {
  const member = requireMember();
  await page.goto("/login");
  await page.getByPlaceholder("Email").fill(member.email);
  await page.getByPlaceholder("Password").fill(member.password);
  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().includes("/api/member-auth/login") &&
        response.request().method() === "POST" &&
        response.ok(),
      { timeout: 30_000 },
    ),
    page.getByRole("button", { name: /sign in/i }).click(),
  ]);
  await expect(page).toHaveURL(/\/app/, { timeout: 20_000 });
}

test.describe("learner area", () => {
  test("member home lists the member's programs", async ({ page }) => {
    await loginMember(page);
    await page.goto("/app");
    await expect(page.getByRole("heading", { level: 1, name: "My programs" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Demo Marketing Cohort" })).toBeVisible();
    await expect(page.getByRole("navigation").getByRole("link", { name: "My programs" }).first()).toBeVisible();
  });

  test("data saver holds back the lesson video until asked", async ({ page }) => {
    await loginMember(page);
    await page.goto(LESSON_VIDEO);
    const saver = page.getByRole("switch", { name: "Data saver" });
    if ((await saver.getAttribute("aria-checked")) !== "true") await saver.click();
    await expect(saver).toHaveAttribute("aria-checked", "true");
    // The choice is kept in a cookie, so the server holds the video back too.
    await page.reload();
    await expect(page.getByRole("switch", { name: "Data saver" })).toHaveAttribute("aria-checked", "true");
    await expect(page.locator("iframe[src*='youtube']")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Read the transcript" })).toHaveAttribute("href", "#transcript");
    await expect(page.locator("#transcript")).toContainText("Transcript");
    await page.getByRole("button", { name: "Load video" }).click();
    await expect(page.locator("iframe[src*='youtube']")).toHaveCount(1);
    await page.getByRole("switch", { name: "Data saver" }).click();
    await expect(page.getByRole("switch", { name: "Data saver" })).toHaveAttribute("aria-checked", "false");
  });

  test("certificates link to the public check page", async ({ page }) => {
    await loginMember(page);
    await page.goto("/app/certificates");
    await expect(page.getByRole("heading", { level: 1, name: "Certificates" })).toBeVisible();
    // The staff workflow spec may reissue the demo certificate first, so the
    // code is read from the page rather than assumed.
    const verify = page.getByRole("link", { name: "Open check page" }).first();
    await expect(verify).toHaveAttribute("href", /^\/verify\/[^/]+$/);
    const href = (await verify.getAttribute("href")) as string;
    await page.goto(href);
    await expect(page.locator("article [role=status]")).toContainText(/Valid|Revoked/);
    await expect(page.getByText("Issued by")).toBeVisible();
    await expect(page.getByRole("main")).not.toContainText("@smn.example");
  });
});

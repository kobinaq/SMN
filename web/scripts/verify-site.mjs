/**
 * End-to-end verification of the public marketing site against a running dev
 * server.
 *
 *   npm run seed:demo && npm run dev      # terminal 1
 *   npm run verify:site                   # terminal 2
 *
 * Walks every public page at desktop and mobile widths (status, a single
 * <html>, no horizontal overflow, a real <h1>), checks that every retired URL
 * from the consolidation still resolves, and checks that both navigation
 * menus no longer offer the retired mentor and jobs links. Collects console
 * errors throughout.
 */
import { chromium } from "playwright";
const base = process.env.BASE_URL || "http://localhost:3000";
const paths = [
  "/", "/about", "/programs", "/programs/cohorts", "/programs/one-on-one",
  "/programs/specialized-marketing-workshops", "/resources", "/partnerships", "/agency",
  "/apply", "/events", "/contact", "/privacy", "/terms",
  "/login", "/signup", "/this-page-does-not-exist",
];
const redirects = [
  ["/learn", "/programs"],
  ["/academy", "/programs"],
  ["/grow", "/resources"],
  ["/insights", "/resources"],
  ["/community", "/resources"],
  ["/partner", "/partnerships"],
  ["/employers", "/partnerships"],
  ["/employers/post-a-job", "/partnerships"],
  ["/experience", "/programs"],
  ["/simulations", "/programs"],
  ["/careers", "/about"],
  ["/careers/jobs", "/about"],
  ["/connect", "/about"],
  ["/connect/mentors", "/about"],
  ["/mentors", "/about"],
  ["/mentorship", "/about"],
  ["/mentorship/become-a-mentor", "/about"],
  ["/u/some-member", "/about"],
  ["/stories", "/about"],
  ["/learn/cohort", "/programs/cohorts/social-media-marketing"],
];
const browser = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium" });
const results = [];
const errors = [];
const check = (label, ok, extra = "") => {
  results.push(ok);
  console.log(`  ${ok ? "PASS" : "FAIL"}  ${label}${extra ? ` — ${extra}` : ""}`);
};

for (const [width, tag] of [[1440, "desktop"], [390, "mobile"]]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  page.on("console", (m) => {
    // The 404 route legitimately answers 404; that network log is not a defect.
    if (m.type() === "error" && !m.text().includes("status of 404")) {
      errors.push(`[${tag}] ${m.text().slice(0, 160)}`);
    }
  });
  page.on("pageerror", (e) => errors.push(`[${tag}] ${String(e).slice(0, 160)}`));
  console.log(`\n== ${tag.toUpperCase()} (${width}px) ==`);
  for (const path of paths) {
    const res = await page.goto(`${base}${path}`, { waitUntil: "networkidle", timeout: 60000 }).catch(() => null);
    const status = res?.status() ?? 0;
    const expect404 = path.includes("does-not-exist");
    const htmlCount = await page.locator("html").count();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const heading = await page.locator("h1").first().textContent().catch(() => null);
    // A 404 page correctly answers 404; everything else must answer 200.
    check(`${path}`, status === (expect404 ? 404 : 200) && htmlCount === 1 && overflow <= 1 && Boolean(heading?.trim()),
      `${status} · h1:${(heading || "").trim().slice(0, 34) || "—"} · overflow:${overflow}`);
  }
  await page.close();
}

console.log("\n== REDIRECTS ==");
const page = await browser.newPage();
for (const [from, expected] of redirects) {
  const res = await page.goto(`${base}${from}`, { waitUntil: "domcontentloaded", timeout: 30000 }).catch(() => null);
  const url = page.url().replace(base, "");
  check(`${from} -> ${expected}`, res?.status() === 200 && url.startsWith(expected.split("?")[0].split("#")[0]), url);
}

console.log("\n== INTERACTIONS ==");
await page.setViewportSize({ width: 1440, height: 900 });
// header nav: retired mentor and jobs links stay gone
await page.goto(`${base}/`, { waitUntil: "networkidle" });
const primary = page.getByRole("navigation", { name: "Primary" });
check("header has no Mentors link", (await primary.getByRole("link", { name: "Mentors", exact: true }).count()) === 0);
check("header has no Jobs link", (await primary.getByRole("link", { name: "Jobs", exact: true }).count()) === 0);

// mobile menu
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(`${base}/`, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Open menu" }).click();
await page.waitForTimeout(400);
check("mobile menu has no Mentors link", (await page.getByRole("link", { name: "Mentors", exact: true }).count()) === 0);

console.log(`\n${results.filter(Boolean).length}/${results.length} checks passed`);
console.log(`console errors: ${errors.length}`);
for (const e of [...new Set(errors)].slice(0, 10)) console.log("   " + e);
await browser.close();
process.exit(results.every(Boolean) && errors.length === 0 ? 0 : 1);

import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { footerMore } from "@/lib/pages/chrome";

const read = (file: string) => readFileSync(path.resolve(__dirname, file), "utf8");

describe("launch QA fixes", () => {
  it("points the footer Contact link at /contact", () => {
    expect(footerMore.find((link) => link.label === "Contact")?.href).toBe("/contact");
  });

  it("keeps /apply out of the sitemap and noindexes it", () => {
    const sitemap = read("../app/sitemap.ts");
    const routes = sitemap.slice(sitemap.indexOf("const staticRoutes"), sitemap.indexOf("];", sitemap.indexOf("const staticRoutes")));
    expect(routes).not.toContain("/apply");
    expect(sitemap).not.toMatch(/\? \["\/apply"\]/);
    expect(read("../app/(site)/apply/page.tsx")).toMatch(/robots: \{ index: false, follow: false \}/);
  });

  it("removes Mailchimp from the privacy page and keeps Paystack", () => {
    const privacy = read("../app/(site)/privacy/page.tsx");
    expect(privacy).not.toMatch(/mailchimp/i);
    expect(privacy).toMatch(/paystack/i);
  });

  it("uses the confirmed-fee wording on /apply", () => {
    const apply = read("../app/(site)/apply/page.tsx");
    expect(apply).toContain("We'll confirm the fee and how to pay.");
    expect(apply).not.toMatch(/Pay the confirmed fee/);
  });
});

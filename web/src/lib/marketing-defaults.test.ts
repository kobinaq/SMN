import { describe, expect, it } from "vitest";
import { cohortStartLabel } from "@/lib/cohort-copy";
import { cta } from "@/lib/cta";
import { normalizeSiteUrl, site, nav } from "@/lib/site";
import { courses, excerptStoryQuote, homepageHeadlineLines, stories } from "@/lib/content";
import { homepageOfferings } from "@/lib/pages/home";

describe("marketing defaults", () => {
  it("trims the public site URL", () => {
    expect(normalizeSiteUrl(" https://example.com/ ")).toBe("https://example.com");
    expect(normalizeSiteUrl("https://example.com///")).toBe("https://example.com");
  });

  it("withholds unconfirmed cohort pricing", () => {
    expect(site.cohort.priceConfirmed).toBe(false);
    expect(site.cohort.priceLabel.toLowerCase()).toContain("contact tsa");
    expect(site.cohort.priceLabel).not.toMatch(/250,?000/);
  });

  it("withholds unconfirmed course seed prices", () => {
    for (const course of courses) {
      expect(course.price).not.toMatch(/45,?000|38,?000|42,?000/);
      expect(course.price.toLowerCase()).toMatch(/checkout|contact|price/);
    }
  });

  it("does not ship seed testimonials as public fallbacks", () => {
    expect(stories).toEqual([]);
  });

  it("shortens homepage story quotes without changing the full quote", () => {
    const full =
      "TSA gave me a way to talk about my work that finally made sense to clients, and the community kept me shipping when I would have stalled.";
    const excerpt = excerptStoryQuote(full, 80);
    expect(excerpt.length).toBeLessThan(full.length);
    expect(excerpt.endsWith("…")).toBe(true);
    expect(excerptStoryQuote("Short quote.")).toBe("Short quote.");
  });

  it("keeps apply / learn / connect CTAs distinct", () => {
    expect(cta.applyCohort.href).toBe("/programs/cohorts/social-media-marketing");
    expect(cta).not.toHaveProperty("buyCourse");
    expect(cta.memberSignIn.href).toBe("/login");
    expect(cta.joinTsa.href).toBe("/signup");
    expect(cta.joinCommunity.href).toBe("/resources#subscribe");
    expect(cta.joinCommunity.label).toBe("Join the community");
    expect(cta).not.toHaveProperty("hireTalent");
    expect(cta).not.toHaveProperty("viewMentors");
    expect(cta.contact.href).toBe("/partnerships");
    expect(cta.explorePrograms.label).toBe("Explore our programs");
    expect(cta.explorePrograms.href).toBe("/programs");
    expect(cta.viewCohort.href).toBe("/programs/cohorts/social-media-marketing");
  });

  it("uses the website document home CTAs and withholds cohort dates", () => {
    expect(site.cohort.duration).toBe("4 weeks");
    expect(site.cohort.startDate).toBe("");
    expect(cohortStartLabel(site.cohort.startDate).toLowerCase()).toContain("coming soon");
    expect(site.homepage.primaryCtaLabel).toBe("Explore our programs");
    expect(site.homepage.primaryCtaHref).toBe("/programs");
    expect(site.homepage.secondaryCtaLabel).toBe("Discover TSA");
    expect(site.homepage.secondaryCtaHref).toBe("/about");
  });

  it("exposes the v2 navigation and hides Agency unless the flag is on", () => {
    expect(nav.map((item) => item.label).slice(0, 5)).toEqual([
      "Home",
      "About",
      "Programs",
      "Resources",
      "Partnerships",
    ]);
    expect(nav.find((item) => item.label === "Programs")?.href).toBe("/programs");
    expect(nav.find((item) => item.label === "Resources")?.href).toBe("/resources");
    expect(nav.find((item) => item.label === "Partnerships")?.href).toBe("/partnerships");
    expect(nav.some((item) => item.label === "Agency")).toBe(
      process.env.NEXT_PUBLIC_AGENCY_ENABLED === "true",
    );
  });

  it("points homepage offerings at the three program pages", () => {
    expect(homepageHeadlineLines(site.homepage.headline)[0]).toContain("opportunity-ready");
    expect(homepageOfferings.items.map((item) => item.href)).toEqual([
      "/programs/cohorts/social-media-marketing",
      "/programs/one-on-one",
      "/programs/specialized-marketing-workshops",
    ]);
  });
});

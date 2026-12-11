import { describe, expect, it } from "vitest";
import { publicRedirects, redirectPath, retiredAppRedirects } from "@/lib/public-redirects";

const sources = new Set<string>(publicRedirects.map((rule) => rule.source));

describe("public redirects", () => {
  it("sends old hubs to final pages without chaining", () => {
    for (const rule of publicRedirects) {
      expect(sources.has(redirectPath(rule.destination)), rule.source).toBe(false);
    }
  });

  it("does not redirect pages that are still routes", () => {
    for (const path of [
      "/programs",
      "/resources",
      "/about",
      "/partnerships",
      "/agency",
      "/contact",
      "/events",
      "/apply",
      "/login",
      "/signup",
      "/programs/cohorts",
      "/programs/cohorts/social-media-marketing",
      "/programs/one-on-one",
      "/programs/specialized-marketing-workshops",
    ]) {
      expect(sources.has(path)).toBe(false);
    }
  });

  it("flips Learn and Grow onto Programs and Resources", () => {
    expect(publicRedirects.find((rule) => rule.source === "/learn")?.destination).toBe("/programs");
    expect(publicRedirects.find((rule) => rule.source === "/grow")?.destination).toBe("/resources");
    expect(
      publicRedirects.find((rule) => rule.source === "/learn/social-media-marketing-ai-programme")
        ?.destination,
    ).toBe("/programs/cohorts/social-media-marketing");
    expect(publicRedirects.find((rule) => rule.source === "/learn/one-on-one-training")?.destination).toBe(
      "/programs/one-on-one",
    );
    expect(publicRedirects.find((rule) => rule.source === "/learn/organisational-training")?.destination).toBe(
      "/programs/specialized-marketing-workshops",
    );
    expect(publicRedirects.find((rule) => rule.source === "/insights/:slug")?.destination).toBe(
      "/resources/:slug",
    );
    expect(publicRedirects.find((rule) => rule.source === "/partner")?.destination).toBe("/partnerships");
    expect(publicRedirects.find((rule) => rule.source === "/employers")?.destination).toBe("/partnerships");
  });

  it("sends retired careers and mentor URLs to about", () => {
    expect(publicRedirects.find((rule) => rule.source === "/careers")?.destination).toBe("/about");
    expect(publicRedirects.find((rule) => rule.source === "/careers/:path*")?.destination).toBe("/about");
    expect(publicRedirects.find((rule) => rule.source === "/mentors")?.destination).toBe("/about");
    expect(publicRedirects.find((rule) => rule.source === "/connect/mentors")?.destination).toBe("/about");
    expect(publicRedirects.find((rule) => rule.source === "/connect/mentors/:path*")?.destination).toBe("/about");
    expect(publicRedirects.find((rule) => rule.source === "/mentorship")?.destination).toBe("/about");
    expect(publicRedirects.find((rule) => rule.source === "/stories")?.destination).toBe("/about");
  });

  it("sends every old program URL straight to its final URL in one permanent hop", () => {
    const table: Record<string, string> = {
      "/programs/social-media-marketing": "/programs/cohorts/social-media-marketing",
      "/programs/one-on-one-training": "/programs/one-on-one",
      "/programs/organisational-training": "/programs/specialized-marketing-workshops",
      "/programs/organizational-training": "/programs/specialized-marketing-workshops",
      "/programs/specialised-marketing-workshops": "/programs/specialized-marketing-workshops",
      "/learn/social-media-marketing-ai-programme": "/programs/cohorts/social-media-marketing",
      "/learn/cohort": "/programs/cohorts/social-media-marketing",
      "/learn/one-on-one-training": "/programs/one-on-one",
      "/learn/organisational-training": "/programs/specialized-marketing-workshops",
    };
    for (const [source, destination] of Object.entries(table)) {
      const rule = publicRedirects.find((r) => r.source === source);
      expect(rule, source).toMatchObject({ destination, permanent: true });
      expect(sources.has(redirectPath(destination)), `${source} chains`).toBe(false);
    }
  });

  it("never publishes a British 'specialised' destination", () => {
    for (const rule of publicRedirects) expect(rule.destination).not.toMatch(/specialised/);
  });

  it("retires /connect and public profiles to about, in one hop", () => {
    for (const source of ["/connect", "/connect/:path*", "/u", "/u/:path*"]) {
      expect(publicRedirects.find((r) => r.source === source), source).toMatchObject({
        destination: "/about",
        permanent: true,
      });
    }
  });

  it("sends removed member and staff screens to their home screens", () => {
    const retired = new Set<string>(retiredAppRedirects.map((rule) => rule.source));
    for (const rule of retiredAppRedirects) {
      expect(retired.has(redirectPath(rule.destination)), rule.source).toBe(false);
      expect(sources.has(rule.source), rule.source).toBe(false);
    }
    expect(retiredAppRedirects.find((rule) => rule.source === "/app/career-coach")?.destination).toBe("/app");
    expect(retiredAppRedirects.find((rule) => rule.source === "/staff/opportunities")?.destination).toBe("/staff");
    expect(retiredAppRedirects.find((rule) => rule.source === "/staff/website/courses/:path*")?.destination).toBe(
      "/staff/learning",
    );
  });
});

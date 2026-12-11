import { describe, expect, it } from "vitest";
import { livePreviewServerUrl, pagePreviewUrl } from "./preview-url";

const req = (headers: Record<string, string>, url?: string) => ({
  headers: { get: (n: string) => headers[n.toLowerCase()] ?? null },
  url,
});
const SITE = "https://www.thinksocialacademy.com";

describe("pagePreviewUrl", () => {
  it("uses NEXT_PUBLIC_SITE_URL only in production", () => {
    const env = { VERCEL_ENV: "production", NEXT_PUBLIC_SITE_URL: `${SITE}/` };
    expect(pagePreviewUrl("about", env, req({ host: "other.vercel.app" }))).toBe(`${SITE}/preview/pages/about`);
  });
  it("uses the request origin on preview, ignoring the site URL", () => {
    const env = { VERCEL_ENV: "preview", NEXT_PUBLIC_SITE_URL: SITE, VERCEL_BRANCH_URL: "b.vercel.app" };
    expect(pagePreviewUrl("x", env, req({ host: "pr-1.vercel.app" }))).toBe("https://pr-1.vercel.app/preview/pages/x");
  });
  it("honors forwarded host and proto", () => {
    const r = req({ "x-forwarded-host": "fwd.vercel.app, a", "x-forwarded-proto": "http", host: "internal" });
    expect(pagePreviewUrl("x", { VERCEL_ENV: "preview" }, r)).toBe("http://fwd.vercel.app/preview/pages/x");
  });
  it("falls back to the request url when headers are missing", () => {
    expect(pagePreviewUrl("x", { VERCEL_ENV: "preview" }, req({}, "https://u.vercel.app/admin/a"))).toBe("https://u.vercel.app/preview/pages/x");
  });
  it("falls back to VERCEL_BRANCH_URL, then VERCEL_URL", () => {
    expect(pagePreviewUrl("x", { VERCEL_ENV: "preview", VERCEL_BRANCH_URL: "branch.vercel.app", VERCEL_URL: "u.vercel.app" })).toBe("https://branch.vercel.app/preview/pages/x");
    expect(pagePreviewUrl("x", { VERCEL_ENV: "preview", VERCEL_URL: "https://u.vercel.app/" })).toBe("https://u.vercel.app/preview/pages/x");
  });
  it("uses NEXT_PUBLIC_SITE_URL, then localhost, for local dev", () => {
    expect(pagePreviewUrl("x", { NEXT_PUBLIC_SITE_URL: "http://localhost:3102" })).toBe("http://localhost:3102/preview/pages/x");
    expect(pagePreviewUrl(null, {})).toBe("http://localhost:3000/preview/pages/home");
  });
  it("ignores a request with an unusable host", () => {
    expect(pagePreviewUrl("x", { VERCEL_ENV: "preview", VERCEL_URL: "u.vercel.app" }, req({ host: "bad host" }))).toBe("https://u.vercel.app/preview/pages/x");
  });
});

describe("livePreviewServerUrl", () => {
  const origin = "https://pr-1.vercel.app";
  it("targets the browser origin outside production, ignoring the site URL", () => {
    expect(livePreviewServerUrl({ VERCEL_ENV: "preview", NEXT_PUBLIC_SITE_URL: SITE }, origin)).toBe(origin);
    expect(livePreviewServerUrl({ NEXT_PUBLIC_SITE_URL: SITE }, origin)).toBe(origin);
  });
  it("targets the site URL in production", () => {
    expect(livePreviewServerUrl({ VERCEL_ENV: "production", NEXT_PUBLIC_SITE_URL: `${SITE}/` }, origin)).toBe(SITE);
  });
  it("falls back to the browser origin in production without a site URL", () => {
    expect(livePreviewServerUrl({ VERCEL_ENV: "production" }, origin)).toBe(origin);
  });
});

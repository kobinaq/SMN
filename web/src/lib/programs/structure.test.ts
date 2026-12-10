import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { cta } from "@/lib/cta";
import { eventsEnabled } from "@/lib/features";
import { footerMore, footerPrograms } from "@/lib/pages/chrome";
import { nav } from "@/lib/site";

const OLD = [
  "/programs/social-media-marketing",
  "/programs/one-on-one-training",
  "/programs/organisational-training",
  "/programs/organizational-training",
  "/programs/specialised-marketing-workshops",
];

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name)) out.push(full);
  }
  return out;
}

const srcRoot = path.resolve(__dirname, "../..");
const files = walk(srcRoot).filter(
  (file) =>
    !file.endsWith(path.join("lib", "public-redirects.ts")) &&
    !file.endsWith("payload-types.ts") &&
    !file.includes(`${path.sep}app${path.sep}(site)${path.sep}events${path.sep}`),
);

describe("program structure", () => {
  it("links the footer to the new program pages", () => {
    expect(footerPrograms.map((link) => [link.label, link.href])).toEqual([
      ["Cohorts", "/programs/cohorts"],
      ["One-on-One", "/programs/one-on-one"],
      ["Specialized Marketing Workshops", "/programs/specialized-marketing-workshops"],
    ]);
  });

  it("keeps Events out of the nav and footer until it is published", () => {
    if (eventsEnabled) return;
    expect(nav.some((item) => item.href.startsWith("/events"))).toBe(false);
    expect(footerMore.some((link) => link.href.startsWith("/events"))).toBe(false);
  });

  it("has no retired CTA targets", () => {
    expect(JSON.stringify(cta)).not.toMatch(/\/connect|\/u\//);
  });

  it("has no internal link to an old program URL, /connect or a public /u/ profile", () => {
    const offenders: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      for (const old of OLD) if (text.includes(old)) offenders.push(`${path.relative(srcRoot, file)}: ${old}`);
      if (/["'`]\/connect["'`/?#]/.test(text)) offenders.push(`${path.relative(srcRoot, file)}: /connect`);
      if (/["'`]\/u\//.test(text)) offenders.push(`${path.relative(srcRoot, file)}: /u/`);
    }
    expect(offenders).toEqual([]);
  });

  it("creates no 'specialised' route", () => {
    const pages = walk(path.join(srcRoot, "app")).map((file) => file.toLowerCase());
    expect(pages.some((file) => file.includes("specialised"))).toBe(false);
  });
});

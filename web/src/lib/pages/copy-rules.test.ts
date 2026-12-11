import { describe, expect, it } from "vitest";
import { collectStrings, findCodeCopyViolations, findCopyViolations } from "@/lib/pages/copy-rules";

const priced = {
  heading: "Cohort fees",
  body: ["Join for GH₵1,250 or GHS 1250.", "Next cohort starts 12 January 2027.", "Apply by Jan 12, 2027 (2027-01-12)."],
};

describe("copy rules: prices and dates", () => {
  it("allows prices and dates in CMS and block content", () => {
    expect(findCopyViolations(priced)).toEqual([]);
  });

  it("still bans them in coded page copy", () => {
    const problems = findCodeCopyViolations(priced);
    expect(problems.some((p) => p.startsWith("price:"))).toBe(true);
    expect(problems.some((p) => p.startsWith("date:"))).toBe(true);
  });

  it("keeps the other bans in CMS and block content", () => {
    expect(findCopyViolations({ a: "Job placement guaranteed", b: "Our Social Marketers Network", c: "a — b" }).map((p) => p.split(":")[0])).toEqual(
      expect.arrayContaining(["job copy", "guarantee", "SMN name", "em dash"]),
    );
  });

  it("scans nested block data", () => {
    expect(collectStrings({ blocks: [{ cards: [{ text: "GH₵500" }] }] })).toContain("GH₵500");
  });

  it("does not flag plain copy", () => {
    expect(findCodeCopyViolations({ text: "Build practical skills with a mentor." })).toEqual([]);
  });
});

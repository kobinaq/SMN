import { describe, expect, it } from "vitest";
import { splitAudience } from "@/lib/pages/split-audience";
import { aboutAudience } from "@/lib/pages/about";

describe("splitAudience", () => {
  it("splits who from what without changing the words", () => {
    expect(splitAudience("Business owners who want to make more effective use of social media.")).toEqual([
      "Business owners",
      "Who want to make more effective use of social media.",
    ]);
    expect(splitAudience("Beginners, students and graduates building their first foundation in social media marketing.")).toEqual([
      "Beginners, students and graduates",
      "Building their first foundation in social media marketing.",
    ]);
  });

  it("keeps a line with no break whole", () => {
    expect(splitAudience("Teams and organizations.")).toEqual(["Teams and organizations.", undefined]);
  });

  it("turns a trailing comma into a full stop", () => {
    expect(splitAudience("Individuals transitioning into social media marketing,")).toEqual([
      "Individuals",
      "Transitioning into social media marketing.",
    ]);
  });

  it("loses no words from the About audience lines", () => {
    for (const line of aboutAudience.items) {
      const [who, what] = splitAudience(line);
      expect(`${who} ${what ?? ""}`.trim().toLowerCase()).toBe(line.toLowerCase());
    }
  });
});

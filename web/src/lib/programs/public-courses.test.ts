import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/programs/catalogue", () => ({ getProgramsCatalogue: vi.fn() }));

import { getProgramsCatalogue } from "@/lib/programs/catalogue";
import {
  FALLBACK_COURSE_SLUG,
  findCourseRow,
  loadCatalogue,
  programCopyForCourse,
  resolveCourseRows,
} from "@/lib/programs/public-courses";
import type { ProgramsCatalogue } from "@/lib/programs/next-open-cohort";

const catalogue = (slugs: string[]): ProgramsCatalogue => ({
  courses: slugs.map((slug) => ({
    course: { id: slug, slug, title: `Title ${slug}`, summary: `Summary ${slug}`, defaultPrice: 0, currency: "GHS" },
    nextCohort: null,
  })),
  oneOnOne: { price: null, currency: "GHS", durationWeeks: 2, daysPerWeek: 4, sessionCount: 8, included: [] },
});

describe("public courses", () => {
  it("lists the published courses", () => {
    const rows = resolveCourseRows(catalogue(["a", "b"]));
    expect(rows.map((row) => row.course.slug)).toEqual(["a", "b"]);
    expect(findCourseRow(rows, "b")?.course.title).toBe("Title b");
    expect(findCourseRow(rows, FALLBACK_COURSE_SLUG)).toBeNull();
  });

  it("falls back to the written Social Media Marketing program when there is no catalogue or no course", () => {
    for (const source of [null, catalogue([])]) {
      const rows = resolveCourseRows(source);
      expect(rows).toHaveLength(1);
      expect(rows[0].course.slug).toBe("social-media-marketing");
      expect(rows[0].course.defaultPrice).toBeNull();
      expect(rows[0].nextCohort).toBeNull();
    }
  });

  it("returns null instead of throwing when the catalogue lookup fails", async () => {
    vi.mocked(getProgramsCatalogue).mockRejectedValueOnce(new Error("db down"));
    await expect(loadCatalogue()).resolves.toBeNull();
  });

  it("keeps the written copy for Social Media Marketing and builds copy from data for other courses", () => {
    const written = programCopyForCourse(resolveCourseRows(null)[0]);
    expect(written.href).toBe("/programs/cohorts/social-media-marketing");
    expect(written.sections.length).toBeGreaterThan(0);

    const generated = programCopyForCourse(resolveCourseRows(catalogue(["paid-ads"]))[0]);
    expect(generated).toMatchObject({
      kind: "cohort",
      href: "/programs/cohorts/paid-ads",
      title: "Title paid-ads",
      paragraphs: ["Summary paid-ads"],
    });
  });
});

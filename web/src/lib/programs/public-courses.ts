/**
 * Which courses the public /programs/cohorts pages show.
 * Published courses come from the catalogue. When the catalogue is unavailable
 * or has no published course at all (a fresh or unseeded database), the Social
 * Media Marketing program from the page copy stands in so the page stays up.
 */
import { getProgramsCatalogue } from "@/lib/programs/catalogue";
import { DEFAULT_CURRENCY, type ProgramsCatalogue } from "@/lib/programs/next-open-cohort";
import { socialMediaProgram, type ProgramCopy } from "@/lib/pages/programs";

export type CourseRow = ProgramsCatalogue["courses"][number];

export const FALLBACK_COURSE_SLUG = socialMediaProgram.id;

export const courseHref = (slug: string) => `/programs/cohorts/${slug}`;

/** Catalogue or null; a failed lookup never breaks the page. */
export async function loadCatalogue(): Promise<ProgramsCatalogue | null> {
  try {
    return await getProgramsCatalogue();
  } catch {
    return null;
  }
}

export function fallbackCourseRow(): CourseRow {
  return {
    course: {
      id: "static-social-media-marketing",
      slug: FALLBACK_COURSE_SLUG,
      title: socialMediaProgram.title,
      summary: socialMediaProgram.paragraphs[0],
      defaultPrice: null,
      currency: DEFAULT_CURRENCY,
    },
    nextCohort: null,
  };
}

/** Published courses, or the static stand-in when there are none. */
export function resolveCourseRows(catalogue: ProgramsCatalogue | null): CourseRow[] {
  const rows = catalogue?.courses ?? [];
  return rows.length ? rows : [fallbackCourseRow()];
}

export function findCourseRow(rows: readonly CourseRow[], slug: string): CourseRow | null {
  return rows.find((row) => row.course.slug === slug) ?? null;
}

/** Page copy for a course. The Social Media Marketing program keeps its written copy. */
export function programCopyForCourse(row: CourseRow): ProgramCopy {
  if (row.course.slug === FALLBACK_COURSE_SLUG) return { ...socialMediaProgram, href: courseHref(row.course.slug) };
  return {
    kind: "cohort",
    id: row.course.slug,
    href: courseHref(row.course.slug),
    descriptor: "Structured • Practical • Cohort-based",
    title: row.course.title,
    paragraphs: [row.course.summary],
    sections: [],
    ctaLabel: "View program details / Register interest",
  };
}

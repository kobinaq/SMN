import { describe, expect, it } from "vitest";
import {
  buildMyProgram,
  continueAction,
  isVisibleEnrollment,
  matchCourse,
  programKind,
  resolveJoinUrl,
  sortPrograms,
  toProgramSessions,
  type ProgramCourse,
} from "./my-programs-core";

const now = new Date("2026-12-11T12:00:00Z");

const selfPaced: ProgramCourse = {
  id: 7,
  slug: "content",
  programKey: "demo-cohort",
  delivery: "self-paced",
  href: "/app/learning/courses/content",
  continueHref: "/app/learning/courses/content/lessons/two",
  lessonCount: 4,
  completedCount: 1,
  percentage: 25,
};

const cohortCourse: ProgramCourse = { ...selfPaced, id: 9, slug: "cohort", programKey: "cohort-3", delivery: "cohort", href: "/app/learning/courses/cohort", lessonCount: 0, completedCount: 0, percentage: 0 };

describe("my programs rules", () => {
  it("hides cancelled enrollments only", () => {
    expect(["active", "paused", "completed", "cancelled"].map(isVisibleEnrollment)).toEqual([true, true, true, false]);
  });

  it("matches a course by link, then by program key, never by key for One-on-One", () => {
    expect(matchCourse({ course: 7, programKey: "x" }, [selfPaced])?.id).toBe(7);
    expect(matchCourse({ course: null, programKey: "cohort-3" }, [selfPaced, cohortCourse])?.id).toBe(9);
    expect(matchCourse({ course: null, programKey: "one-on-one", offering: "one-on-one" }, [{ ...selfPaced, programKey: "one-on-one" }])).toBeNull();
    expect(matchCourse({ course: 7, programKey: "one-on-one", offering: "one-on-one" }, [selfPaced])?.id).toBe(7);
  });

  it("works out the kind", () => {
    expect(programKind({ id: 1, status: "active", offering: "one-on-one" }, null)).toBe("one-on-one");
    expect(programKind({ id: 1, status: "active", programType: "Cohort" }, null)).toBe("cohort");
    expect(programKind({ id: 1, status: "active" }, cohortCourse)).toBe("cohort");
    expect(programKind({ id: 1, status: "active" }, selfPaced)).toBe("course");
  });

  it("uses the session link, else the cohort link", () => {
    expect(resolveJoinUrl(" https://meet.google.com/a ", "https://zoom.us/b")).toBe("https://meet.google.com/a");
    expect(resolveJoinUrl("", "https://zoom.us/b")).toBe("https://zoom.us/b");
    expect(resolveJoinUrl(null, null)).toBe("");
  });

  it("keeps a session joinable until it ends and sorts by start", () => {
    const sessions = toProgramSessions(
      [
        { id: "b", title: "Later", sessionAt: "2026-12-12T10:00:00Z", resources: [] },
        { id: "a", title: "Running", sessionAt: "2026-12-11T11:30:00Z", durationMinutes: 90, resources: [] },
        { id: "c", title: "Done", sessionAt: "2026-12-10T10:00:00Z", resources: [] },
        { id: "d", title: "No date", sessionAt: null, resources: [] },
      ],
      new Map([["c", "present"]]),
      "https://zoom.us/b",
      now,
    );
    expect(sessions.map((s) => s.id)).toEqual(["c", "a", "b"]);
    expect(sessions.map((s) => s.isPast)).toEqual([true, false, false]);
    expect(sessions[0].attended).toBe(true);
    expect(sessions[1].joinUrl).toBe("https://zoom.us/b");
  });

  it("labels the continue button from progress", () => {
    expect(continueAction(null)).toEqual({ href: "/app/learning", label: "Open learning" });
    expect(continueAction(cohortCourse)).toEqual({ href: cohortCourse.href, label: "Open program" });
    expect(continueAction(selfPaced).label).toBe("Continue");
    expect(continueAction({ ...selfPaced, completedCount: 0, percentage: 0 }).label).toBe("Start");
    expect(continueAction({ ...selfPaced, completedCount: 4, percentage: 100 })).toEqual({ href: selfPaced.href, label: "Review" });
  });

  it("builds a cohort program with its next session and attendance progress", () => {
    const program = buildMyProgram({
      enrollment: { id: 1, offering: "cohort", programName: "Cohort 3", status: "active", cohortMeetingUrl: "https://meet.google.com/x" },
      course: cohortCourse,
      sessions: [
        { id: 1, title: "Week 1", sessionAt: "2026-12-04T10:00:00Z", resources: [] },
        { id: 2, title: "Week 2", sessionAt: "2026-12-18T10:00:00Z", resources: [] },
      ],
      attendance: new Map([["1", "late"]]),
      announcements: [
        { id: 1, title: "Old", body: "", publishedAt: "2026-12-01", pinned: false },
        { id: 2, title: "New", body: "", publishedAt: "2026-12-09", pinned: false },
        { id: 3, title: "Pinned", body: "", publishedAt: "2026-11-01", pinned: true },
      ],
      trainerName: "Ignored",
      now,
    });
    expect(program.kind).toBe("cohort");
    expect(program.nextSession?.title).toBe("Week 2");
    expect(program.nextSession?.joinUrl).toBe("https://meet.google.com/x");
    expect(program.progress).toEqual({ percent: 50, label: "1 of 2 live sessions attended" });
    expect(program.announcements.map((a) => a.title)).toEqual(["Pinned", "New"]);
    expect(program.trainerName).toBe("");
    expect(program.sessions).toEqual([]);
  });

  it("builds a One-on-One program out of 8 sessions with its trainer", () => {
    const program = buildMyProgram({
      enrollment: { id: 2, offering: "one-on-one", status: "active" },
      course: null,
      sessions: [{ id: 1, title: "Session 1", sessionAt: "2026-12-10T10:00:00Z", joinUrl: "https://zoom.us/1", resources: [] }],
      attendance: new Map(),
      announcements: [],
      trainerName: "Efua",
      now,
    });
    expect(program.name).toBe("One-on-One");
    expect(program.trainerName).toBe("Efua");
    expect(program.sessions).toHaveLength(1);
    expect(program.progress).toEqual({ percent: 13, label: "1 of 8 sessions held" });
    expect(program.nextSession).toBeNull();
  });

  it("puts active and newest programs first", () => {
    const base = buildMyProgram({ enrollment: { id: 0, status: "active" }, course: null, sessions: [], attendance: new Map(), announcements: [], trainerName: "", now });
    const sorted = sortPrograms([
      { ...base, id: "done", status: "completed", createdAt: "2026-12-10" },
      { ...base, id: "old", createdAt: "2026-01-01" },
      { ...base, id: "new", createdAt: "2026-12-01" },
    ]);
    expect(sorted.map((p) => p.id)).toEqual(["new", "old", "done"]);
  });
});

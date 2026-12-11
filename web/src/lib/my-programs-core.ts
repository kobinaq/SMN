/**
 * "My programs" home: pure rules that turn one enrollment and its course data
 * into what the learner sees. No Payload import, so it is unit tested directly.
 */
import { isAttended } from "@/lib/lms-cohort";
import type { LearnerDownload } from "@/lib/learner-files";

/** One-on-One is sold as 8 live sessions (plan open point 4, default used). */
export const ONE_ON_ONE_SESSION_COUNT = 8;

export type ProgramKind = "cohort" | "one-on-one" | "course";

export type ProgramSession = {
  id: string | number;
  title: string;
  sessionAt: string;
  durationMinutes: number;
  joinUrl: string;
  resources: LearnerDownload[];
  isPast: boolean;
  attended: boolean;
};

export type ProgramAnnouncement = {
  id: string | number;
  title: string;
  body: string;
  publishedAt: string;
  pinned: boolean;
};

export type MyProgram = {
  id: string | number;
  kind: ProgramKind;
  name: string;
  status: string;
  startsAt: string;
  /** Whether the start date is still ahead, worked out against `now` when built. */
  startsInFuture: boolean;
  trainerName: string;
  courseHref: string;
  continueHref: string;
  continueLabel: string;
  progress: { percent: number; label: string };
  nextSession: ProgramSession | null;
  /** Every session for One-on-One; empty for the other kinds (their schedule is in the course workspace). */
  sessions: ProgramSession[];
  announcements: ProgramAnnouncement[];
  createdAt: string;
};

export type ProgramCourse = {
  id: string | number;
  slug: string;
  programKey: string;
  delivery: "cohort" | "self-paced";
  href: string;
  continueHref: string;
  lessonCount: number;
  completedCount: number;
  percentage: number;
};

export type ProgramEnrollment = {
  id: string | number;
  offering?: string | null;
  programType?: string | null;
  programName?: string | null;
  programKey?: string | null;
  status: string;
  course?: string | number | null;
  startsAt?: string | null;
  createdAt?: string | null;
  cohortMeetingUrl?: string | null;
  cohortStartsAt?: string | null;
};

export type RawSession = {
  id: string | number;
  title: string;
  sessionAt?: string | null;
  durationMinutes?: number | null;
  joinUrl?: string | null;
  resources: LearnerDownload[];
};

/** Enrollments the learner should see. Cancelled ones are gone from their home. */
export function isVisibleEnrollment(status: string | null | undefined) {
  return status === "active" || status === "paused" || status === "completed";
}

export function programKind(enrollment: ProgramEnrollment, course: ProgramCourse | null): ProgramKind {
  if (enrollment.offering === "one-on-one" || enrollment.programType === "One-on-One") return "one-on-one";
  if (enrollment.offering === "cohort" || enrollment.programType === "Cohort") return "cohort";
  if (course?.delivery === "cohort") return "cohort";
  return "course";
}

/**
 * The course an enrollment unlocks: linked directly, or through the shared
 * program key. One-on-One rows all share one program key, so they only use a
 * directly linked course; otherwise every learner would see one trainer's sessions.
 */
export function matchCourse<T extends { id: string | number; programKey: string }>(
  enrollment: Pick<ProgramEnrollment, "course" | "programKey" | "offering" | "programType">,
  courses: T[],
): T | null {
  const linked = enrollment.course == null ? "" : String(enrollment.course);
  if (linked) {
    const direct = courses.find((course) => String(course.id) === linked);
    if (direct) return direct;
  }
  if (enrollment.offering === "one-on-one" || enrollment.programType === "One-on-One") return null;
  const key = enrollment.programKey || "";
  return key ? courses.find((course) => course.programKey === key) || null : null;
}

/** The session's own Meet or Zoom link, else the cohort's default link. */
export function resolveJoinUrl(sessionJoinUrl: string | null | undefined, cohortMeetingUrl: string | null | undefined) {
  return sessionJoinUrl?.trim() || cohortMeetingUrl?.trim() || "";
}

export function toProgramSessions(
  sessions: RawSession[],
  attendance: Map<string, string>,
  cohortMeetingUrl: string | null | undefined,
  now: Date,
): ProgramSession[] {
  return sessions
    .filter((session) => session.sessionAt)
    .map((session) => {
      const start = new Date(session.sessionAt as string).getTime();
      const duration = Math.max(0, session.durationMinutes || 0);
      // A session stays joinable until it ends (or for an hour when no length is set).
      const endsAt = start + (duration || 60) * 60_000;
      return {
        id: session.id,
        title: session.title,
        sessionAt: session.sessionAt as string,
        durationMinutes: duration,
        joinUrl: resolveJoinUrl(session.joinUrl, cohortMeetingUrl),
        resources: session.resources,
        isPast: Number.isFinite(endsAt) && endsAt < now.getTime(),
        attended: isAttended(attendance.get(String(session.id))),
      };
    })
    .sort((a, b) => new Date(a.sessionAt).getTime() - new Date(b.sessionAt).getTime());
}

/** The first session that hasn't ended yet. */
export function nextProgramSession(sessions: ProgramSession[]) {
  return sessions.find((session) => !session.isPast) ?? null;
}

function percent(done: number, total: number) {
  return total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
}

export function programProgress(kind: ProgramKind, course: ProgramCourse | null, sessions: ProgramSession[]) {
  if (kind === "one-on-one") {
    const total = Math.max(sessions.length, ONE_ON_ONE_SESSION_COUNT);
    const held = sessions.filter((session) => session.isPast).length;
    return { percent: percent(held, total), label: `${held} of ${total} sessions held` };
  }
  if (kind === "cohort" && sessions.length) {
    const attended = sessions.filter((session) => session.attended).length;
    return {
      percent: percent(attended, sessions.length),
      label: `${attended} of ${sessions.length} live sessions attended`,
    };
  }
  if (course && course.lessonCount) {
    return {
      percent: course.percentage,
      label: `${course.completedCount} of ${course.lessonCount} lessons complete`,
    };
  }
  return { percent: 0, label: "" };
}

export function continueAction(course: ProgramCourse | null) {
  if (!course) return { href: "/app/learning", label: "Open learning" };
  if (!course.lessonCount) return { href: course.href, label: "Open program" };
  if (course.percentage >= 100) return { href: course.href, label: "Review" };
  if (course.completedCount > 0 || course.percentage > 0) return { href: course.continueHref, label: "Continue" };
  return { href: course.continueHref, label: "Start" };
}

export function buildMyProgram(args: {
  enrollment: ProgramEnrollment;
  course: ProgramCourse | null;
  sessions: RawSession[];
  attendance: Map<string, string>;
  announcements: ProgramAnnouncement[];
  trainerName: string;
  now: Date;
}): MyProgram {
  const { enrollment, course, now } = args;
  const kind = programKind(enrollment, course);
  const sessions = toProgramSessions(args.sessions, args.attendance, enrollment.cohortMeetingUrl, now);
  const action = continueAction(course);
  const startsAt = enrollment.startsAt || enrollment.cohortStartsAt || "";
  const announcements = [...args.announcements]
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || (b.publishedAt || "").localeCompare(a.publishedAt || ""))
    .slice(0, 2);

  return {
    id: enrollment.id,
    kind,
    name: enrollment.programName?.trim() || (kind === "one-on-one" ? "One-on-One" : "Program"),
    status: enrollment.status,
    startsAt,
    startsInFuture: Boolean(startsAt) && new Date(startsAt).getTime() > now.getTime(),
    trainerName: kind === "one-on-one" ? args.trainerName : "",
    courseHref: course?.href || "",
    continueHref: action.href,
    continueLabel: action.label,
    progress: programProgress(kind, course, sessions),
    nextSession: nextProgramSession(sessions),
    sessions: kind === "one-on-one" ? sessions : [],
    announcements,
    createdAt: enrollment.createdAt || "",
  };
}

/** Newest program first, so the one just bought leads (and drives /app/welcome). */
export function sortPrograms(programs: MyProgram[]) {
  const rank = (status: string) => (status === "active" ? 0 : status === "paused" ? 1 : 2);
  return [...programs].sort(
    (a, b) => rank(a.status) - rank(b.status) || (b.createdAt || "").localeCompare(a.createdAt || ""),
  );
}

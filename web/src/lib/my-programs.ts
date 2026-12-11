import type { MemberUser } from "@/lib/auth/member";
import { getLmsCourses } from "@/lib/lms";
import { mediaDownload, type LearnerDownload } from "@/lib/learner-files";
import {
  buildMyProgram,
  isVisibleEnrollment,
  matchCourse,
  sortPrograms,
  type MyProgram,
  type ProgramAnnouncement,
  type ProgramEnrollment,
  type RawSession,
} from "@/lib/my-programs-core";
import { getPayloadClient } from "@/lib/payload";

type Ref = { id: string | number } | string | number | null | undefined;

function refId(value: Ref): string {
  if (value && typeof value === "object") return String(value.id);
  return value == null ? "" : String(value);
}

type EnrollmentDoc = {
  id: string | number;
  offering?: string | null;
  programType?: string | null;
  programName?: string | null;
  programKey?: string | null;
  status: string;
  course?: Ref;
  cohort?: { id: string | number; meetingUrl?: string | null; startsAt?: string | null } | string | number | null;
  trainer?: Ref;
  startsAt?: string | null;
  createdAt?: string | null;
};

type SessionDoc = {
  id: string | number;
  course?: Ref;
  title: string;
  sessionAt?: string | null;
  durationMinutes?: number | null;
  joinUrl?: string | null;
  resources?: { label?: string | null; file?: unknown }[] | null;
};

type AnnouncementDoc = {
  id: string | number;
  course?: Ref;
  title: string;
  body: string;
  pinned?: boolean | null;
  publishedAt?: string | null;
};

/** Everything the "My programs" home and the welcome screen show, newest program first. */
export async function getMyPrograms(member: MemberUser, now = new Date()): Promise<MyProgram[]> {
  const payload = await getPayloadClient();
  const enrollmentResult = await payload.find({
    collection: "enrollments",
    depth: 1,
    limit: 100,
    sort: "-createdAt",
    overrideAccess: true,
    where: { member: { equals: member.id } },
  });
  const enrollments = (enrollmentResult.docs as unknown as EnrollmentDoc[]).filter((doc) =>
    isVisibleEnrollment(doc.status),
  );
  if (!enrollments.length) return [];

  const courses = await getLmsCourses(member).catch((error) => {
    console.error("[my-programs] courses failed", error);
    return [];
  });

  const matched = enrollments.map((doc) => ({
    doc,
    course: matchCourse(
      { course: refId(doc.course) || null, programKey: doc.programKey, offering: doc.offering, programType: doc.programType },
      courses,
    ),
  }));
  const courseIds = [...new Set(matched.map((item) => item.course?.id).filter((id) => id != null))];
  const trainerIds = [...new Set(matched.map((item) => refId(item.doc.trainer)).filter(Boolean))];

  const [sessionResult, attendanceResult, announcementResult, trainerResult] = await Promise.all([
    courseIds.length
      ? payload.find({
          collection: "lms-sessions",
          depth: 1,
          pagination: false,
          sort: "sessionAt",
          overrideAccess: true,
          where: { and: [{ course: { in: courseIds } }, { status: { equals: "published" } }] },
        })
      : null,
    courseIds.length
      ? payload.find({
          collection: "lms-attendance",
          depth: 0,
          pagination: false,
          overrideAccess: true,
          where: { and: [{ member: { equals: member.id } }, { course: { in: courseIds } }] },
        })
      : null,
    courseIds.length
      ? payload.find({
          collection: "lms-announcements",
          depth: 0,
          limit: 100,
          sort: "-publishedAt",
          overrideAccess: true,
          where: { and: [{ course: { in: courseIds } }, { status: { equals: "published" } }] },
        })
      : null,
    trainerIds.length
      ? payload.find({
          collection: "users",
          depth: 0,
          limit: trainerIds.length,
          overrideAccess: true,
          where: { id: { in: trainerIds } },
        })
      : null,
  ]);

  const sessionsByCourse = new Map<string, RawSession[]>();
  for (const session of (sessionResult?.docs ?? []) as unknown as SessionDoc[]) {
    const key = refId(session.course);
    const resources = (session.resources || [])
      .map((item) => mediaDownload(item.label, item.file, "Resource"))
      .filter((item): item is LearnerDownload => Boolean(item));
    const list = sessionsByCourse.get(key) ?? [];
    list.push({
      id: session.id,
      title: session.title,
      sessionAt: session.sessionAt,
      durationMinutes: session.durationMinutes,
      joinUrl: session.joinUrl,
      resources,
    });
    sessionsByCourse.set(key, list);
  }

  const attendance = new Map<string, string>();
  for (const row of (attendanceResult?.docs ?? []) as unknown as { session?: Ref; status?: string | null }[]) {
    attendance.set(refId(row.session), row.status || "");
  }

  const announcementsByCourse = new Map<string, ProgramAnnouncement[]>();
  for (const item of (announcementResult?.docs ?? []) as unknown as AnnouncementDoc[]) {
    const key = refId(item.course);
    const list = announcementsByCourse.get(key) ?? [];
    list.push({
      id: item.id,
      title: item.title,
      body: item.body,
      publishedAt: item.publishedAt || "",
      pinned: Boolean(item.pinned),
    });
    announcementsByCourse.set(key, list);
  }

  const trainerNames = new Map<string, string>();
  for (const user of (trainerResult?.docs ?? []) as unknown as { id: string | number; name?: string | null }[]) {
    trainerNames.set(String(user.id), user.name?.trim() || "");
  }

  const programs = matched.map(({ doc, course }) => {
    const cohort = typeof doc.cohort === "object" && doc.cohort ? doc.cohort : null;
    const enrollment: ProgramEnrollment = {
      id: doc.id,
      offering: doc.offering,
      programType: doc.programType,
      programName: doc.programName,
      programKey: doc.programKey,
      status: doc.status,
      course: refId(doc.course) || null,
      startsAt: doc.startsAt,
      createdAt: doc.createdAt,
      cohortMeetingUrl: cohort?.meetingUrl || "",
      cohortStartsAt: cohort?.startsAt || "",
    };
    const key = course ? String(course.id) : "";
    return buildMyProgram({
      enrollment,
      course,
      sessions: key ? sessionsByCourse.get(key) ?? [] : [],
      attendance,
      announcements: key ? announcementsByCourse.get(key) ?? [] : [],
      trainerName: trainerNames.get(refId(doc.trainer)) || "",
      now,
    });
  });

  return sortPrograms(programs);
}

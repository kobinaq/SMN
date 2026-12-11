import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { randomBytes } from "node:crypto";
import { loadEnv } from "./load-env.mjs";
import { assertNonProdOrExit } from "./lib/assert-non-prod.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
loadEnv(root);

assertNonProdOrExit("seed-demo");

const databaseUrl = process.env.DATABASE_URL || "";
const looksLikeRemoteDb =
  /^postgres(ql)?:\/\//i.test(databaseUrl.trim()) &&
  !/@(localhost|127\.0\.0\.1)([:/]|$)/i.test(databaseUrl);

function envFirst(...keys) {
  for (const key of keys) {
    const value = process.env[key]?.trim();
    if (value) return value;
  }
  return "";
}

const staffEmail = envFirst("DEMO_SEED_STAFF_EMAIL", "E2E_STAFF_EMAIL");
const memberEmail = envFirst("DEMO_SEED_MEMBER_EMAIL", "E2E_MEMBER_EMAIL");
const mentorEmail = envFirst("DEMO_SEED_MENTOR_EMAIL");
if (!staffEmail || !memberEmail || !mentorEmail) {
  console.error(
    "[seed-demo] Missing emails. Set DEMO_SEED_STAFF_EMAIL (or E2E_STAFF_EMAIL), " +
      "DEMO_SEED_MEMBER_EMAIL (or E2E_MEMBER_EMAIL) and DEMO_SEED_MENTOR_EMAIL.",
  );
  process.exit(1);
}

function passwordFor(label, ...keys) {
  const fromEnv = keys.map((k) => process.env[k]).find((v) => v);
  if (fromEnv) return fromEnv;
  const generated = randomBytes(18).toString("base64url");
  console.log(`[seed-demo] LOCAL ONLY generated ${label} password (shown once): ${generated}`);
  return generated;
}
const staffPassword = passwordFor("staff", "DEMO_SEED_STAFF_PASSWORD", "E2E_STAFF_PASSWORD", "DEMO_SEED_PASSWORD");
const memberPassword = passwordFor("member", "DEMO_SEED_MEMBER_PASSWORD", "E2E_MEMBER_PASSWORD", "DEMO_SEED_PASSWORD");

// Local/E2E SQLite needs an explicit schema push now that connect no longer auto-pushes.
// Never auto-push against remote DBs from seed.
if (looksLikeRemoteDb) {
  process.env.PAYLOAD_DB_PUSH = "false";
} else if (process.env.PAYLOAD_DB_PUSH !== "false") {
  process.env.PAYLOAD_DB_PUSH = "true";
}

const bundleUrl = pathToFileURL(path.join(root, "scripts", ".payload.config.bundle.mjs")).href;
const { default: config } = await import(bundleUrl);
const { getPayload } = await import("payload");

const payload = await getPayload({ config });
const now = new Date();
const future = new Date(now.getTime() + 1000 * 60 * 60 * 24 * 45).toISOString();

async function first(collection, where) {
  const result = await payload.find({ collection, where, limit: 1, depth: 0, overrideAccess: true });
  return result.docs[0];
}

async function upsert(collection, where, data) {
  const existing = await first(collection, where);
  if (existing) {
    return payload.update({ collection, id: existing.id, data, overrideAccess: true });
  }
  return payload.create({ collection, data, overrideAccess: true });
}

const staff = await upsert(
  "users",
  { email: { equals: staffEmail } },
  { email: staffEmail, password: staffPassword, name: "SMN Demo Staff" },
);

const ama = await upsert(
  "members",
  { email: { equals: memberEmail } },
  {
    email: memberEmail,
    password: memberPassword,
    name: "Ama Mensah",
    handle: "ama-mensah-demo",
    headline: "Junior social media strategist",
    bio: "Fictional demo member building practical campaign and portfolio skills.",
    location: "Accra, Ghana",
    visibility: "public",
    roles: ["member"],
    cohortStatus: "active",
  },
);

const kojo = await upsert(
  "members",
  { email: { equals: mentorEmail } },
  {
    email: mentorEmail,
    password: memberPassword,
    name: "Kojo Boateng",
    handle: "kojo-boateng-demo",
    headline: "Growth marketing lead",
    bio: "Fictional mentor profile for demo and QA workflows.",
    location: "Kumasi, Ghana",
    visibility: "members",
    roles: ["member", "mentor"],
    cohortStatus: "completed",
  },
);

const mentor = await upsert(
  "mentors",
  { member: { equals: kojo.id } },
  {
    member: kojo.id,
    title: "Growth marketing and portfolio mentor",
    bio: "I help early-career marketers turn campaign work into measurable stories and stronger interviews. This is fictional demo data.",
    topics: ["Growth marketing", "Portfolio reviews", "Career development"],
    seniority: "Lead / Head",
    availability: "Available",
    bookingUrl: "https://cal.com/example/demo",
    status: "draft",
    featured: true,
    approvedAt: now.toISOString(),
    approvedBy: staff.id,
  },
);

await upsert(
  "mentorship-requests",
  { and: [{ requester: { equals: ama.id } }, { mentor: { equals: mentor.id } }] },
  {
    requester: ama.id,
    mentor: mentor.id,
    topic: "Portfolio reviews",
    goal: "Improve my campaign case study",
    message: "I would like feedback on how to show strategy, results, and lessons learned in my portfolio.",
    preferredFormat: "Portfolio review",
    status: "reviewing",
  },
);

const opportunity = await upsert(
  "opportunities",
  { slug: { equals: "demo-social-media-associate" } },
  {
    title: "Social Media Associate",
    slug: "demo-social-media-associate",
    company: "Bright Coast Studio",
    summary: "A fictional entry-level role for testing opportunity workflows.",
    description: "Support content planning, reporting, and community management for a growing consumer brand.",
    type: "Full-time",
    workMode: "Hybrid",
    experienceLevel: "Entry level",
    location: "Accra, Ghana",
    salary: "GHS 4,000 - 5,500",
    applicationUrl: "https://example.com/jobs/social-media-associate",
    sourceLabel: "manual",
    status: "pending",
    expiresAt: future,
  },
);

await upsert(
  "opportunity-applications",
  { and: [{ member: { equals: ama.id } }, { opportunity: { equals: opportunity.id } }] },
  { member: ama.id, opportunity: opportunity.id, status: "applied", appliedAt: now.toISOString() },
);

const enrollment = await upsert(
  "enrollments",
  { and: [{ member: { equals: ama.id } }, { programKey: { equals: "demo-cohort" } }] },
  {
    member: ama.id,
    programName: "Demo Marketing Cohort",
    programKey: "demo-cohort",
    programType: "Cohort",
    source: "staff",
    status: "completed",
    completionPercent: 100,
    certificateEligible: true,
    completedAt: now.toISOString(),
    classroomUrl: "https://classroom.google.com/example",
    courseUrl: "https://selar.co/example",
    startsAt: now.toISOString(),
    endsAt: future,
  },
);

const course = await upsert(
  "lms-courses",
  { slug: { equals: "demo-content-strategy" } },
  {
    title: "Demo Content Strategy Sprint",
    slug: "demo-content-strategy",
    summary: "A fictional LMS course for testing course access, lessons, and progress.",
    instructor: "Arielle Adodo",
    category: "Content strategy",
    prerequisites: "None",
    learningOutcomes: [{ outcome: "Create a focused content strategy before building a calendar." }],
    programKey: "demo-cohort",
    accessRule: "enrolled",
    delivery: "self-paced",
    commerce: "purchase",
    level: "foundation",
    estimatedHours: 3,
    order: 1,
    status: "draft",
    tutorEnabled: true,
  },
);

const courseModule = await upsert(
  "lms-modules",
  { slug: { equals: "demo-content-foundations" } },
  {
    course: course.id,
    title: "Content foundations",
    slug: "demo-content-foundations",
    summary: "Set the strategy before publishing.",
    order: 1,
    status: "published",
  },
);

const lesson = await upsert(
  "lms-lessons",
  { slug: { equals: "demo-strategy-before-calendar" } },
  {
    course: course.id,
    module: courseModule.id,
    title: "Strategy before the calendar",
    slug: "demo-strategy-before-calendar",
    summary: "A fictional unlisted YouTube lesson used for demo testing.",
    lessonType: "video",
    youtubeUrl: "https://youtu.be/dQw4w9WgXcQ",
    durationMinutes: 12,
    body: "Define the audience, promise, and weekly content decisions before filling a calendar.",
    transcript: "Fictional transcript for demo testing. Start with who you serve and what you promise them, then decide what you will publish each week.",
    order: 1,
    status: "published",
  },
);

const lesson2 = await upsert(
  "lms-lessons",
  { slug: { equals: "demo-build-the-calendar" } },
  {
    course: course.id,
    module: courseModule.id,
    title: "Build a repeatable calendar",
    slug: "demo-build-the-calendar",
    summary: "A fictional lesson on turning strategy into a weekly publishing rhythm.",
    lessonType: "reading",
    durationMinutes: 15,
    body: "Translate the pillars into a repeatable weekly schedule your team can sustain.",
    order: 2,
    status: "published",
  },
);

await payload.update({
  collection: "lms-courses",
  id: course.id,
  data: { status: "published" },
  overrideAccess: true,
});

// Lesson 1 completed, lesson 2 in progress → a realistic 50%-complete course
// so the "resume" continuity surfaces have a genuine in-progress state to show.
await upsert(
  "lms-lesson-progress",
  { and: [{ member: { equals: ama.id } }, { lesson: { equals: lesson.id } }] },
  { member: ama.id, course: course.id, lesson: lesson.id, status: "completed" },
);

await upsert(
  "lms-lesson-progress",
  { and: [{ member: { equals: ama.id } }, { lesson: { equals: lesson2.id } }] },
  { member: ama.id, course: course.id, lesson: lesson2.id, status: "in-progress" },
);

await upsert(
  "certificates",
  { credentialCode: { equals: "SMN-DEMO-001" } },
  {
    member: ama.id,
    course: course.id,
    enrollment: enrollment.id,
    issuedBy: staff.id,
    title: "Content Strategy Sprint Completion",
    programName: "Demo Marketing Cohort",
    programKey: "demo-cohort",
    credentialCode: "SMN-DEMO-001",
    activeIssuanceKey: `${ama.id}:demo-cohort`,
    summary: "Issued for completing the fictional demo course.",
    skills: [{ skill: "Content strategy" }],
    issuedAt: now.toISOString(),
    status: "valid",
    visibility: "public",
  },
);

payload.logger.info(
  "E2E fixture seed complete. Test-only accounts use *@smn.example emails; no public demo content is seeded.",
);
process.exit(0);

import { getSiteSettings } from "@/lib/cms";
import { emailWasSent, sendEmail } from "@/lib/email";
import { trustedClientIp } from "@/lib/client-ip";
import { handleCohortApply } from "@/lib/forms/cohort-apply";
import { getPayloadClient } from "@/lib/payload";
import { rateLimitShared } from "@/lib/rate-limit-store";
import { verifyTurnstile } from "@/lib/turnstile";

export async function POST(request: Request) {
  return handleCohortApply(request, {
    clientIp: trustedClientIp,
    limit: rateLimitShared,
    verifyTurnstile,
    async findMemberByEmail(email) {
      const payload = await getPayloadClient();
      const existing = await payload.find({
        collection: "members",
        limit: 1,
        depth: 0,
        overrideAccess: true,
        where: { email: { equals: email } },
      });
      const member = existing.docs[0];
      return member && typeof member.id === "number" ? { id: member.id } : null;
    },
    async findOpenCourse(id) {
      const payload = await getPayloadClient();
      try {
        const course = await payload.findByID({
          collection: "lms-courses",
          id,
          depth: 0,
          overrideAccess: true,
        });
        if (course.status !== "published" || course.commerce !== "apply" || course.enrollmentOpen === false) {
          return "closed";
        }
        return { id: Number(course.id) };
      } catch {
        return "closed";
      }
    },
    async create(data) {
      const payload = await getPayloadClient();
      await payload.create({
        collection: "cohort-applications",
        overrideAccess: true,
        data: {
          name: data.name,
          email: data.email,
          phone: data.phone,
          country: data.country,
          role: data.role,
          level: data.level,
          linkedin: data.linkedin || undefined,
          portfolio: data.portfolio || undefined,
          goals: data.goals,
          source: data.source || undefined,
          status: "received",
          member: typeof data.member === "number" ? data.member : undefined,
          course: data.course,
        },
      });
    },
    async opsAddress() {
      const settings = await getSiteSettings();
      return process.env.OPS_EMAIL ?? settings.email;
    },
    async siteName() {
      const settings = await getSiteSettings();
      return settings.name;
    },
    async sendOps(args) {
      const delivery = await sendEmail(args);
      return { sent: emailWasSent(delivery) };
    },
    async sendConfirm(args) {
      await sendEmail(args);
    },
  });
}

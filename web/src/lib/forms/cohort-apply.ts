import { z } from "zod";
import { isHoneypotFilled } from "@/lib/enquiries/schema";
import {
  hasJsonContentType,
  legacyFormError,
  publicFormRateLimit,
  readJsonBody,
  type FormErrorCode,
} from "@/lib/forms/guard";
import { readTurnstileToken, type TurnstileResult } from "@/lib/turnstile";

const schema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  phone: z.string().min(6),
  country: z.string().min(2),
  role: z.string().min(2),
  level: z.string().min(2),
  linkedin: z.string().optional(),
  portfolio: z.string().optional(),
  goals: z.string().min(10),
  source: z.string().optional(),
  website: z.string().optional(),
  course: z.coerce.number().int().positive().optional(),
});

export type CohortApplication = z.infer<typeof schema>;

export type CohortApplyDeps = {
  clientIp: (request: Request) => string;
  limit: (args: { key: string; limit: number; windowMs: number }) => Promise<
    { ok: true } | { ok: false; retryAfterSec: number }
  >;
  verifyTurnstile: (args: { token: unknown; remoteIp?: string }) => Promise<TurnstileResult>;
  findMemberByEmail: (email: string) => Promise<{ id: number } | null>;
  findOpenCourse: (id: number) => Promise<{ id: number } | "closed">;
  create: (data: {
    name: string;
    email: string;
    phone: string;
    country: string;
    role: string;
    level: string;
    linkedin?: string;
    portfolio?: string;
    goals: string;
    source?: string;
    member?: number;
    course?: number;
  }) => Promise<void>;
  opsAddress: () => Promise<string>;
  siteName: () => Promise<string>;
  sendOps: (args: { to: string; subject: string; text: string }) => Promise<{ sent: boolean }>;
  sendConfirm: (args: { to: string; subject: string; text: string }) => Promise<void>;
};

function json(body: unknown, status = 200, headers?: HeadersInit) {
  return Response.json(body, { status, headers });
}

const skipFields = new Set(["website", "turnstileToken", "cf-turnstile-response"]);

export function applicationEmailText(data: CohortApplication): string {
  return Object.entries(data)
    .filter(([key]) => !skipFields.has(key))
    .map(([key, value]) => `${key}: ${value ?? ""}`)
    .join("\n");
}

/**
 * Order matches the enquiries handler: rate limit, JSON content type, parse,
 * honeypot, Turnstile, validation, then the database and the emails. Nothing
 * is stored or sent when an earlier step fails.
 *
 * `/apply` posts `application/json` today, so a non-JSON content type returns
 * 415. Do not change that form to multipart without updating this handler.
 */
export async function handleCohortApply(request: Request, deps: CohortApplyDeps): Promise<Response> {
  const ip = deps.clientIp(request);
  const limited = await deps.limit({ key: `cohort-apply:${ip}`, ...publicFormRateLimit });
  if (!limited.ok) return legacyFormError("rate_limited", limited.retryAfterSec);

  if (!hasJsonContentType(request)) return legacyFormError("unsupported_media_type");

  const read = await readJsonBody(request);
  if (!read.ok) return legacyFormError("invalid_json");
  const body = read.body;

  if (isHoneypotFilled(body)) return json({ ok: true });

  const verified = await deps.verifyTurnstile({ token: readTurnstileToken(body), remoteIp: ip });
  if (!verified.ok) return legacyFormError(verified.code as FormErrorCode);

  const parsed = schema.safeParse(body);
  if (!parsed.success) return json({ error: "Invalid form data." }, 400);

  const data = parsed.data;

  try {
    const existingMember = await deps.findMemberByEmail(data.email);

    let courseId: number | undefined;
    if (data.course) {
      const course = await deps.findOpenCourse(data.course);
      if (course === "closed") {
        return json({ error: "That program is not open for applications." }, 400);
      }
      courseId = course.id;
    }

    await deps.create({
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
      member: existingMember?.id,
      course: courseId,
    });

    const ops = await deps.opsAddress();
    const opsMail = await deps.sendOps({
      to: ops,
      subject: `Program application: ${data.name}`,
      text: applicationEmailText(data),
    });

    if (opsMail.sent) {
      const name = await deps.siteName();
      await deps.sendConfirm({
        to: data.email,
        subject: "We received your TSA application",
        text: `Hi ${data.name},\n\nThanks for applying. Our team will review your application and follow up within 3 to 5 business days.\n\n${name}`,
      });
    }

    return json({ ok: true, emailed: opsMail.sent });
  } catch (error) {
    console.error(error);
    return json({ error: "Server error." }, 500);
  }
}


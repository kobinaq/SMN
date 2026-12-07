import { enquiryRateLimit } from "@/lib/enquiries/options";
import { isHoneypotFilled, parseEnquiryBody, type EnquiryInput } from "@/lib/enquiries/schema";
import { hasJsonContentType, readJsonBody } from "@/lib/forms/guard";
import { readTurnstileToken, type TurnstileResult } from "@/lib/turnstile";

export type EnquiryDeps = {
  /** Trusted client address (see src/lib/client-ip.ts). */
  clientKey: (request: Request) => string;
  limit: (args: { key: string; limit: number; windowMs: number }) => Promise<
    | { ok: true }
    | { ok: false; retryAfterSec: number }
  >;
  verifyTurnstile: (args: { token: unknown; remoteIp?: string }) => Promise<TurnstileResult>;
  findNewsletterDuplicate: (email: string) => Promise<boolean>;
  create: (input: EnquiryInput) => Promise<{ id: number | string }>;
  notify: (input: EnquiryInput, id: number | string) => Promise<void>;
  confirm: (input: EnquiryInput, id: number | string) => Promise<void>;
  subscribe: (email: string) => Promise<void>;
};

function json(body: unknown, status: number, headers?: HeadersInit) {
  return Response.json(body, { status, headers });
}

async function quietly(label: string, task: () => Promise<void>) {
  try {
    await task();
  } catch (error) {
    console.error(label, error);
  }
}

/**
 * Order matters: rate limit, content type, JSON, honeypot, Turnstile, validation,
 * then the database and the emails. Nothing is stored or sent when an earlier
 * step fails.
 */
export async function handleEnquiry(request: Request, deps: EnquiryDeps): Promise<Response> {
  const ip = deps.clientKey(request);
  const limited = await deps.limit({
    key: `enquiries:${ip}`,
    limit: enquiryRateLimit.limit,
    windowMs: enquiryRateLimit.windowMs,
  });
  if (!limited.ok) {
    return json(
      { ok: false, error: "rate_limited" },
      429,
      { "Retry-After": String(limited.retryAfterSec) },
    );
  }

  if (!hasJsonContentType(request)) {
    return json({ ok: false, error: "unsupported_media_type" }, 415);
  }

  const read = await readJsonBody(request);
  if (!read.ok) return json({ ok: false, error: "invalid_json", fieldErrors: {} }, 400);
  const body = read.body;

  if (isHoneypotFilled(body)) return json({ ok: true }, 200);

  const verified = await deps.verifyTurnstile({ token: readTurnstileToken(body), remoteIp: ip });
  if (!verified.ok) return json({ ok: false, error: verified.code }, verified.status);

  const parsed = parseEnquiryBody(body);
  if (!parsed.ok) {
    return json({ ok: false, error: "validation_error", fieldErrors: parsed.fieldErrors }, 400);
  }

  const input = parsed.data;

  try {
    if (input.type === "newsletter") {
      const duplicate = await deps.findNewsletterDuplicate(input.email);
      if (duplicate) {
        await quietly("[enquiries] newsletter subscribe failed", () => deps.subscribe(input.email));
        return json({ ok: true }, 200);
      }
    }

    const created = await deps.create(input);
    if (input.type === "newsletter") {
      await quietly("[enquiries] newsletter subscribe failed", () => deps.subscribe(input.email));
    }
    await Promise.all([
      quietly("[enquiries] notification failed", () => deps.notify(input, created.id)),
      quietly("[enquiries] confirmation failed", () => deps.confirm(input, created.id)),
    ]);
    return json({ ok: true, id: String(created.id) }, 201);
  } catch (error) {
    console.error("[enquiries] store failed", error);
    return json({ ok: false, error: "server_error" }, 500);
  }
}

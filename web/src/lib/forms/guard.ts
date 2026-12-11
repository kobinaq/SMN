import { trustedClientIp } from "@/lib/client-ip";
import { rateLimitShared, type RateLimitResult } from "@/lib/rate-limit-store";
import { readTurnstileToken, verifyTurnstile, type TurnstileResult } from "@/lib/turnstile";

/** Shared limit for every public form: 8 requests per 15 minutes per client address. */
export const publicFormRateLimit = { limit: 8, windowMs: 15 * 60 * 1000 } as const;

export type FormErrorCode =
  | "rate_limited"
  | "unsupported_media_type"
  | "invalid_json"
  | "turnstile_failed"
  | "turnstile_unavailable";

export const formErrorStatus: Record<FormErrorCode, number> = {
  rate_limited: 429,
  unsupported_media_type: 415,
  invalid_json: 400,
  turnstile_failed: 400,
  turnstile_unavailable: 503,
};

const formErrorMessage: Record<FormErrorCode, string> = {
  rate_limited: "Too many attempts. Wait a minute and try again.",
  unsupported_media_type: "Unsupported content type.",
  invalid_json: "Invalid request.",
  turnstile_failed: "We couldn't verify you're human. Please try again.",
  turnstile_unavailable: "Verification is unavailable right now. Please try again later.",
};

/** True only for `application/json` (parameters such as charset are fine). */
export function hasJsonContentType(request: Request): boolean {
  const media = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  return media === "application/json";
}

export async function readJsonBody(
  request: Request,
): Promise<{ ok: true; body: unknown } | { ok: false }> {
  try {
    return { ok: true, body: await request.json() };
  } catch {
    return { ok: false };
  }
}

export type GuardDeps = {
  limit?: (args: { key: string; limit: number; windowMs: number }) => Promise<RateLimitResult>;
  clientIp?: (request: Request) => string;
  verifyTurnstile?: (args: { token: unknown; remoteIp?: string }) => Promise<TurnstileResult>;
};

/** Response in the legacy `{ error, code }` shape used by src/app/(site)/api/forms/*. */
export function legacyFormError(code: FormErrorCode, retryAfterSec?: number): Response {
  return Response.json(
    { error: formErrorMessage[code], code },
    {
      status: formErrorStatus[code],
      headers: code === "rate_limited" && retryAfterSec ? { "Retry-After": String(retryAfterSec) } : undefined,
    },
  );
}

/**
 * Guard for the older form routes. Runs, in order: shared rate limit, JSON
 * content type, JSON parse, Turnstile. The caller validates and writes only
 * after this returns `ok`, so nothing is stored or emailed on a failure here.
 */
export async function guardLegacyForm(
  request: Request,
  bucket: string,
  deps: GuardDeps = {},
): Promise<{ ok: true; body: unknown } | { ok: false; response: Response }> {
  const ip = (deps.clientIp ?? trustedClientIp)(request);
  const limited = await (deps.limit ?? rateLimitShared)({
    key: `${bucket}:${ip}`,
    ...publicFormRateLimit,
  });
  if (!limited.ok) return { ok: false, response: legacyFormError("rate_limited", limited.retryAfterSec) };

  if (!hasJsonContentType(request)) return { ok: false, response: legacyFormError("unsupported_media_type") };

  const parsed = await readJsonBody(request);
  if (!parsed.ok) return { ok: false, response: legacyFormError("invalid_json") };

  const verified = await (deps.verifyTurnstile ?? verifyTurnstile)({
    token: readTurnstileToken(parsed.body),
    remoteIp: ip,
  });
  if (!verified.ok) return { ok: false, response: legacyFormError(verified.code) };

  return { ok: true, body: parsed.body };
}

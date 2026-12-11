/**
 * Server-side Cloudflare Turnstile verification.
 *
 * Env: TURNSTILE_SECRET_KEY (server only).
 *
 * - Secret set: every submission must carry a token Cloudflare accepts. A
 *   missing or invalid token is `turnstile_failed` (400). If Cloudflare itself
 *   cannot be reached, the submission is rejected as `turnstile_unavailable` (503).
 * - Secret unset, in every environment including production: verification is
 *   skipped and a warning is logged (never a secret value). The forms keep
 *   working until the key is added.
 */

export const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

const MAX_TOKEN_LENGTH = 2048;
const TIMEOUT_MS = 5000;

export type TurnstileResult =
  | { ok: true; skipped?: boolean }
  | { ok: false; code: "turnstile_failed"; status: 400 }
  | { ok: false; code: "turnstile_unavailable"; status: 503 };

export type TurnstileDeps = {
  fetch?: typeof fetch;
  env?: Record<string, string | undefined>;
};

let warnedSkipped = false;

const failed: TurnstileResult = { ok: false, code: "turnstile_failed", status: 400 };
const unavailable: TurnstileResult = { ok: false, code: "turnstile_unavailable", status: 503 };

/** Token field sent by our client, or Cloudflare's own form field name. */
export function readTurnstileToken(body: unknown): unknown {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return undefined;
  const record = body as Record<string, unknown>;
  return record.turnstileToken ?? record["cf-turnstile-response"];
}

export async function verifyTurnstile(
  args: { token: unknown; remoteIp?: string },
  deps: TurnstileDeps = {},
): Promise<TurnstileResult> {
  const env = deps.env ?? process.env;
  const secret = env.TURNSTILE_SECRET_KEY?.trim();

  if (!secret) {
    if (!warnedSkipped) {
      warnedSkipped = true;
      console.warn("[turnstile] TURNSTILE_SECRET_KEY is not set; skipping verification.");
    }
    return { ok: true, skipped: true };
  }

  const token = typeof args.token === "string" ? args.token.trim() : "";
  if (!token || token.length > MAX_TOKEN_LENGTH) return failed;

  const form = new URLSearchParams({ secret, response: token });
  if (args.remoteIp && args.remoteIp !== "unknown") form.set("remoteip", args.remoteIp);

  try {
    const response = await (deps.fetch ?? fetch)(TURNSTILE_VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      console.error(`[turnstile] siteverify returned HTTP ${response.status}`);
      return unavailable;
    }
    const result = (await response.json()) as { success?: unknown; "error-codes"?: unknown };
    if (result.success === true) return { ok: true };
    console.warn("[turnstile] verification failed", result["error-codes"]);
    return failed;
  } catch {
    console.error("[turnstile] siteverify request failed");
    return unavailable;
  }
}

/** Test hook: lets the one-time skip warning fire again. */
export function resetTurnstileWarning() {
  warnedSkipped = false;
}

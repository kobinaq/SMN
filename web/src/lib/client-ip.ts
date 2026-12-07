import { isIP } from "node:net";

type EnvSource = Record<string, string | undefined>;

/** True on Vercel (build and runtime both set VERCEL; VERCEL_ENV is the fallback). */
export function isVercel(env: EnvSource = process.env): boolean {
  return Boolean(env.VERCEL) || Boolean(env.VERCEL_ENV);
}

function cleanIp(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed || trimmed.length > 64) return null;
  return isIP(trimmed) ? trimmed : null;
}

/**
 * The client address used for rate limiting and for Turnstile's `remoteip`.
 *
 * On Vercel the platform overwrites `x-real-ip` with the address it saw, so it
 * is the only header we trust there. A client-supplied `x-forwarded-for` is
 * IGNORED on Vercel, even when `x-real-ip` is missing (then the result is
 * "unknown", never a spoofable value).
 *
 * Off Vercel (local development, tests, self-hosting) we take the first
 * `x-forwarded-for` hop, then `x-real-ip`. Those headers are only as trustworthy
 * as the reverse proxy in front of the app: the proxy MUST overwrite them. If
 * the app is reachable directly, a client can send any value, which means it
 * can dodge the rate limit.
 */
export function trustedClientIp(request: Request, env: EnvSource = process.env): string {
  if (isVercel(env)) return cleanIp(request.headers.get("x-real-ip")) ?? "unknown";
  const forwarded = cleanIp(request.headers.get("x-forwarded-for")?.split(",")[0]);
  return forwarded ?? cleanIp(request.headers.get("x-real-ip")) ?? "unknown";
}

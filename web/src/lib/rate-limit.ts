import { trustedClientIp } from "@/lib/client-ip";

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

/**
 * In-memory fixed-window limiter. It is per server instance, so on Vercel it is
 * only a fallback (local development, tests, or when the shared Postgres store
 * is unavailable). Public forms use `rateLimitShared` from rate-limit-store.ts.
 */
export function rateLimit(args: { key: string; limit: number; windowMs: number }) {
  const now = Date.now();
  const current = buckets.get(args.key);
  if (!current || current.resetAt <= now) {
    buckets.set(args.key, { count: 1, resetAt: now + args.windowMs });
    return { ok: true as const };
  }
  if (current.count >= args.limit) {
    return {
      ok: false as const,
      retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }
  current.count += 1;
  return { ok: true as const };
}

/** Trusted client address. See client-ip.ts for what is and isn't trusted. */
export function clientKey(request: Request) {
  return trustedClientIp(request);
}

export function rateLimitedResponse(retryAfterSec: number) {
  return Response.json(
    { error: "Too many attempts. Wait a minute and try again." },
    { status: 429, headers: { "Retry-After": String(retryAfterSec) } },
  );
}

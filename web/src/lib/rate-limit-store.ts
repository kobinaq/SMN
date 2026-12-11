import { createHash } from "node:crypto";
import { rateLimit } from "@/lib/rate-limit";

export type RateLimitResult = { ok: true } | { ok: false; retryAfterSec: number };

export type RateLimitStore = {
  /** Count one hit in the window and return the new total for that window. */
  hit(keyHash: string, windowStart: number, expiresAt: Date): Promise<number>;
  /** Delete windows that have expired. */
  cleanup(): Promise<void>;
};

export type RateLimitDeps = {
  now?: () => number;
  random?: () => number;
  salt?: string;
  store?: RateLimitStore;
  /** Defaults to "DATABASE_URL is a Postgres URL". */
  usesPostgres?: boolean;
};

const CLEANUP_PROBABILITY = 0.02;
const GRACE_MS = 60_000;
const FALLBACK_SALT = "tsa-rate-limit";

let warnedFallback = false;

/**
 * Hash used as the stored key. Only this hash reaches the database: the raw
 * address is never stored or logged. The salt comes from RATE_LIMIT_SALT, then
 * PAYLOAD_SECRET, then a fixed constant (still hashed, but guessable for the
 * small IPv4 space, so set one of the first two).
 */
export function rateLimitKeyHash(key: string, salt = rateLimitSalt()): string {
  return createHash("sha256").update(`${salt}:${key}`).digest("hex");
}

function rateLimitSalt(env: Record<string, string | undefined> = process.env): string {
  return env.RATE_LIMIT_SALT || env.PAYLOAD_SECRET || FALLBACK_SALT;
}

type Queryable = { query: (text: string, values?: unknown[]) => Promise<{ rows: Array<Record<string, unknown>> }> };

function isPostgresUrl(url: string) {
  return url.startsWith("postgres://") || url.startsWith("postgresql://");
}

async function pool(): Promise<Queryable> {
  // Imported lazily so unit tests that inject a store never load the Payload config.
  const { getPayloadClient } = await import("@/lib/payload");
  const payload = await getPayloadClient();
  const found = (payload.db as unknown as { pool?: Queryable }).pool;
  if (!found || typeof found.query !== "function") throw new Error("no Postgres pool");
  return found;
}

export const postgresRateLimitStore: RateLimitStore = {
  async hit(keyHash, windowStart, expiresAt) {
    const db = await pool();
    const result = await db.query(
      `INSERT INTO "rate_limit_hits" ("key_hash", "window_start", "hits", "expires_at")
       VALUES ($1, $2, 1, $3)
       ON CONFLICT ("key_hash", "window_start")
       DO UPDATE SET "hits" = "rate_limit_hits"."hits" + 1
       RETURNING "hits"`,
      [keyHash, windowStart, expiresAt.toISOString()],
    );
    const hits = Number(result.rows[0]?.hits);
    if (!Number.isFinite(hits)) throw new Error("rate limit upsert returned no count");
    return hits;
  },
  async cleanup() {
    const db = await pool();
    await db.query(`DELETE FROM "rate_limit_hits" WHERE "expires_at" < now()`);
  },
};

/**
 * Fixed-window counter shared by every server instance through Postgres.
 * Falls back to the per-instance in-memory limiter when the database is not
 * Postgres (local SQLite, CI) or when the store call fails (for example the
 * table does not exist yet). It fails open on purpose: Turnstile is the main
 * bot defense, and a database blip must not take every public form down.
 */
export async function rateLimitShared(
  args: { key: string; limit: number; windowMs: number },
  deps: RateLimitDeps = {},
): Promise<RateLimitResult> {
  const usesPostgres = deps.usesPostgres ?? isPostgresUrl(process.env.DATABASE_URL || "");
  if (!deps.store && !usesPostgres) return rateLimit(args);

  const store = deps.store ?? postgresRateLimitStore;
  const now = (deps.now ?? Date.now)();
  const windowStart = Math.floor(now / args.windowMs) * args.windowMs;
  const windowEnd = windowStart + args.windowMs;
  const keyHash = rateLimitKeyHash(args.key, deps.salt ?? rateLimitSalt());

  try {
    const hits = await store.hit(keyHash, windowStart, new Date(windowEnd + GRACE_MS));
    if ((deps.random ?? Math.random)() < CLEANUP_PROBABILITY) {
      void store.cleanup().catch(() => undefined);
    }
    if (hits > args.limit) {
      return { ok: false, retryAfterSec: Math.max(1, Math.ceil((windowEnd - now) / 1000)) };
    }
    return { ok: true };
  } catch {
    if (!warnedFallback) {
      warnedFallback = true;
      console.warn("[rate-limit] shared store unavailable; using the in-memory limiter on this instance");
    }
    return rateLimit(args);
  }
}

/** Test hook: lets the fallback warning fire again. */
export function resetRateLimitWarning() {
  warnedFallback = false;
}

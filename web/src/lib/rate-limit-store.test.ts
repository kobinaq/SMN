import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  rateLimitKeyHash,
  rateLimitShared,
  resetRateLimitWarning,
  type RateLimitStore,
} from "@/lib/rate-limit-store";

/** One shared map stands in for the Postgres table that every instance uses. */
function sharedStore() {
  const rows = new Map<string, number>();
  const store: RateLimitStore & { cleanup: ReturnType<typeof vi.fn>; rows: typeof rows } = {
    rows,
    async hit(keyHash, windowStart) {
      const id = `${keyHash}:${windowStart}`;
      const next = (rows.get(id) ?? 0) + 1;
      rows.set(id, next);
      return next;
    },
    cleanup: vi.fn(async () => undefined),
  };
  return store;
}

const base = { windowMs: 60_000, limit: 2 };
const salt = "test-salt";

beforeEach(() => {
  resetRateLimitWarning();
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});
afterEach(() => vi.restoreAllMocks());

describe("rateLimitShared", () => {
  it("blocks the same address across instances and allows a different one", async () => {
    const store = sharedStore();
    const now = () => 1_000_000;
    const instanceA = (key: string) => rateLimitShared({ ...base, key }, { store, now, salt, random: () => 1 });
    const instanceB = (key: string) => rateLimitShared({ ...base, key }, { store, now, salt, random: () => 1 });

    expect((await instanceA("enquiries:203.0.113.9")).ok).toBe(true);
    expect((await instanceB("enquiries:203.0.113.9")).ok).toBe(true);
    const blocked = await instanceA("enquiries:203.0.113.9");
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.retryAfterSec).toBeGreaterThan(0);
    expect((await instanceB("enquiries:203.0.113.9")).ok).toBe(false);
    expect((await instanceB("enquiries:198.51.100.7")).ok).toBe(true);
  });

  it("keeps forms in separate buckets", async () => {
    const store = sharedStore();
    const deps = { store, now: () => 5_000, salt, random: () => 1 };
    await rateLimitShared({ ...base, key: "enquiries:1.1.1.1" }, deps);
    await rateLimitShared({ ...base, key: "enquiries:1.1.1.1" }, deps);
    expect((await rateLimitShared({ ...base, key: "contact:1.1.1.1" }, deps)).ok).toBe(true);
  });

  it("resets when the window rolls over, and reports the wait until then", async () => {
    const store = sharedStore();
    let time = 120_000 + 10_000;
    const deps = { store, now: () => time, salt, random: () => 1 };
    const key = "enquiries:203.0.113.9";
    await rateLimitShared({ ...base, key }, deps);
    await rateLimitShared({ ...base, key }, deps);
    const blocked = await rateLimitShared({ ...base, key }, deps);
    expect(blocked).toEqual({ ok: false, retryAfterSec: 50 });
    time = 180_000;
    expect((await rateLimitShared({ ...base, key }, deps)).ok).toBe(true);
  });

  it("stores only a salted sha256 and never the raw address", async () => {
    const store = sharedStore();
    await rateLimitShared({ ...base, key: "enquiries:203.0.113.9" }, { store, now: () => 1, salt, random: () => 1 });
    const stored = [...store.rows.keys()].join("|");
    expect(stored).not.toContain("203.0.113.9");
    expect(stored).not.toContain("enquiries");
    const hash = rateLimitKeyHash("enquiries:203.0.113.9", salt);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(stored.startsWith(hash)).toBe(true);
    expect(rateLimitKeyHash("enquiries:203.0.113.9", "other-salt")).not.toBe(hash);
  });

  it("cleans up old windows on a small share of calls and ignores cleanup errors", async () => {
    const store = sharedStore();
    store.cleanup.mockRejectedValue(new Error("db busy"));
    const key = "enquiries:1.2.3.4";
    await rateLimitShared({ ...base, key }, { store, now: () => 1, salt, random: () => 0.5 });
    expect(store.cleanup).not.toHaveBeenCalled();
    const result = await rateLimitShared({ ...base, key }, { store, now: () => 1, salt, random: () => 0.01 });
    expect(store.cleanup).toHaveBeenCalledOnce();
    expect(result.ok).toBe(true);
  });

  it("falls back to the in-memory limiter when the store throws (for example the table is missing)", async () => {
    const store: RateLimitStore = {
      hit: async () => {
        throw new Error('relation "rate_limit_hits" does not exist');
      },
      cleanup: async () => undefined,
    };
    const key = `enquiries:fallback-${Math.random()}`;
    const deps = { store, salt };
    expect((await rateLimitShared({ ...base, key }, deps)).ok).toBe(true);
    expect((await rateLimitShared({ ...base, key }, deps)).ok).toBe(true);
    expect((await rateLimitShared({ ...base, key }, deps)).ok).toBe(false);
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(String(vi.mocked(console.warn).mock.calls[0][0])).not.toContain(key);
  });

  it("uses the in-memory limiter when the database is not Postgres", async () => {
    const key = `enquiries:sqlite-${Math.random()}`;
    const deps = { usesPostgres: false };
    expect((await rateLimitShared({ ...base, key }, deps)).ok).toBe(true);
    expect((await rateLimitShared({ ...base, key }, deps)).ok).toBe(true);
    expect((await rateLimitShared({ ...base, key }, deps)).ok).toBe(false);
  });
});

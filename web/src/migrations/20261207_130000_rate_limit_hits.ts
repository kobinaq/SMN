import type { MigrateDownArgs, MigrateUpArgs } from "@payloadcms/db-postgres";
import { sql } from "@payloadcms/db-postgres";

/**
 * Shared rate-limit store for the public forms (src/lib/rate-limit-store.ts).
 *
 * One fixed-window counter per (salted hash of client address and form,
 * window start). The raw address is never stored. Rows are deleted by the app
 * once their window has expired.
 *
 * Additive and idempotent: only CREATE ... IF NOT EXISTS, so a second run
 * changes nothing. Payload does not manage this table.
 *
 * `down` is intentionally empty.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "rate_limit_hits" (
      "key_hash" text NOT NULL,
      "window_start" bigint NOT NULL,
      "hits" integer DEFAULT 0 NOT NULL,
      "expires_at" timestamp(3) with time zone NOT NULL,
      PRIMARY KEY ("key_hash", "window_start")
    );
    CREATE INDEX IF NOT EXISTS "rate_limit_hits_expires_at_idx" ON "rate_limit_hits" USING btree ("expires_at");
  `);
}

export async function down(_args: MigrateDownArgs): Promise<void> {
  // No-op. See the file comment.
}

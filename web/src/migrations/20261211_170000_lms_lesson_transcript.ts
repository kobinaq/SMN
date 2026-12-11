import type { MigrateDownArgs, MigrateUpArgs } from "@payloadcms/db-postgres";
import { sql } from "@payloadcms/db-postgres";

/**
 * Phase 5: lms-lessons gains an optional `transcript` textarea so learners on
 * costly data can read a lesson instead of streaming its video.
 *
 * Additive and idempotent: ADD COLUMN IF NOT EXISTS on lms_lessons only (the
 * collection has no versions or locale tables). `down` is intentionally empty
 * so a rollback never removes transcripts staff have written.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "lms_lessons" ADD COLUMN IF NOT EXISTS "transcript" varchar;
  `);
}

export async function down(_args: MigrateDownArgs): Promise<void> {
  // No-op. See the file comment.
}

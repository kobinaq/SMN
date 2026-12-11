import type { MigrateDownArgs, MigrateUpArgs } from "@payloadcms/db-postgres";
import { sql } from "@payloadcms/db-postgres";

/**
 * Phase 4: staff "mark handled" record on payments (handledAt, handledBy,
 * handledNote). Bookkeeping only; status stays needs_refund.
 *
 * Additive and idempotent: ADD COLUMN IF NOT EXISTS, the FK behind a
 * duplicate_object guard, CREATE INDEX IF NOT EXISTS. `down` is intentionally empty.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "handled_at" timestamp(3) with time zone;
    ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "handled_by_id" integer;
    ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "handled_note" varchar;

    DO $$ BEGIN
      ALTER TABLE "payments" ADD CONSTRAINT "payments_handled_by_id_users_id_fk"
        FOREIGN KEY ("handled_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$;

    CREATE INDEX IF NOT EXISTS "payments_handled_by_idx" ON "payments" USING btree ("handled_by_id");
  `);
}

export async function down(_args: MigrateDownArgs): Promise<void> {
  // No-op. See the file comment.
}

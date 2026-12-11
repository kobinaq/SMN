import type { MigrateDownArgs, MigrateUpArgs } from "@payloadcms/db-postgres";
import { sql } from "@payloadcms/db-postgres";

/**
 * One One-on-One enrollment per payment.
 *
 * Delivery of a paid One-on-One looks for an existing enrollment with the same
 * member and Paystack reference, then inserts. If two deliveries ever overlap
 * (a lapsed lease, a late first runner), both could pass the lookup. This
 * partial unique index makes the second insert fail, and delivery then treats
 * it as already delivered.
 *
 * Key: (member_id, payment_id), limited to One-on-One rows that have a payment.
 * - Per payment, not per member: a member may book One-on-One again later
 *   (after a completed or cancelled session), which is a new payment.
 * - Staff grants and enquiry conversions have no payment, so they are excluded.
 *
 * Additive and idempotent: CREATE UNIQUE INDEX IF NOT EXISTS only.
 * `down` is intentionally empty (dropping the index is not needed to roll back).
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS "enrollments_one_on_one_member_payment_uniq"
      ON "enrollments" USING btree ("member_id", "payment_id")
      WHERE "offering" = 'one-on-one' AND "payment_id" IS NOT NULL;
  `);
}

export async function down(_args: MigrateDownArgs): Promise<void> {
  // No-op. See the file comment.
}

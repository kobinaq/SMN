import { rmSync } from "node:fs";
import { afterAll, describe, expect, it } from "vitest";

const DB_FILE = "/tmp/staff-today-roles.test.db";

/**
 * The Today page (/staff) loads its nav badges and snapshot with the signed-in
 * staff user's access. Every role must get through without a Forbidden (403)
 * or a crash (500). Runs against a throwaway local SQLite file, never Postgres.
 */
describe("/staff Today data for every staff role", () => {
  afterAll(() => rmSync(DB_FILE, { force: true }));

  it("loads badges and the snapshot for all roles without throwing", async () => {
    rmSync(DB_FILE, { force: true });
    process.env.DATABASE_URL = `file:${DB_FILE}`;
    process.env.PAYLOAD_DB_PUSH = "true";
    process.env.PAYLOAD_SECRET = "local-test-secret-not-real";
    const { getPayload } = await import("payload");
    const config = (await import("@/payload.config")).default;
    const { getAdminOpsSnapshot, getAdminWorkspaceBadges } = await import("@/lib/admin-dashboard");
    const { staffRoles } = await import("@/lib/staff-permissions");
    const payload = await getPayload({ config });

    const failures: string[] = [];
    for (const role of staffRoles) {
      const user = await payload.create({
        collection: "users",
        data: { email: `${role}@example.com`, password: "Passw0rd-local-1", role },
        overrideAccess: true,
      });
      const auth = { ...user, collection: "users" as const };
      for (const [name, fn] of [["badges", getAdminWorkspaceBadges], ["snapshot", getAdminOpsSnapshot]] as const) {
        try {
          await fn(payload, auth);
        } catch (error) {
          failures.push(`${role} ${name}: ${(error as Error).message}`);
        }
      }
    }
    expect(failures).toEqual([]);
    if (typeof payload.db.destroy === "function") await payload.db.destroy();
  }, 120000);
});

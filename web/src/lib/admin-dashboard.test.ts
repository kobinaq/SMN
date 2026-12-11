import { readFileSync } from "node:fs";
import { Forbidden } from "payload";
import { describe, expect, it, vi } from "vitest";
import { domains, enforceStaffPermissions } from "@/lib/admin-permission-config";
import { guardPayload } from "@/lib/admin-dashboard";
import { canStaff, staffRoles, type StaffRole } from "@/lib/staff-permissions";

/** Collections the Today page and nav badges query, read from the source so new queries are covered. */
const queried = Array.from(
  new Set(
    [...readFileSync(new URL("./admin-dashboard.ts", import.meta.url), "utf8").matchAll(/collection: "([a-z-]+)"/g)].map(
      (m) => m[1],
    ),
  ),
);

describe("staff role matrix for the Today page", () => {
  it("covers a real list of queried collections", () => {
    expect(queried).toEqual(expect.arrayContaining(["members", "lms-courses", "opportunity-sources", "audit-events"]));
  });

  it("lets support read every collection behind the Learning and Jobs nav it is shown", () => {
    for (const slug of queried) {
      if (!domains[slug]) continue;
      // Support sees Today, Learning, People, Mentorship, Jobs and Certificates (layout.tsx).
      expect(domains[slug].read, slug).toContain("support");
    }
  });

  it("evaluates support read access as allowed through the real access wrapper", async () => {
    const collections = enforceStaffPermissions(
      ["lms-courses", "lms-modules", "lms-lessons", "opportunity-sources"].map((slug) => ({
        slug,
        fields: [],
        access: { read: ({ req }: { req: { user?: { collection?: string } | null } }) => req.user?.collection === "users" },
      })) as never,
    );
    for (const c of collections) {
      const read = c.access!.read as (a: unknown) => Promise<unknown>;
      expect(await read({ req: { user: { collection: "users", role: "support" } } }), c.slug).toBe(true);
    }
  });

  it("keeps support from writing learning content", () => {
    expect(domains["lms-courses"].write).not.toContain("support");
    expect(canStaff({ collection: "users", role: "support" }, ...domains["lms-courses"].write)).toBe(false);
  });

  it("lists which roles see which nav groups", () => {
    const seen = (role: StaffRole, ...allowed: StaffRole[]) => canStaff({ collection: "users", role }, ...allowed);
    expect(staffRoles.filter((r) => seen(r, "learning", "content", "support"))).toEqual(
      ["super-admin", "content", "learning", "support"],
    );
  });
});

describe("guardPayload", () => {
  it("counts a collection the role cannot read as empty instead of throwing", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const raw = {
      count: vi.fn().mockRejectedValue(new Forbidden()),
      find: vi.fn().mockRejectedValue(new Forbidden()),
    };
    const guarded = guardPayload(raw as never);
    expect(await guarded.count({ collection: "lms-courses" })).toEqual({ totalDocs: 0 });
    expect((await guarded.find({ collection: "lms-courses" })).docs).toEqual([]);
    expect(warn).toHaveBeenCalledWith("[staff-dashboard] not permitted to read", "lms-courses");
    warn.mockRestore();
  });

  it("still throws real errors", async () => {
    const raw = { count: vi.fn().mockRejectedValue(new Error("database is down")) };
    await expect(guardPayload(raw as never).count({ collection: "members" })).rejects.toThrow("database is down");
  });

  it("passes results through when access is allowed", async () => {
    const raw = { count: vi.fn().mockResolvedValue({ totalDocs: 4 }) };
    expect(await guardPayload(raw as never).count({ collection: "members" })).toEqual({ totalDocs: 4 });
  });
});

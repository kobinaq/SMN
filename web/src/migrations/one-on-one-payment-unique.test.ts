import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { migrations } from "./index";

const source = readFileSync(new URL("./20261211_150000_one_on_one_payment_unique.ts", import.meta.url), "utf8");

describe("one-on-one payment unique migration", () => {
  it("is registered in the migrations index", () => {
    expect(migrations.map((m) => m.name)).toContain("20261211_150000_one_on_one_payment_unique");
  });

  it("only adds a partial unique index, idempotently", () => {
    expect(source).toMatch(/CREATE UNIQUE INDEX IF NOT EXISTS "enrollments_one_on_one_member_payment_uniq"/);
    expect(source).toMatch(/\("member_id", "payment_id"\)/);
    expect(source).toMatch(/WHERE "offering" = 'one-on-one' AND "payment_id" IS NOT NULL/);
    expect(source).not.toMatch(/\b(DROP|DELETE|TRUNCATE|UPDATE|ALTER)\b/i);
  });
});

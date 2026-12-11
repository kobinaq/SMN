import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { migrations } from "./index";

const name = "20261211_120000_payments_handled";
const code = readFileSync(new URL(`./${name}.ts`, import.meta.url), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/^\s*(--|\/\/).*$/gm, "")
  .replace(/ON\s+(DELETE|UPDATE)\s+(set\s+null|no\s+action)/gi, "");

describe("payments_handled migration", () => {
  it("is registered right before the later one_on_one_payment_unique migration", () => {
    const names = migrations.map((m) => m.name);
    const at = names.indexOf(name);
    expect(at).toBeGreaterThan(-1);
    expect(names[at + 1]).toBe("20261211_150000_one_on_one_payment_unique");
  });

  it("is additive and idempotent", () => {
    for (const word of ["DROP", "DELETE", "TRUNCATE", "RENAME", "UPDATE", "INSERT"]) {
      expect(code, word).not.toMatch(new RegExp(`\\b${word}\\b`, "i"));
    }
    const adds = code.match(/ADD\s+COLUMN\b/gi) ?? [];
    expect(adds).toHaveLength(3);
    expect(code.match(/ADD\s+COLUMN\s+IF\s+NOT\s+EXISTS\b/gi)).toHaveLength(3);
    expect(code).toMatch(/CREATE\s+INDEX\s+IF\s+NOT\s+EXISTS/i);
    expect(code).toMatch(/EXCEPTION\s+WHEN\s+duplicate_object/i);
  });

  it("has a no-op down", async () => {
    await expect(migrations.find((m) => m.name === name)!.down({} as never)).resolves.toBeUndefined();
  });
});

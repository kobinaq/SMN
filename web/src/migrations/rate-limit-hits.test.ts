import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { migrations } from "./index";

const name = "20261207_130000_rate_limit_hits";

const code = readFileSync(new URL(`./${name}.ts`, import.meta.url), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/^\s*(--|\/\/).*$/gm, "");

describe("rate_limit_hits migration", () => {
  it("is registered", () => {
    expect(migrations.some((m) => m.name === name)).toBe(true);
  });

  it("is additive and idempotent", () => {
    for (const word of ["DROP", "DELETE", "TRUNCATE", "RENAME", "UPDATE", "INSERT", "ALTER"]) {
      expect(code, word).not.toMatch(new RegExp(`\\b${word}\\b`, "i"));
    }
    const creates = code.match(/CREATE\s+(TABLE|INDEX)\b/gi) ?? [];
    expect(creates).toHaveLength(2);
    expect(code.match(/CREATE\s+(TABLE|INDEX)\s+IF\s+NOT\s+EXISTS\b/gi)).toHaveLength(2);
  });

  it("has a no-op down", async () => {
    const migration = migrations.find((m) => m.name === name)!;
    await expect(migration.down({} as never)).resolves.toBeUndefined();
  });
});

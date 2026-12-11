import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { migrations } from "./index";

const name = "20261211_170000_lms_lesson_transcript";
const code = readFileSync(new URL(`./${name}.ts`, import.meta.url), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/^\s*(--|\/\/).*$/gm, "");

describe("lms_lesson_transcript migration", () => {
  it("is registered last, after one_on_one_payment_unique", () => {
    const names = migrations.map((m) => m.name);
    const at = names.indexOf(name);
    expect(at).toBeGreaterThan(-1);
    expect(names[at - 1]).toBe("20261211_150000_one_on_one_payment_unique");
  });

  it("only adds the transcript column, idempotently", () => {
    for (const word of ["DROP", "DELETE", "TRUNCATE", "RENAME", "UPDATE", "INSERT"]) {
      expect(code, word).not.toMatch(new RegExp(`\\b${word}\\b`, "i"));
    }
    expect(code.match(/ADD\s+COLUMN\b/gi)).toHaveLength(1);
    expect(code).toMatch(/ALTER TABLE "lms_lessons" ADD COLUMN IF NOT EXISTS "transcript" varchar/);
  });

  it("has a no-op down", async () => {
    await expect(migrations.find((m) => m.name === name)!.down({} as never)).resolves.toBeUndefined();
  });
});

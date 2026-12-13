import { describe, expect, it } from "vitest";
import { cedisLabel, cedisToPesewas, pesewasToCedis } from "./money";

describe("cedisToPesewas", () => {
  it.each([
    ["1500", 150000],
    ["1500.5", 150050],
    ["1500.50", 150050],
    ["1,500", 150000],
    ["GH₵ 2,000.05", 200005],
    ["0", 0],
    [1500, 150000],
  ])("%j -> %d", (input, expected) => {
    expect(cedisToPesewas(input)).toEqual({ ok: true, value: expected });
  });

  it.each(["", "  ", null, undefined])("%j means not priced", (input) => {
    expect(cedisToPesewas(input)).toEqual({ ok: true, value: null });
  });

  it.each(["-5", "12.345", "abc", "1e3", "1.2.3", "9999999999999999", "1000001"])("refuses %j", (input) => {
    expect(cedisToPesewas(input).ok).toBe(false);
  });
});

describe("pesewasToCedis", () => {
  it.each([
    [150000, "1500"],
    [150050, "1500.50"],
    [5, "0.05"],
    [null, ""],
  ])("%j -> %j", (input, expected) => {
    expect(pesewasToCedis(input)).toBe(expected);
  });

  it("round-trips", () => {
    for (const value of [0, 1, 99, 100, 123456]) {
      expect(cedisToPesewas(pesewasToCedis(value))).toEqual({ ok: true, value });
    }
  });
});

describe("cedisLabel", () => {
  it("labels prices and blanks", () => {
    expect(cedisLabel(150000)).toBe("GH₵1,500");
    expect(cedisLabel(150050)).toBe("GH₵1,500.50");
    expect(cedisLabel(null)).toBe("Not priced");
    expect(cedisLabel(0)).toBe("Free");
  });
});

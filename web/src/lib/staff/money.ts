/**
 * Staff type prices in cedis; the catalogue stores whole pesewas (GH₵1 = 100).
 * These two helpers are the only place the conversion happens.
 */

export type PesewasInput = { ok: true; value: number | null } | { ok: false; error: string };

const CEDIS = /^\d+(\.\d{1,2})?$/;
/** GH₵1,000,000. Far above any program price, and well inside safe integers. */
const MAX_CEDIS = 1_000_000;

/** "1,500.50" -> 150050. Blank -> null (not priced). Anything else is refused. */
export function cedisToPesewas(input: unknown): PesewasInput {
  if (input == null) return { ok: true, value: null };
  if (typeof input === "number") input = String(input);
  if (typeof input !== "string") return { ok: false, error: "Enter the price in cedis, like 1500 or 1500.50." };
  const text = input.trim().replace(/^GH₵\s*/i, "").replace(/,/g, "");
  if (!text) return { ok: true, value: null };
  if (!CEDIS.test(text)) return { ok: false, error: "Enter the price in cedis, like 1500 or 1500.50." };
  const [whole, fraction = ""] = text.split(".");
  if (Number(whole) > MAX_CEDIS) return { ok: false, error: "That price is too high. Check the number of zeros." };
  return { ok: true, value: Number(whole) * 100 + Number(fraction.padEnd(2, "0")) };
}

/** 150050 -> "1500.50", 150000 -> "1500", null -> "". */
export function pesewasToCedis(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "";
  const whole = Math.trunc(value / 100);
  const rest = Math.abs(value % 100);
  return rest ? `${whole}.${String(rest).padStart(2, "0")}` : String(whole);
}

/** Price for a staff table: "GH₵1,500", "Free" (the site skips checkout) or "Not priced". */
export function cedisLabel(value: number | null | undefined): string {
  if (value == null) return "Not priced";
  if (value === 0) return "Free";
  const amount = value / 100;
  return `GH₵${amount.toLocaleString("en-GH", { minimumFractionDigits: value % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
}

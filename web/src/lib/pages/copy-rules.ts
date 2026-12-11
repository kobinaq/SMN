/**
 * Shared checks for public page copy modules (rebuild tickets T8 to T10).
 * Tab 5 rules: no em dashes, no old SMN name, no hire / intern / job or
 * placement promises, no guaranteed outcomes.
 */

export const bannedCopyPatterns: Array<[string, RegExp]> = [
  ["em dash", /\u2014|&mdash;/],
  ["SMN name", /\bSMN\b|Social Marketers/i],
  ["hire copy", /\bhir(e|ing)\b/i],
  ["intern copy", /\bintern(s|ship|ships)?\b/i],
  ["job copy", /\bjobs?\b|placement/i],
  ["guarantee", /guarantee/i],
];

/**
 * Extra rules for coded page copy only. Fees and dates are staff-set data
 * (Courses, Cohorts, CMS blocks), so a code module must not hard-code them.
 * CMS and block content is exempt: prices and dates are allowed there.
 */
export const codeOnlyCopyPatterns: Array<[string, RegExp]> = [
  ["price", /GH₵|\bGHS\b|\$\s?\d|\bfees?\b/i],
  ["date", /\bcohort date\b|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}\b|\b\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b|\b\d{4}-\d{2}-\d{2}\b/i],
];

/** Every string value inside a copy module, however deeply nested. */
export function collectStrings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(collectStrings);
  if (value && typeof value === "object") return Object.values(value).flatMap(collectStrings);
  return [];
}

function scan(module: Record<string, unknown>, patterns: Array<[string, RegExp]>): string[] {
  const problems: string[] = [];
  for (const text of collectStrings(module)) {
    for (const [rule, pattern] of patterns) {
      if (pattern.test(text)) problems.push(`${rule}: ${text}`);
    }
  }
  return problems;
}

/**
 * Returns "rule: text" for each string that breaks a copy rule.
 * These rules apply to every copy source, CMS and block content included.
 * Prices and dates are allowed here.
 */
export function findCopyViolations(module: Record<string, unknown>): string[] {
  return scan(module, bannedCopyPatterns);
}

/** Same as findCopyViolations plus the code-only price and date bans. */
export function findCodeCopyViolations(module: Record<string, unknown>): string[] {
  return scan(module, [...bannedCopyPatterns, ...codeOnlyCopyPatterns]);
}

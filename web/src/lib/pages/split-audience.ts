/**
 * Splits an audience line into who and what, for labeled rows:
 * "Business owners who want to…" becomes ["Business owners", "Who want to…"].
 * A line with no clear break stays whole as the label, so no wording is lost
 * or invented. A trailing comma from the source copy becomes a period.
 */
const BREAK_WORDS = [
  "building",
  "developing",
  "who",
  "investing",
  "looking",
  "wanting",
  "seeking",
  "preparing",
  "transitioning",
];

const pattern = new RegExp(`^(.+?)\\s+(${BREAK_WORDS.join("|")})\\s+(.+)$`, "i");

export function splitAudience(line: string): [string, string | undefined] {
  const clean = line.trim().replace(/,$/, ".");
  const match = clean.match(pattern);
  if (!match) return [clean, undefined];
  const [, who, verb, rest] = match;
  return [who, `${verb.charAt(0).toUpperCase()}${verb.slice(1)} ${rest}`];
}

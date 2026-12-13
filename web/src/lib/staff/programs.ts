/** Shared labels for the staff Programs screens. */

export const PROGRAMS_HREF = "/staff/website/programs";
/** Who may open and edit the programs catalogue. super-admin always passes. */
export const PROGRAMS_ROLES = ["content", "learning"] as const;

const cohortStatusLabels: Record<string, string> = {
  draft: "Draft (hidden)",
  open: "Open (shown)",
  full: "Full",
  running: "Running",
  finished: "Finished",
};

export function cohortStatusLabel(status: unknown): string {
  return cohortStatusLabels[String(status)] ?? String(status || "-");
}

export function programStatusLabel(status: unknown): string {
  return status === "published" ? "Shown" : "Hidden";
}

export function staffDate(value: unknown): string {
  if (typeof value !== "string" || !value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("en-GH", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Accra" });
}

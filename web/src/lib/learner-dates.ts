/**
 * Dates in the learner area. Learners are in Ghana, so times show in Accra time
 * whatever time zone the server renders in.
 */
const TIME_ZONE = "Africa/Accra";

function parse(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "Thu 18 Dec, 10:00". */
export function formatSessionTime(value: string | null | undefined, fallback = "Date to be confirmed") {
  const date = parse(value);
  if (!date) return fallback;
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: TIME_ZONE,
  }).format(date);
}

/** "18 December 2026". */
export function formatLongDate(value: string | null | undefined, fallback = "") {
  const date = parse(value);
  if (!date) return fallback;
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: TIME_ZONE }).format(date);
}

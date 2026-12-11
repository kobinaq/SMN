/**
 * Data saver: one setting, kept on the device, that stops lesson videos from
 * streaming until the learner taps to load them. Default follows the
 * browser's Save-Data hint when the learner has not chosen.
 *
 * The choice lives in a first-party cookie (not localStorage) so the server
 * renders the right thing on the first paint and never starts a video the
 * learner asked to hold back. Pure helpers plus a tiny store for
 * useSyncExternalStore.
 */

export const DATA_SAVER_COOKIE = "tsa-data-saver";
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;
const CHANGE_EVENT = "tsa:data-saver-change";

export type DataSaverChoice = "on" | "off" | null;

export function parseDataSaverChoice(value: string | null | undefined): DataSaverChoice {
  return value === "on" || value === "off" ? value : null;
}

/** The learner's own choice wins; otherwise follow the Save-Data hint. */
export function resolveDataSaver(choice: DataSaverChoice, saveDataHint: boolean): boolean {
  if (choice === "on") return true;
  if (choice === "off") return false;
  return saveDataHint;
}

/** True for a `Save-Data: on` request header value. */
export function isSaveDataHeader(value: string | null | undefined): boolean {
  return (value || "").trim().toLowerCase() === "on";
}

/** The stored choice from a `Cookie` header or `document.cookie` string. */
export function choiceFromCookieString(cookies: string | null | undefined): DataSaverChoice {
  for (const part of (cookies || "").split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === DATA_SAVER_COOKIE) return parseDataSaverChoice(rest.join("="));
  }
  return null;
}

export function readDataSaverChoice(): DataSaverChoice {
  if (typeof document === "undefined") return null;
  return choiceFromCookieString(document.cookie);
}

export function writeDataSaverChoice(choice: "on" | "off") {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${DATA_SAVER_COOKIE}=${choice}; Path=/; Max-Age=${ONE_YEAR_SECONDS}; SameSite=Lax${secure}`;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function subscribeDataSaver(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => window.removeEventListener(CHANGE_EVENT, onChange);
}

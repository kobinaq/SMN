import { getServerURL } from "@/lib/server-url";

export type ResetAudience = "staff" | "member";

/** Payload's default forgot-password token lifetime (1 hour). */
export const RESET_LINK_LIFETIME = "1 hour";

const RESET_PATH: Record<ResetAudience, string> = {
  staff: "/staff/reset-password",
  member: "/reset-password",
};

/**
 * Link in the password-reset email. These are the app's own pages, not
 * Payload's `/admin/reset/:token`, which is retired (see the legacy admin
 * redirect). Built from the public site URL so it never points at localhost
 * or a deployment URL in production.
 */
export function resetPasswordUrl(audience: ResetAudience, token: string, serverURL = getServerURL()) {
  return `${serverURL.replace(/\/+$/, "")}${RESET_PATH[audience]}?token=${encodeURIComponent(token)}`;
}

export function resetPasswordEmail(audience: ResetAudience, url: string) {
  const who = audience === "staff" ? "your TSA staff account" : "your TSA account";
  const subject = audience === "staff" ? "Reset your TSA staff password" : "Reset your TSA password";
  const expiry = `The link works once and expires in ${RESET_LINK_LIFETIME}. If you asked for more than one, only the newest email works.`;
  const ignore = "If you did not request this, ignore the email.";
  const text = `Use this link to set a new password for ${who}.\n\n${url}\n\n${expiry}\n${ignore}`;
  // Plain text only on purpose: Resend click tracking rewrites links in HTML
  // bodies, and a rewritten reset link is a classic way for a reset to "not work".
  return { subject, text };
}

/** A signed-in staff member is sent to the dashboard only when the page has no reset token. */
export function shouldBounceSignedInStaff(token: string | string[] | undefined) {
  const value = Array.isArray(token) ? token[0] : token;
  return !value?.trim();
}

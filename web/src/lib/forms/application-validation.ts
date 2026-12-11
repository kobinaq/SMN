/** Client-side field checks for the public cohort application form. */

export type ApplicationFields = Partial<Record<string, string>>;
export type ApplicationFieldErrors = Partial<Record<string, string>>;

export function applicationFieldErrors(
  data: ApplicationFields,
  options: { requireCourse?: boolean } = {},
): ApplicationFieldErrors {
  const errors: ApplicationFieldErrors = {};
  const value = (key: string) => String(data[key] ?? "").trim();

  if (options.requireCourse && !value("course")) errors.course = "Select a program.";
  if (value("name").length < 2) errors.name = "Enter your full name.";
  // A stricter check runs on the server.
  const email = value("email");
  if (!email) errors.email = "Enter your email.";
  else if (!email.includes("@") || email.startsWith("@") || email.endsWith("@") || /\s/.test(email)) {
    errors.email = "Enter a valid email.";
  }
  if (!value("phone")) errors.phone = "Enter a WhatsApp or phone number.";
  else if (value("phone").length < 6) errors.phone = "Enter a valid WhatsApp or phone number.";
  if (!value("country")) errors.country = "Enter your city or country.";
  else if (value("country").length < 2) errors.country = "Enter your city or country.";
  if (!value("role")) errors.role = "Enter your current role.";
  else if (value("role").length < 2) errors.role = "Enter your current role.";
  if (!value("level")) errors.level = "Select an experience level.";
  if (!value("goals")) errors.goals = "Tell us what you want from this cohort.";
  else if (value("goals").length < 20) errors.goals = "Please write a little more (at least 20 characters).";
  return errors;
}

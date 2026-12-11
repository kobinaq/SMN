/** Client-side empty-field checks for public and staff sign-in forms. */

export type LoginFields = {
  email?: string;
  password?: string;
  name?: string;
  requireName?: boolean;
};

export type FieldErrors = Partial<Record<"email" | "password" | "name", string>>;

export function loginFieldErrors(input: LoginFields): FieldErrors {
  const errors: FieldErrors = {};
  if (input.requireName && !input.name?.trim()) errors.name = "Enter your name.";
  if (!input.email?.trim()) errors.email = "Enter your email.";
  if (input.password !== undefined && !String(input.password)) errors.password = "Enter your password.";
  return errors;
}

export function forgotPasswordFieldErrors(email?: string): FieldErrors {
  return !email?.trim() ? { email: "Enter your email." } : {};
}

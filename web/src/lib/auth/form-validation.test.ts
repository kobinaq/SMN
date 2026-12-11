import { describe, expect, it } from "vitest";
import { forgotPasswordFieldErrors, loginFieldErrors } from "@/lib/auth/form-validation";

describe("loginFieldErrors", () => {
  it("asks for every empty required field", () => {
    expect(loginFieldErrors({ email: "  ", password: "", requireName: true, name: "" })).toEqual({
      name: "Enter your name.",
      email: "Enter your email.",
      password: "Enter your password.",
    });
  });

  it("is silent when the required fields are present", () => {
    expect(loginFieldErrors({ email: "a@b.co", password: "secret" })).toEqual({});
    expect(forgotPasswordFieldErrors("a@b.co")).toEqual({});
  });

  it("only checks email on the forgot-password form", () => {
    expect(forgotPasswordFieldErrors("")).toEqual({ email: "Enter your email." });
    expect(forgotPasswordFieldErrors(undefined)).toEqual({ email: "Enter your email." });
  });
});

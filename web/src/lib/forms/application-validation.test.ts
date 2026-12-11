import { describe, expect, it } from "vitest";
import { applicationFieldErrors } from "@/lib/forms/application-validation";

const valid = {
  name: "Ada Mensah",
  email: "ada@example.com",
  phone: "0240000000",
  country: "Accra, Ghana",
  role: "Marketer",
  level: "Beginner",
  goals: "I want to build a stronger social media practice.",
};

describe("applicationFieldErrors", () => {
  it("is silent for a complete application", () => {
    expect(applicationFieldErrors(valid)).toEqual({});
  });

  it("returns a message for each empty required field", () => {
    const errors = applicationFieldErrors({}, { requireCourse: true });
    expect(Object.keys(errors).sort()).toEqual([
      "country",
      "course",
      "email",
      "goals",
      "level",
      "name",
      "phone",
      "role",
    ]);
  });

  it("checks email shape and the goals minimum length", () => {
    expect(applicationFieldErrors({ ...valid, email: "not-an-email" }).email).toMatch(/valid email/);
    expect(applicationFieldErrors({ ...valid, goals: "Too short" }).goals).toMatch(/20 characters/);
  });
});

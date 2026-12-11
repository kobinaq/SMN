import { describe, expect, it } from "vitest";
import { PROFILE_PHOTO_MAX_BYTES, profilePhotoProblem, profileUpdateData } from "./member-profile";

describe("profileUpdateData", () => {
  it("changes only the keys that were sent", () => {
    expect(profileUpdateData({ name: " Ama Join " })).toEqual({ name: "Ama Join" });
    expect(profileUpdateData({})).toEqual({});
  });

  it("clears location and LinkedIn when sent empty", () => {
    expect(profileUpdateData({ location: " ", linkedin: "" })).toEqual({ location: null, linkedin: null });
  });
});

describe("profilePhotoProblem", () => {
  it("accepts common photo types under 4 MB", () => {
    expect(profilePhotoProblem({ type: "image/jpeg", size: 200_000 })).toBeNull();
    expect(profilePhotoProblem({ type: "image/webp", size: PROFILE_PHOTO_MAX_BYTES })).toBeNull();
  });

  it("refuses SVG, other files, empty and large photos", () => {
    expect(profilePhotoProblem({ type: "image/svg+xml", size: 100 })).toMatch(/JPG/);
    expect(profilePhotoProblem({ type: "application/pdf", size: 100 })).toMatch(/JPG/);
    expect(profilePhotoProblem({ type: "image/png", size: 0 })).toMatch(/empty/);
    expect(profilePhotoProblem({ type: "image/png", size: PROFILE_PHOTO_MAX_BYTES + 1 })).toMatch(/4 MB/);
  });
});

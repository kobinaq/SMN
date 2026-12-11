/**
 * Pure rules for the learner profile (name, location, LinkedIn, photo).
 * No Payload import, so it is unit tested directly.
 */

export type ProfileInput = { name?: string; location?: string; linkedin?: string };

/** Only keys that were sent. An empty location or LinkedIn clears the field. */
export function profileUpdateData(input: ProfileInput): Record<string, string | null> {
  const data: Record<string, string | null> = {};
  if (input.name !== undefined) data.name = input.name.trim();
  if (input.location !== undefined) data.location = input.location.trim() || null;
  if (input.linkedin !== undefined) data.linkedin = input.linkedin.trim() || null;
  return data;
}

/** Under the hosting limit on request bodies (4.5 MB), so a valid photo never fails on upload. */
export const PROFILE_PHOTO_MAX_BYTES = 4 * 1024 * 1024;
const PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

/** Error message for a photo that cannot be used, or null when it is fine. SVG is refused on purpose. */
export function profilePhotoProblem(file: { type: string; size: number }): string | null {
  if (!PHOTO_TYPES.has(file.type)) return "Use a JPG, PNG or WebP photo.";
  if (file.size <= 0) return "That file is empty.";
  if (file.size > PROFILE_PHOTO_MAX_BYTES) return "Use a photo smaller than 4 MB.";
  return null;
}

import { describe, expect, it } from "vitest";
import { eventsEnabled, isEventsPublished } from "@/lib/features";

describe("isEventsPublished", () => {
  it("is on only for the exact string 'true'", () => {
    expect(isEventsPublished("true")).toBe(true);
    expect(isEventsPublished()).toBe(eventsEnabled);
  });

  it("is off for every other value, including common lookalikes", () => {
    for (const value of [undefined, "", "false", "FALSE", "TRUE", "True", "1", "yes", "true "]) {
      expect(isEventsPublished(value), String(value)).toBe(false);
    }
  });

  it("defaults off in this environment", () => {
    expect(process.env.NEXT_PUBLIC_EVENTS_ENABLED ?? "").not.toBe("true");
    expect(eventsEnabled).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import { gridFillSpan } from "./grid-fill";

describe("gridFillSpan", () => {
  it("only touches the last item", () => {
    expect(gridFillSpan(0, 5, { sm: 2 })).toBeUndefined();
    expect(gridFillSpan(3, 5, { sm: 2 })).toBeUndefined();
  });

  it("stretches the last item over the empty cells", () => {
    expect(gridFillSpan(4, 5, { sm: 2 })).toBe("sm:col-span-2");
    expect(gridFillSpan(3, 4, { lg: 3 })).toBe("lg:col-span-3");
    expect(gridFillSpan(4, 5, { lg: 3 })).toBe("lg:col-span-2");
    expect(gridFillSpan(4, 5, { sm: 2, lg: 4 })).toBe("sm:col-span-2 lg:col-span-4");
  });

  it("resets the stretch where a wider row is full", () => {
    expect(gridFillSpan(2, 3, { sm: 2, lg: 3 })).toBe("sm:col-span-2 lg:col-span-1");
  });

  it("leaves full grids alone", () => {
    expect(gridFillSpan(5, 6, { sm: 2, lg: 3 })).toBeUndefined();
    expect(gridFillSpan(3, 4, { sm: 2 })).toBeUndefined();
  });
});

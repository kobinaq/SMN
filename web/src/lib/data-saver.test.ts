import { describe, expect, it } from "vitest";
import { choiceFromCookieString, isSaveDataHeader, parseDataSaverChoice, resolveDataSaver } from "./data-saver";

describe("data saver", () => {
  it("keeps only on and off as a stored choice", () => {
    expect(parseDataSaverChoice("on")).toBe("on");
    expect(parseDataSaverChoice("off")).toBe("off");
    expect(parseDataSaverChoice("yes")).toBeNull();
    expect(parseDataSaverChoice(null)).toBeNull();
  });

  it("lets the learner's choice win over the browser hint", () => {
    expect(resolveDataSaver("off", true)).toBe(false);
    expect(resolveDataSaver("on", false)).toBe(true);
  });

  it("follows the Save-Data hint when the learner has not chosen", () => {
    expect(resolveDataSaver(null, true)).toBe(true);
    expect(resolveDataSaver(null, false)).toBe(false);
  });

  it("reads the Save-Data header", () => {
    expect(isSaveDataHeader("on")).toBe(true);
    expect(isSaveDataHeader(" On ")).toBe(true);
    expect(isSaveDataHeader("off")).toBe(false);
    expect(isSaveDataHeader(null)).toBe(false);
  });

  it("reads the choice from a cookie string", () => {
    expect(choiceFromCookieString("a=1; tsa-data-saver=on; b=2")).toBe("on");
    expect(choiceFromCookieString("tsa-data-saver=off")).toBe("off");
    expect(choiceFromCookieString("tsa-data-saver=maybe")).toBeNull();
    expect(choiceFromCookieString("")).toBeNull();
  });
});

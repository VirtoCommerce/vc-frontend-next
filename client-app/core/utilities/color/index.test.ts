import { describe, expect, it } from "vitest";
import { isDarkColor } from "./index";

describe("isDarkColor", () => {
  it.each([
    ["#000", true],
    ["#202e29", true],
    ["#3d2b24", true],
    ["#ffffff", false],
    ["#fffdf9", false],
    ["#F5F1EA", false],
  ])("tells whether %s is dark", (color, expected) => {
    expect(isDarkColor(color)).toBe(expected);
  });

  it("takes the side of the colour that contrasts more: mid grey #777 is light, #747474 dark", () => {
    expect(isDarkColor("#777777")).toBe(false);
    expect(isDarkColor("#747474")).toBe(true);
  });

  it.each([undefined, "", "red", "#12345", "rgb(0 0 0)", "var(--color-neutral-50)"])("does not judge %s", (color) => {
    expect(isDarkColor(color)).toBeUndefined();
  });
});

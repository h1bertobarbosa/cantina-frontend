import { describe, expect, it } from "vitest";
import { getInitials } from "../../src/utils/getInitials";

describe("getInitials", () => {
  it.each([
    ["maria silva", "MS"],
    ["Maria da Silva", "MD"],
    ["  maria   silva ", "MS"],
    ["Ana", "A"],
    ["", "CL"],
    ["   ", "CL"],
    [null, "CL"],
    [undefined, "CL"],
  ])("de %j", (value, expected) => {
    expect(getInitials(value, "CL")).toBe(expected);
  });
});

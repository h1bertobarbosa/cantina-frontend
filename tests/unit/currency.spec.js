import { describe, expect, it } from "vitest";
import { currency } from "../../src/utils/currency";

// toLocaleString separa "R$" do valor com espaço não separável
const plain = (text) => text.replace(/\u00a0/g, " ");

describe("currency", () => {
  it.each([
    [1234.5, "R$ 1.234,50"],
    ["10.00", "R$ 10,00"],
    [-5, "-R$ 5,00"],
    [0, "R$ 0,00"],
    [null, "R$ 0,00"],
    [undefined, "R$ 0,00"],
    ["abc", "R$ 0,00"],
  ])("formata %j", (value, expected) => {
    expect(plain(currency(value))).toBe(expected);
  });
});

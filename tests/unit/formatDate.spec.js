import { describe, expect, it } from "vitest";
import { formatDate, formatDateHour, toInputDate } from "../../src/utils/formatDate";

describe("formatDate", () => {
  it("formata como dd/mm/yyyy", () => {
    expect(formatDate("2026-03-05")).toBe("05/03/2026");
  });

  it("mantem o dia local de um horario a noite, que em UTC ja e o dia seguinte", () => {
    expect(formatDate("2026-03-06T02:30:00.000Z")).toBe("05/03/2026");
  });

  it("mantem o dia da compra, gravado ao meio-dia em UTC", () => {
    expect(formatDate("2026-03-05T12:00:00.000Z")).toBe("05/03/2026");
  });

  it("nao volta um dia nas vendas antigas, gravadas a meia-noite em UTC", () => {
    expect(formatDate("2025-04-01T00:00:00.000Z")).toBe("01/04/2025");
  });

  it("lanca erro para data invalida, tratado pelas telas", () => {
    expect(() => formatDate("xx")).toThrow(RangeError);
  });
});

describe("toInputDate", () => {
  it("usa o dia local no formato do input", () => {
    expect(toInputDate("2026-03-06T02:30:00.000Z")).toBe("2026-03-05");
  });
});

describe("formatDateHour", () => {
  it("formata data e hora no fuso local", () => {
    expect(formatDateHour("2026-03-05T15:30:00.000Z")).toMatch(
      /^05\/03\/2026,? 12:30$/
    );
  });
});

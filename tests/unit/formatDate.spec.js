import { describe, expect, it } from "vitest";
import { formatDate, formatDateHour } from "../../src/utils/formatDate";

describe("formatDate", () => {
  it("formata como dd/mm/yyyy", () => {
    expect(formatDate("2026-03-05")).toBe("05/03/2026");
  });

  it("usa a data em UTC, sem voltar um dia no fuso do Brasil", () => {
    expect(formatDate("2026-03-05T00:00:00.000Z")).toBe("05/03/2026");
  });
});

describe("formatDateHour", () => {
  it("formata data e hora no fuso local", () => {
    expect(formatDateHour("2026-03-05T15:30:00.000Z")).toMatch(
      /^05\/03\/2026,? 12:30$/
    );
  });
});

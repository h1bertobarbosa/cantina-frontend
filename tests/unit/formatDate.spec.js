import { afterEach, describe, expect, it, vi } from "vitest";
import {
  formatDate,
  formatDateHour,
  formatDateTimeLabel,
  getTodayString,
  startOfLocalDay,
  toInputDate,
} from "../../src/utils/formatDate";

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

describe("startOfLocalDay", () => {
  it("devolve a meia-noite local em UTC", () => {
    expect(startOfLocalDay("2026-03-06")).toBe("2026-03-06T03:00:00.000Z");
  });

  it("separa os lancamentos pelo mesmo dia que formatDate mostra", () => {
    const start = new Date(startOfLocalDay("2026-03-06"));
    const lateOnDay5 = "2026-03-06T02:30:00.000Z";
    const noonOnDay6 = "2026-03-06T12:00:00.000Z";

    expect(formatDate(lateOnDay5)).toBe("05/03/2026");
    expect(new Date(lateOnDay5) >= start).toBe(false);
    expect(formatDate(noonOnDay6)).toBe("06/03/2026");
    expect(new Date(noonOnDay6) >= start).toBe(true);
  });
});

describe("formatDateHour", () => {
  it("formata data e hora no fuso local", () => {
    expect(formatDateHour("2026-03-05T15:30:00.000Z")).toMatch(
      /^05\/03\/2026,? 12:30$/
    );
  });
});

describe("getTodayString", () => {
  afterEach(() => vi.useRealTimers());

  it("usa o dia local, mesmo quando ja e o dia seguinte em UTC", () => {
    vi.useFakeTimers({ now: new Date("2026-03-06T01:30:00Z") });

    expect(getTodayString()).toBe("2026-03-05");
  });
});

describe("formatDateTimeLabel", () => {
  it("formata data e hora no fuso local", () => {
    expect(formatDateTimeLabel("2026-03-06T01:30:00Z")).toBe(
      formatDateHour("2026-03-06T01:30:00Z")
    );
  });

  it.each([[null], [undefined], [""], ["abc"]])(
    "usa o texto alternativo para %j",
    (value) => {
      expect(formatDateTimeLabel(value)).toBe("N/A");
      expect(formatDateTimeLabel(value, "Nao pago")).toBe("Nao pago");
    }
  );
});
